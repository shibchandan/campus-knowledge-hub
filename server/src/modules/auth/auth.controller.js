import jwt from "jsonwebtoken";
import { User, TokenBlacklist } from "./auth.model.js";
import { RefreshToken } from "./refreshToken.model.js";
import { createToken, createRefreshToken, createTwoFactorChallengeToken } from "../../utils/createToken.js";
import { verifyRefreshTokenWithRotation, verifyTokenWithRotation } from "../../utils/verifyToken.js";
import { generateSecret, verifyToken } from "../../utils/totp.js";
import { encryptSensitiveField, decryptSensitiveField } from "../../utils/fieldCrypto.js";
import crypto from "crypto";
import path from "path";
import { CollegeCourse } from "../governance/governance.model.js";
import { sendAdminNotification, sendEmail, testSmtpConnection } from "../../services/email.service.js";
import { createAuditLog } from "../../services/audit.service.js";
import { env } from "../../config/env.js";
import { removeTempFile, scanFileForMalware } from "../../services/malwareScan.service.js";
import { uploadDirectory } from "../../middleware/uploadMiddleware.js";
import {
  validateAdminCreateUserPayload,
  validateAdminUpdateUserPayload,
  validateChangePasswordPayload,
  validateCollegeEmailOtpPayload,
  validateForgotPasswordPayload,
  validateLoginPayload,
  validateProfilePayload,
  validateRegisterPayload,
  validateResetPasswordPayload,
  validateStudentVerificationSubmissionPayload
} from "./auth.validation.js";
import { normalizeCollegeName, escapeHtml } from "../../utils/requestValidation.js";

const OTP_LENGTH = 6;
const OTP_EXPIRY_MINUTES = 10;
const OTP_COOLDOWN_SECONDS = 60;
const MAX_OTP_ATTEMPTS = 5;
const LOCK_MINUTES = 15;
const COLLEGE_EMAIL_OTP_EXPIRY_MINUTES = 10;
const studentProofMimeMatchers = [/^image\/(png|jpe?g|webp|gif)$/i, /^application\/pdf$/i];

function getCookieSameSite() {
  if (env.cookieSameSite === "strict") {
    return "strict";
  }

  if (env.cookieSameSite === "none") {
    return "none";
  }

  return "lax";
}

function setRefreshTokenCookie(res, token) {
  const sameSite = getCookieSameSite();
  const secure = env.cookieSecure || sameSite === "none";

  res.cookie(env.authCookieName, token, {
    httpOnly: true,
    secure,
    sameSite,
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
  });
}

function clearRefreshTokenCookie(res) {
  const sameSite = getCookieSameSite();
  const secure = env.cookieSecure || sameSite === "none";

  res.cookie(env.authCookieName, "", {
    httpOnly: true,
    secure,
    sameSite,
    path: "/",
    maxAge: 0
  });
}

function getRefreshTokenFromCookies(req) {
  const rawCookies = req.headers.cookie;
  if (!rawCookies) return "";
  const cookieEntries = rawCookies.split(";").map((item) => item.trim());
  const match = cookieEntries.find((entry) => entry.startsWith(`${env.authCookieName}=`));
  if (!match) return "";
  return decodeURIComponent(match.substring(env.authCookieName.length + 1));
}

async function issueTokenPair(user, req, res, existingFamilyId = null) {
  const payload = { id: user._id, role: user.role, email: user.email };
  const accessToken = createToken(payload);
  const refreshToken = createRefreshToken(payload);
  const familyId = existingFamilyId || crypto.randomUUID();

  // Decode refresh token to get exact expiry date
  const decoded = jwt.decode(refreshToken);

  await RefreshToken.create({
    user: user._id,
    token: refreshToken,
    familyId,
    expiresAt: new Date(decoded.exp * 1000)
  });

  setRefreshTokenCookie(res, refreshToken);

  return { token: accessToken, refreshToken, user: serializeUserForClient(user, req) };
}

function genericForgotPasswordResponse(res) {
  res.json({
    success: true,
    message:
      "If an account with this email exists, a password reset OTP has been sent. Check your inbox."
  });
}

function hashOtp(otp) {
  return crypto.createHash("sha256").update(otp).digest("hex");
}

function isAllowedStudentProof(file) {
  return Boolean(
    file?.mimetype && studentProofMimeMatchers.some((pattern) => pattern.test(file.mimetype))
  );
}

function buildStudentProofPath(userId) {
  return `/api/auth/student-proof/${userId}`;
}

function serializeUserForClient(user, req) {
  const payload = user.toSafeObject();

  if (payload.studentProofStoredName || user.studentProofStoredName) {
    const proofPath = buildStudentProofPath(payload.id || user._id);
    payload.studentProofUrl = req
      ? `${req.protocol}://${req.get("host")}${proofPath}`
      : proofPath;
  } else {
    payload.studentProofUrl = "";
  }

  return payload;
}

async function syncRepresentativeCollegeFromCourses(user) {
  if (!user || user.role !== "representative" || user.collegeName) {
    return user;
  }

  const ownedCourse = await CollegeCourse.findOne({
    addedByRepresentative: user._id
  })
    .sort({ updatedAt: -1, createdAt: -1 })
    .select("collegeName");

  if (!ownedCourse?.collegeName) {
    return user;
  }

  user.collegeName = ownedCourse.collegeName;
  await user.save();
  return user;
}

async function notifyAdminsAboutStudentVerification(user) {
  const subject = `Student verification pending: ${user.fullName}`;
  const text = [
    `${user.fullName} has submitted student verification details for admin review.`,
    `Email: ${user.email}`,
    `College: ${user.collegeName || "Not submitted"}`,
    `College ID: ${user.collegeStudentId || "Not submitted"}`,
    `Official college email: ${user.officialCollegeEmail || "Not provided"}`,
    "",
    "Open the Admin Panel to review and verify this student."
  ].join("\n");

  const html = `
    <p><strong>${escapeHtml(user.fullName)}</strong> has submitted student verification details for admin review.</p>
    <ul>
      <li><strong>Email:</strong> ${escapeHtml(user.email)}</li>
      <li><strong>College:</strong> ${escapeHtml(user.collegeName || "Not submitted")}</li>
      <li><strong>College ID:</strong> ${escapeHtml(user.collegeStudentId || "Not submitted")}</li>
      <li><strong>Official college email:</strong> ${escapeHtml(user.officialCollegeEmail || "Not provided")}</li>
    </ul>
    <p>Open the Admin Panel to review and verify this student.</p>
  `;

  sendAdminNotification({ subject, text, html }).catch((error) => {
    console.log(`[Admin notification error] ${error.message}`);
  });
}

async function notifyAdminsAboutRepresentativeRequest(user) {
  const subject = `Representative request pending: ${user.fullName}`;
  const text = [
    `${user.fullName} has requested representative access and is waiting for admin approval.`,
    `Email: ${user.email}`,
    `Requested college: ${user.collegeName || "Not submitted"}`,
    "",
    "Open the Admin Panel to approve or reject this representative request."
  ].join("\n");

  const html = `
    <p><strong>${escapeHtml(user.fullName)}</strong> has requested representative access and is waiting for admin approval.</p>
    <ul>
      <li><strong>Email:</strong> ${escapeHtml(user.email)}</li>
      <li><strong>Requested college:</strong> ${escapeHtml(user.collegeName || "Not submitted")}</li>
    </ul>
    <p>Open the Admin Panel to approve or reject this representative request.</p>
  `;

  sendAdminNotification({ subject, text, html }).catch((error) => {
    console.log(`[Admin notification error] ${error.message}`);
  });
}

async function issueCollegeEmailOtp(user) {
  if (!user.officialCollegeEmail) {
    const error = new Error("Add an official college email before requesting verification.");
    error.statusCode = 400;
    throw error;
  }

  if (
    user.collegeEmailOtpSentAt &&
    Date.now() - user.collegeEmailOtpSentAt.getTime() < OTP_COOLDOWN_SECONDS * 1000
  ) {
    const error = new Error(
      `Please wait ${OTP_COOLDOWN_SECONDS} seconds before requesting another college email OTP.`
    );
    error.statusCode = 429;
    throw error;
  }

  const otp = crypto.randomInt(0, 10 ** OTP_LENGTH).toString().padStart(OTP_LENGTH, "0");
  user.collegeEmailOtpHash = hashOtp(otp);
  user.collegeEmailOtpExpiresAt = new Date(Date.now() + COLLEGE_EMAIL_OTP_EXPIRY_MINUTES * 60 * 1000);
  user.collegeEmailOtpSentAt = new Date();
  await user.save();

  sendEmail({
    to: user.officialCollegeEmail,
    subject: "Campus Knowledge Hub college email verification OTP",
    text: `Your Campus Knowledge Hub college email verification OTP is ${otp}. It expires in ${COLLEGE_EMAIL_OTP_EXPIRY_MINUTES} minutes.`,
    html: `<p>Your Campus Knowledge Hub college email verification OTP is <strong>${otp}</strong>.</p><p>This code will expire in ${COLLEGE_EMAIL_OTP_EXPIRY_MINUTES} minutes.</p>`
  }).catch((error) => {
    console.log(`[College OTP email error] ${error.message}`);
  });
}

async function issueRegistrationOtp(user) {
  const otp = crypto.randomInt(0, 10 ** OTP_LENGTH).toString().padStart(OTP_LENGTH, "0");
  user.emailVerificationOtpHash = hashOtp(otp);
  user.emailVerificationOtpExpiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 mins
  user.emailVerificationOtpSentAt = new Date();
  await user.save();

  sendEmail({
    to: user.email,
    subject: "Campus Knowledge Hub account verification",
    text: `Your Campus Knowledge Hub verification code is ${otp}. It expires in 10 minutes.`,
    html: `<p>Your Campus Knowledge Hub verification code is <strong>${otp}</strong>.</p><p>This code will expire in 10 minutes.</p>`
  }).catch((error) => {
    console.log(`[Registration OTP email error] ${error.message}`);
  });
}

function isLocked(user) {
  return Boolean(user.passwordResetLockedUntil && user.passwordResetLockedUntil > new Date());
}

function timingSafeOtpMatch(candidateOtp, storedHash) {
  const candidateHashBuffer = Buffer.from(hashOtp(candidateOtp), "hex");
  const storedHashBuffer = Buffer.from(storedHash, "hex");

  if (candidateHashBuffer.length !== storedHashBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(candidateHashBuffer, storedHashBuffer);
}

export async function register(req, res, next) {
  try {
    const payload = validateRegisterPayload(req.body);
    const existingUser = await User.findOne({ email: payload.email });

    if (existingUser) {
      const error = new Error("An account with this email already exists.");
      error.statusCode = 409;
      throw error;
    }

    const requestedRepresentative = payload.role === "representative";

    if (requestedRepresentative && payload.collegeName) {
      const normalizedCollege = normalizeCollegeName(payload.collegeName);
      const repCount = await User.countDocuments({
        role: "representative",
        collegeNameNormalized: normalizedCollege
      });

      if (repCount >= 5) {
        const error = new Error("This college has reached the maximum limit of 5 representatives.");
        error.statusCode = 409;
        throw error;
      }
    }

    // Student proof is now collected after registration via the settings panel.
    if (payload.role === "student" && req.file) {
      if (!isAllowedStudentProof(req.file)) {
        const error = new Error("Student proof must be an image or PDF document.");
        error.statusCode = 400;
        throw error;
      }
      await scanFileForMalware(req.file.path);
    }

    const acceptedTermsVersion = typeof req.body?.acceptedTermsVersion === "string"
      ? req.body.acceptedTermsVersion.trim().slice(0, 40)
      : "2026-12";
    const consentAccepted = Boolean(req.body?.consentAccepted);
    const ageConfirmed18Plus = Boolean(req.body?.ageConfirmed18Plus);

    const user = await User.create({
      ...payload,
      role: requestedRepresentative ? "student" : payload.role,
      representativeRequestStatus: requestedRepresentative ? "pending" : "none",
      studentVerificationStatus: "none",
      studentProofOriginalName: req.file?.originalname || payload.studentProofName || "",
      studentProofStoredName: req.file?.filename || "",
      studentProofMimeType: req.file?.mimetype || "",
      studentProofUrl: payload.studentProofUrl || "",
      officialCollegeEmailVerified: false,
      acceptedTermsAt: consentAccepted ? new Date() : null,
      acceptedTermsVersion: consentAccepted ? acceptedTermsVersion : "",
      ageConfirmedAt: ageConfirmed18Plus ? new Date() : null
    });

    let collegeEmailOtpSent = false;
    if (payload.role === "student" && payload.officialCollegeEmail) {
      try {
        await issueCollegeEmailOtp(
          await User.findById(user._id).select(
            "+collegeEmailOtpHash +collegeEmailOtpExpiresAt +collegeEmailOtpSentAt"
          )
        );
        collegeEmailOtpSent = true;
      } catch {
        collegeEmailOtpSent = false;
      }
    }

    if (requestedRepresentative) {
      await notifyAdminsAboutRepresentativeRequest(user);
    }

    // Admins are now notified when students submit their verification from the dashboard.

    await issueRegistrationOtp(user);

    res.status(201).json({
      success: true,
      requiresVerification: true,
      email: user.email,
      message: "Registration successful. A verification code has been sent to your email."
    });
  } catch (error) {
    if (req.file?.path) {
      await removeTempFile(req.file.path);
    }
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = validateLoginPayload(req.body);
    const user = await User.findOne({ email }).select("+password +loginAttempts +loginLockedUntil");

    if (!user) {
      const error = new Error("Invalid email or password");
      error.statusCode = 401;
      throw error;
    }

    if (user.loginLockedUntil && user.loginLockedUntil > new Date()) {
      const error = new Error("Account is temporarily locked due to too many failed login attempts. Please try again later.");
      error.statusCode = 429;
      throw error;
    }

    if (!(await user.comparePassword(password))) {
      user.loginAttempts = (user.loginAttempts || 0) + 1;
      if (user.loginAttempts >= 5) {
        user.loginLockedUntil = new Date(Date.now() + 15 * 60 * 1000); // 15 mins
      }
      await user.save();
      
      const error = new Error("Invalid email or password");
      error.statusCode = 401;
      throw error;
    }

    // Reset attempts on successful password verification
    if (user.loginAttempts > 0) {
      user.loginAttempts = 0;
      user.loginLockedUntil = null;
      await user.save();
    }

    const status = user.status || "active";

    if (status !== "active") {
      const error = new Error(
        status === "banned"
          ? "This account has been banned by an administrator."
          : "This account has been suspended by an administrator."
      );
      error.statusCode = 403;
      throw error;
    }

    if (!user.isEmailVerified) {
      const error = new Error("Please verify your email to log in.");
      error.statusCode = 403;
      error.requiresVerification = true;
      throw error;
    }

    if (user.twoFactorEnabled) {
      const twoFactorToken = createTwoFactorChallengeToken(user._id);
      return res.json({
        success: true,
        twoFactorRequired: true,
        twoFactorToken,
        userId: user._id
      });
    }

    await syncRepresentativeCollegeFromCourses(user);

    const tokenData = await issueTokenPair(user, req, res);
    res.json({ success: true, data: tokenData });
  } catch (error) {
    next(error);
  }
}

export async function logout(req, res, next) {
  try {
    // 1. Blacklist the current access token
    if (req.token) {
      const decoded = jwt.decode(req.token);
      if (decoded && decoded.exp) {
        await TokenBlacklist.create({
          token: req.token,
          expiresAt: new Date(decoded.exp * 1000)
        }).catch((err) => {
          if (err.code !== 11000) throw err;
        });
      }
    }

    // 2. Revoke the refresh token family
    const refreshToken = req.body.refreshToken || getRefreshTokenFromCookies(req);
    if (refreshToken) {
      const storedToken = await RefreshToken.findOne({ token: refreshToken });
      if (storedToken) {
        // Revoke entire family
        await RefreshToken.updateMany({ familyId: storedToken.familyId }, { isRevoked: true });
      }
    }

    clearRefreshTokenCookie(res);
    res.json({ success: true, message: "Logged out successfully" });
  } catch (error) {
    next(error);
  }
}

export async function refresh(req, res, next) {
  try {
    const token = req.body.refreshToken || getRefreshTokenFromCookies(req);
    if (!token) {
      const error = new Error("No refresh token provided");
      error.statusCode = 401;
      return next(error);
    }

    try {
      verifyRefreshTokenWithRotation(token);
    } catch {
      clearRefreshTokenCookie(res);
      const error = new Error("Invalid refresh token");
      error.statusCode = 401;
      return next(error);
    }

    const storedToken = await RefreshToken.findOne({ token }).populate("user");
    if (!storedToken) {
      clearRefreshTokenCookie(res);
      const error = new Error("Invalid refresh token");
      error.statusCode = 401;
      return next(error);
    }

    if (storedToken.isRevoked) {
      // THEFT DETECTED: Revoke the entire family
      await RefreshToken.updateMany({ familyId: storedToken.familyId }, { isRevoked: true });
      clearRefreshTokenCookie(res);
      const error = new Error("Security alert: token reuse detected. You have been logged out.");
      error.statusCode = 401;
      return next(error);
    }

    const user = storedToken.user;
    if (!user || user.status !== "active") {
      clearRefreshTokenCookie(res);
      const error = new Error("User inactive or not found");
      error.statusCode = 401;
      return next(error);
    }

    // Invalidate the current refresh token
    storedToken.isRevoked = true;
    await storedToken.save();

    // Issue new pair using the SAME familyId
    const tokenData = await issueTokenPair(user, req, res, storedToken.familyId);
    
    res.json({ success: true, data: tokenData });
  } catch (error) {
    next(error);
  }
}

export async function listUsers(_req, res, next) {
  try {
    const users = await User.find().sort({ createdAt: -1 });
    res.json({ success: true, data: users.map((user) => serializeUserForClient(user, _req)) });
  } catch (error) {
    next(error);
  }
}

export async function adminCreateUser(req, res, next) {
  try {
    const payload = validateAdminCreateUserPayload(req.body);
    const existingUser = await User.findOne({ email: payload.email });

    if (existingUser) {
      const error = new Error("An account with this email already exists.");
      error.statusCode = 409;
      throw error;
    }

    const user = await User.create(payload);
    await createAuditLog({
      req,
      action: "admin.create_user",
      entityType: "user",
      entityId: user._id,
      metadata: { email: user.email, role: user.role, status: user.status }
    });
    res.status(201).json({ success: true, data: serializeUserForClient(user, req) });
  } catch (error) {
    next(error);
  }
}

export async function adminUpdateUser(req, res, next) {
  try {
    const { userId } = req.params;
    const updates = validateAdminUpdateUserPayload(req.body);
    const user = await User.findById(userId).select("+password");

    if (!user) {
      const error = new Error("User not found");
      error.statusCode = 404;
      throw error;
    }

    const nextRole = updates.role ?? user.role;
    const nextStatus = updates.status ?? user.status ?? "active";
    const isCurrentlyActiveAdmin = user.role === "admin" && (user.status || "active") === "active";
    const wouldStopBeingActiveAdmin = nextRole !== "admin" || nextStatus !== "active";

    if (isCurrentlyActiveAdmin && wouldStopBeingActiveAdmin) {
      const otherActiveAdmins = await User.countDocuments({
        _id: { $ne: user._id },
        role: "admin",
        status: "active"
      });

      if (otherActiveAdmins === 0) {
        const error = new Error("At least one active admin must remain on the platform.");
        error.statusCode = 400;
        throw error;
      }
    }

    if (updates.role === "representative") {
      const targetCollege = updates.collegeName ?? user.collegeName;
      if (targetCollege) {
        const normalizedCollege = normalizeCollegeName(targetCollege);
        const repCount = await User.countDocuments({
          role: "representative",
          collegeNameNormalized: normalizedCollege
        });

        if (repCount >= 5) {
          const error = new Error("This college has reached the maximum limit of 5 representatives.");
          error.statusCode = 409;
          throw error;
        }
      }

      updates.representativeRequestStatus = "approved";
      updates.studentVerificationStatus = "none";
    }

    if (updates.role === "student" && user.representativeRequestStatus === "pending") {
      updates.representativeRequestStatus =
        updates.representativeRequestStatus || "rejected";
    }

    if (updates.role === "student") {
      const nextCollegeName = updates.collegeName ?? user.collegeName ?? "";
      const nextCollegeStudentId = updates.collegeStudentId ?? user.collegeStudentId ?? "";

      if (nextCollegeName && nextCollegeStudentId && updates.studentVerificationStatus === undefined) {
        updates.studentVerificationStatus = user.studentVerificationStatus === "verified" ? "verified" : "pending";
      }

      if ((!nextCollegeName || !nextCollegeStudentId) && updates.studentVerificationStatus === undefined) {
        updates.studentVerificationStatus = "none";
      }
    }

    if (updates.studentVerificationStatus === "verified") {
      const nextCollegeName = updates.collegeName ?? user.collegeName ?? "";
      const nextCollegeStudentId = updates.collegeStudentId ?? user.collegeStudentId ?? "";
      const nextStudentProofStoredName = user.studentProofStoredName || "";

      if (!nextCollegeName || !nextCollegeStudentId) {
        const error = new Error("Verified student accounts must have both college name and college ID.");
        error.statusCode = 400;
        throw error;
      }

      if (!nextStudentProofStoredName) {
        const error = new Error("Upload and review a student proof document before verifying the student.");
        error.statusCode = 400;
        throw error;
      }
    }

    if (updates.officialCollegeEmail !== undefined && updates.officialCollegeEmail !== user.officialCollegeEmail) {
      updates.officialCollegeEmailVerified = false;
      updates.collegeEmailOtpHash = "";
      updates.collegeEmailOtpExpiresAt = null;
      updates.collegeEmailOtpSentAt = null;
    }

    Object.assign(user, updates);
    if (updates.password) {
      user.passwordChangedAt = new Date();
      await RefreshToken.updateMany({ user: user._id, isRevoked: false }, { isRevoked: true });
    }
    await user.save();

    const sanitizedAuditUpdates = { ...updates };
    if ("password" in sanitizedAuditUpdates) sanitizedAuditUpdates.password = "[REDACTED]";
    if ("twoFactorSecret" in sanitizedAuditUpdates) sanitizedAuditUpdates.twoFactorSecret = "[REDACTED]";
    if ("twoFactorTempSecret" in sanitizedAuditUpdates) sanitizedAuditUpdates.twoFactorTempSecret = "[REDACTED]";

    await createAuditLog({
      req,
      action: "admin.update_user",
      entityType: "user",
      entityId: user._id,
      metadata: sanitizedAuditUpdates
    });

    res.json({ success: true, data: serializeUserForClient(user, req) });
  } catch (error) {
    next(error);
  }
}

export async function getCurrentUser(req, res, next) {
  try {
    const user = await User.findById(req.user.id);

    if (!user) {
      const error = new Error("User not found");
      error.statusCode = 404;
      throw error;
    }

    await syncRepresentativeCollegeFromCourses(user);

    res.json({ success: true, data: serializeUserForClient(user, req) });
  } catch (error) {
    next(error);
  }
}

export async function updateProfile(req, res, next) {
  try {
    const updates = validateProfilePayload(req.body);
    const user = await User.findById(req.user.id);

    if (!user) {
      const error = new Error("User not found");
      error.statusCode = 404;
      throw error;
    }

    Object.assign(user, updates);
    await user.save();

    res.json({ success: true, data: serializeUserForClient(user, req) });
  } catch (error) {
    next(error);
  }
}

export async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = validateChangePasswordPayload(req.body);
    const user = await User.findById(req.user.id).select("+password");

    if (!user) {
      const error = new Error("User not found");
      error.statusCode = 404;
      throw error;
    }

    const isCurrentPasswordValid = await user.comparePassword(currentPassword);

    if (!isCurrentPasswordValid) {
      const error = new Error("Current password is incorrect.");
      error.statusCode = 401;
      throw error;
    }

    user.password = newPassword;
    user.passwordChangedAt = new Date();
    await user.save();
    await RefreshToken.updateMany({ user: user._id, isRevoked: false }, { isRevoked: true });
    await createAuditLog({
      req,
      action: "user.change_password",
      entityType: "user",
      entityId: user._id,
      message: "User changed password."
    });

    res.json({ success: true, message: "Password changed successfully." });
  } catch (error) {
    next(error);
  }
}

export async function forgotPassword(req, res, next) {
  try {
    const { email } = validateForgotPasswordPayload(req.body);
    const user = await User.findOne({ email }).select(
      "+passwordResetOtpHash +passwordResetOtpExpiresAt +passwordResetOtpAttempts +passwordResetOtpSentAt +passwordResetLockedUntil +passwordResetVerifiedAt"
    );

    if (!user) {
      genericForgotPasswordResponse(res);
      return;
    }

    if (isLocked(user)) {
      genericForgotPasswordResponse(res);
      return;
    }

    if (
      user.passwordResetOtpSentAt &&
      Date.now() - user.passwordResetOtpSentAt.getTime() < OTP_COOLDOWN_SECONDS * 1000
    ) {
      const error = new Error(
        `Please wait ${OTP_COOLDOWN_SECONDS} seconds before requesting another OTP.`
      );
      error.statusCode = 429;
      throw error;
    }

    const otp = crypto.randomInt(0, 10 ** OTP_LENGTH).toString().padStart(OTP_LENGTH, "0");
    user.passwordResetOtpHash = hashOtp(otp);
    user.passwordResetOtpExpiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);
    user.passwordResetOtpAttempts = 0;
    user.passwordResetOtpSentAt = new Date();
    user.passwordResetLockedUntil = null;
    user.passwordResetVerifiedAt = null;
    await user.save();

    const messageText = `Your Campus Knowledge Hub password reset OTP is ${otp}. It will expire in ${OTP_EXPIRY_MINUTES} minutes. If you did not request this, please ignore this email.`;

    sendEmail({
      to: user.email,
      subject: "Campus Knowledge Hub password reset OTP",
      text: messageText,
      html: `<p>Your Campus Knowledge Hub password reset OTP is <strong>${otp}</strong>.</p><p>This code will expire in ${OTP_EXPIRY_MINUTES} minutes.</p><p>If you did not request this, please ignore this email.</p>`
    }).catch((error) => {
      console.log(`[Forgot password email error] ${error.message}`);
    });

    genericForgotPasswordResponse(res);
  } catch (error) {
    next(error);
  }
}

export async function resetPassword(req, res, next) {
  try {
    const { email, otp, newPassword } = validateResetPasswordPayload(req.body);
    const user = await User.findOne({ email }).select(
      "+password +passwordResetOtpHash +passwordResetOtpExpiresAt +passwordResetOtpAttempts +passwordResetOtpSentAt +passwordResetLockedUntil +passwordResetVerifiedAt"
    );

    if (!user) {
      const error = new Error("Invalid reset request.");
      error.statusCode = 400;
      throw error;
    }

    if (isLocked(user)) {
      const error = new Error(
        `Too many failed OTP attempts. Try again after ${LOCK_MINUTES} minutes.`
      );
      error.statusCode = 429;
      throw error;
    }

    if (!user.passwordResetOtpHash || !user.passwordResetOtpExpiresAt) {
      const error = new Error("Request a fresh OTP before resetting your password.");
      error.statusCode = 400;
      throw error;
    }

    if (user.passwordResetOtpExpiresAt <= new Date()) {
      user.passwordResetOtpHash = "";
      user.passwordResetOtpExpiresAt = null;
      user.passwordResetOtpAttempts = 0;
      user.passwordResetVerifiedAt = null;
      await user.save();

      const error = new Error("OTP has expired. Request a new code.");
      error.statusCode = 400;
      throw error;
    }

    const isValidOtp = timingSafeOtpMatch(otp, user.passwordResetOtpHash);

    if (!isValidOtp) {
      user.passwordResetOtpAttempts += 1;

      if (user.passwordResetOtpAttempts >= MAX_OTP_ATTEMPTS) {
        user.passwordResetLockedUntil = new Date(Date.now() + LOCK_MINUTES * 60 * 1000);
        user.passwordResetOtpHash = "";
        user.passwordResetOtpExpiresAt = null;
        user.passwordResetOtpAttempts = 0;
        user.passwordResetVerifiedAt = null;
      }

      await user.save();

      const error = new Error(
        user.passwordResetLockedUntil
          ? `Too many failed OTP attempts. Try again after ${LOCK_MINUTES} minutes.`
          : "Invalid OTP. Please try again."
      );
      error.statusCode = user.passwordResetLockedUntil ? 429 : 400;
      throw error;
    }

    user.password = newPassword;
    user.passwordChangedAt = new Date();
    user.passwordResetOtpHash = "";
    user.passwordResetOtpExpiresAt = null;
    user.passwordResetOtpAttempts = 0;
    user.passwordResetOtpSentAt = null;
    user.passwordResetLockedUntil = null;
    user.passwordResetVerifiedAt = new Date();
    await user.save();
    await RefreshToken.updateMany({ user: user._id, isRevoked: false }, { isRevoked: true });

    res.json({
      success: true,
      message: "Password reset successful. You can now log in with your new password."
    });
  } catch (error) {
    next(error);
  }
}

export async function sendCollegeEmailOtp(req, res, next) {
  try {
    const user = await User.findById(req.user.id).select(
      "+collegeEmailOtpHash +collegeEmailOtpExpiresAt +collegeEmailOtpSentAt"
    );

    if (!user) {
      const error = new Error("User not found");
      error.statusCode = 404;
      throw error;
    }

    if (user.role !== "student") {
      const error = new Error("Only student accounts can verify college email.");
      error.statusCode = 403;
      throw error;
    }

    await issueCollegeEmailOtp(user);

    res.json({
      success: true,
      message: "College email OTP sent successfully."
    });
  } catch (error) {
    next(error);
  }
}

export async function submitStudentVerification(req, res, next) {
  try {
    const payload = validateStudentVerificationSubmissionPayload(req.body);
    const user = await User.findById(req.user.id).select(
      "+collegeEmailOtpHash +collegeEmailOtpExpiresAt +collegeEmailOtpSentAt"
    );

    if (!user) {
      const error = new Error("User not found");
      error.statusCode = 404;
      throw error;
    }

    if (user.role !== "student" && user.role !== "representative") {
      const error = new Error("Only student or representative accounts can submit verification.");
      error.statusCode = 403;
      throw error;
    }

    if (!req.file && !user.studentProofStoredName && !payload.studentProofUrl && !user.studentProofUrl) {
      const error = new Error("Upload a student proof document to continue verification.");
      error.statusCode = 400;
      throw error;
    }

    if (req.file) {
      if (!isAllowedStudentProof(req.file)) {
        const error = new Error("Student proof must be an image or PDF document.");
        error.statusCode = 400;
        throw error;
      }

      await scanFileForMalware(req.file.path);
    }

    const emailChanged = payload.officialCollegeEmail !== (user.officialCollegeEmail || "");

    user.collegeName = payload.collegeName;
    user.collegeStudentId = payload.collegeStudentId;
    user.officialCollegeEmail = payload.officialCollegeEmail;
    user.studentVerificationStatus = "pending";

    if (payload.requestRepresentative) {
      user.representativeRequestStatus = "pending";
    }

    if (emailChanged) {
      user.officialCollegeEmailVerified = false;
      user.collegeEmailOtpHash = "";
      user.collegeEmailOtpExpiresAt = null;
      user.collegeEmailOtpSentAt = null;
    }

    if (req.file) {
      user.studentProofOriginalName = req.file.originalname;
      user.studentProofStoredName = req.file.filename;
      user.studentProofMimeType = req.file.mimetype;
      user.studentProofUrl = "";
    } else if (payload.studentProofUrl) {
      user.studentProofUrl = payload.studentProofUrl;
      user.studentProofOriginalName = payload.studentProofName || user.studentProofOriginalName;
      user.studentProofStoredName = "";
    }

    await user.save();

    let otpSent = false;
    if (user.officialCollegeEmail && !user.officialCollegeEmailVerified) {
      try {
        await issueCollegeEmailOtp(user);
        otpSent = true;
      } catch {
        otpSent = false;
      }
    }

    await createAuditLog({
      req,
      action: "student.submit_verification",
      entityType: "user",
      entityId: user._id,
      metadata: {
        collegeName: user.collegeName,
        hasOfficialCollegeEmail: Boolean(user.officialCollegeEmail),
        hasStudentProof: Boolean(user.studentProofStoredName)
      }
    });

    await notifyAdminsAboutStudentVerification(user);

    if (payload.requestRepresentative) {
      await notifyAdminsAboutRepresentativeRequest(user);
    }

    res.json({
      success: true,
      message: otpSent
        ? "Student verification submitted. Admin review is pending, and a college email OTP has been sent."
        : "Student verification submitted. Admin review is pending.",
      data: serializeUserForClient(user, req)
    });
  } catch (error) {
    if (req.file?.path) {
      await removeTempFile(req.file.path);
    }
    next(error);
  }
}

export async function verifyCollegeEmailOtp(req, res, next) {
  try {
    const { otp } = validateCollegeEmailOtpPayload(req.body);
    const user = await User.findById(req.user.id).select(
      "+collegeEmailOtpHash +collegeEmailOtpExpiresAt +collegeEmailOtpSentAt"
    );

    if (!user) {
      const error = new Error("User not found");
      error.statusCode = 404;
      throw error;
    }

    if (!user.collegeEmailOtpHash || !user.collegeEmailOtpExpiresAt) {
      const error = new Error("Request a college email OTP first.");
      error.statusCode = 400;
      throw error;
    }

    if (user.collegeEmailOtpExpiresAt <= new Date()) {
      user.collegeEmailOtpHash = "";
      user.collegeEmailOtpExpiresAt = null;
      await user.save();
      const error = new Error("College email OTP has expired. Request a new one.");
      error.statusCode = 400;
      throw error;
    }

    if (!timingSafeOtpMatch(otp, user.collegeEmailOtpHash)) {
      const error = new Error("Invalid college email OTP.");
      error.statusCode = 400;
      throw error;
    }

    user.officialCollegeEmailVerified = true;
    user.collegeEmailOtpHash = "";
    user.collegeEmailOtpExpiresAt = null;
    user.collegeEmailOtpSentAt = null;
    await user.save();

    res.json({
      success: true,
      message: "Official college email verified successfully.",
      data: serializeUserForClient(user, req)
    });
  } catch (error) {
    next(error);
  }
}

export async function downloadStudentProof(req, res, next) {
  try {
    const targetUser = await User.findById(req.params.userId);

    if (!targetUser) {
      const error = new Error("User not found");
      error.statusCode = 404;
      throw error;
    }

    const isAdmin = req.user.role === "admin";
    const isOwner = String(targetUser._id) === String(req.user.id);

    if (!isAdmin && !isOwner) {
      const error = new Error("You are not allowed to access this proof document.");
      error.statusCode = 403;
      throw error;
    }

    if (!targetUser.studentProofStoredName) {
      const error = new Error("No proof document uploaded for this user.");
      error.statusCode = 404;
      throw error;
    }

    const safeFilename = path.basename(targetUser.studentProofOriginalName || "student-proof").replace(/[^a-zA-Z0-9._-]/g, "_");
    const proofPath = path.resolve(uploadDirectory, targetUser.studentProofStoredName);
    
    if (!proofPath.startsWith(path.resolve(uploadDirectory))) {
      const error = new Error("Invalid file path");
      error.statusCode = 400;
      throw error;
    }

    res.sendFile(proofPath, {
      headers: {
        "Content-Disposition": `inline; filename="${safeFilename}"`
      }
    });
  } catch (error) {
    next(error);
  }
}

export async function testSmtp(req, res, next) {
  try {
    const diagnostics = await testSmtpConnection();
    res.json({
      success: diagnostics.connectionOk,
      message: diagnostics.connectionOk 
        ? "SMTP connection verified successfully from Render backend!"
        : "SMTP connection failed from Render backend.",
      diagnostics
    });
  } catch (error) {
    next(error);
  }
}

export async function setup2fa(req, res, next) {
  try {
    const user = await User.findById(req.user.id).select("+twoFactorTempSecret +twoFactorSetupStartedAt");
    if (!user) {
      const error = new Error("User not found");
      error.statusCode = 404;
      throw error;
    }

    if (user.twoFactorTempSecret && user.twoFactorSetupStartedAt) {
      const age = Date.now() - user.twoFactorSetupStartedAt.getTime();
      if (age < 5 * 60 * 1000) {
        const error = new Error("2FA setup already in progress. Please wait 5 minutes before generating a new secret.");
        error.statusCode = 429;
        throw error;
      }
    }

    const secret = generateSecret();
    user.twoFactorTempSecret = encryptSensitiveField(secret);
    user.twoFactorSetupStartedAt = new Date();
    await user.save();
    
    const emailEncoded = encodeURIComponent(user.email);
    const otpauthUrl = `otpauth://totp/CampusKnowledgeHub:${emailEncoded}?secret=${secret}&issuer=CampusKnowledgeHub`;
    
    res.json({
      success: true,
      data: {
        secret,
        otpauthUrl
      }
    });
  } catch (error) {
    next(error);
  }
}

export async function verifyAndEnable2fa(req, res, next) {
  try {
    const { code } = req.body;
    if (!code) {
      const error = new Error("Verification code is required.");
      error.statusCode = 400;
      throw error;
    }
    
    const user = await User.findById(req.user.id).select("+twoFactorTempSecret +twoFactorSetupStartedAt");
    if (!user) {
      const error = new Error("User not found");
      error.statusCode = 404;
      throw error;
    }
    
    if (!user.twoFactorTempSecret) {
      const error = new Error("Please initiate 2FA setup first.");
      error.statusCode = 400;
      throw error;
    }

    if (
      user.twoFactorSetupStartedAt &&
      Date.now() - user.twoFactorSetupStartedAt.getTime() > 15 * 60 * 1000
    ) {
      user.twoFactorTempSecret = "";
      user.twoFactorSetupStartedAt = null;
      await user.save();
      const error = new Error("2FA setup session expired. Please initiate setup again.");
      error.statusCode = 400;
      throw error;
    }

    const plainTempSecret = decryptSensitiveField(user.twoFactorTempSecret);
    const isValid = verifyToken(plainTempSecret, String(code));
    if (!isValid) {
      const error = new Error("Invalid verification code. Please try again.");
      error.statusCode = 400;
      throw error;
    }
    
    user.twoFactorSecret = encryptSensitiveField(plainTempSecret);
    user.twoFactorEnabled = true;
    user.twoFactorTempSecret = "";
    user.twoFactorSetupStartedAt = null;
    await user.save();
    
    await createAuditLog({
      req,
      action: "user.enable_2fa",
      entityType: "user",
      entityId: user._id,
      message: "User enabled 2FA."
    });
    
    res.json({
      success: true,
      message: "Two-Factor Authentication has been enabled successfully.",
      data: serializeUserForClient(user, req)
    });
  } catch (error) {
    next(error);
  }
}

export async function disable2fa(req, res, next) {
  try {
    const { password } = req.body;
    if (!password) {
      const error = new Error("Password is required to disable Two-Factor Authentication.");
      error.statusCode = 400;
      throw error;
    }
    
    const user = await User.findById(req.user.id).select("+password");
    if (!user) {
      const error = new Error("User not found");
      error.statusCode = 404;
      throw error;
    }
    
    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      const error = new Error("Incorrect password.");
      error.statusCode = 401;
      throw error;
    }
    
    user.twoFactorEnabled = false;
    user.twoFactorSecret = "";
    user.twoFactorTempSecret = "";
    await user.save();
    
    await createAuditLog({
      req,
      action: "user.disable_2fa",
      entityType: "user",
      entityId: user._id,
      message: "User disabled 2FA."
    });
    
    res.json({
      success: true,
      message: "Two-Factor Authentication has been disabled successfully.",
      data: serializeUserForClient(user, req)
    });
  } catch (error) {
    next(error);
  }
}

export async function login2fa(req, res, next) {
  try {
    const { userId, code, twoFactorToken } = req.body || {};
    if (!userId || !code || !twoFactorToken) {
      const error = new Error("Verification token, user ID, and 2FA code are required.");
      error.statusCode = 400;
      throw error;
    }

    let challenge;
    try {
      challenge = verifyTokenWithRotation(String(twoFactorToken));
    } catch {
      const error = new Error("2FA session expired or invalid. Please log in again.");
      error.statusCode = 401;
      throw error;
    }

    if (challenge?.purpose !== "2fa_login" || String(challenge?.id) !== String(userId)) {
      const error = new Error("Invalid 2FA verification challenge.");
      error.statusCode = 401;
      throw error;
    }

    const user = await User.findById(userId).select(
      "+twoFactorSecret +twoFactorFailedAttempts +twoFactorLockedUntil"
    );
    if (!user || !user.twoFactorEnabled || !user.twoFactorSecret) {
      const error = new Error("Invalid 2FA code or 2FA is not enabled.");
      error.statusCode = 401;
      throw error;
    }

    if (!user.isEmailVerified) {
      const error = new Error("Please verify your email to log in.");
      error.statusCode = 403;
      error.requiresVerification = true;
      throw error;
    }

    if (user.twoFactorLockedUntil && user.twoFactorLockedUntil > new Date()) {
      const error = new Error("Too many failed 2FA attempts. Please wait 15 minutes and try again.");
      error.statusCode = 429;
      throw error;
    }

    const plainSecret = decryptSensitiveField(user.twoFactorSecret);
    const isValid = verifyToken(plainSecret, String(code));
    if (!isValid) {
      user.twoFactorFailedAttempts = (user.twoFactorFailedAttempts || 0) + 1;
      if (user.twoFactorFailedAttempts >= 5) {
        user.twoFactorLockedUntil = new Date(Date.now() + LOCK_MINUTES * 60 * 1000);
      }
      await user.save();

      const error = new Error(
        user.twoFactorLockedUntil
          ? "Too many failed 2FA attempts. Please wait 15 minutes and try again."
          : "Invalid 2FA code."
      );
      error.statusCode = user.twoFactorLockedUntil ? 429 : 401;
      throw error;
    }

    if (user.twoFactorFailedAttempts > 0 || user.twoFactorLockedUntil) {
      user.twoFactorFailedAttempts = 0;
      user.twoFactorLockedUntil = null;
      await user.save();
    }

    const status = user.status || "active";
    if (status !== "active") {
      const error = new Error(
        status === "banned"
          ? "This account has been banned by an administrator."
          : "This account has been suspended by an administrator."
      );
      error.statusCode = 403;
      throw error;
    }

    await syncRepresentativeCollegeFromCourses(user);

    const tokenData = await issueTokenPair(user, req, res);

    res.json({
      success: true,
      data: tokenData
    });
  } catch (error) {
    next(error);
  }
}

export async function contactAdmin(req, res, next) {
  try {
    const rawEmail = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const rawSubject = typeof req.body?.subject === "string" ? req.body.subject.replace(/[\r\n]+/g, " ").trim() : "";
    const rawMessage = typeof req.body?.message === "string" ? req.body.message.trim() : "";

    if (!rawEmail || !/^\S+@\S+\.\S+$/.test(rawEmail) || !rawSubject || !rawMessage) {
      const error = new Error("Valid email, subject, and message are required.");
      error.statusCode = 400;
      throw error;
    }

    if (rawSubject.length > 160 || rawMessage.length > 4000) {
      const error = new Error("Subject or message exceeds allowed length.");
      error.statusCode = 400;
      throw error;
    }

    const text = `Contact Admin form submitted:\nFrom: ${rawEmail}\nSubject: ${rawSubject}\nMessage:\n${rawMessage}`;
    const html = `<h3>Contact Admin Inquiry</h3>
                  <p><strong>From:</strong> ${escapeHtml(rawEmail)}</p>
                  <p><strong>Subject:</strong> ${escapeHtml(rawSubject)}</p>
                  <p><strong>Message:</strong></p>
                  <p>${escapeHtml(rawMessage).replace(/\n/g, "<br/>")}</p>`;

    await sendAdminNotification({
      subject: `[Contact Admin] ${rawSubject}`,
      text,
      html
    });

    res.json({ success: true, message: "Your message has been sent to the administrators." });
  } catch (error) {
    next(error);
  }
}

export async function verifyRegistrationOtp(req, res, next) {
  try {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const otp = typeof req.body?.otp === "string" || typeof req.body?.otp === "number"
      ? String(req.body.otp).trim()
      : "";
    if (!email || !/^\S+@\S+\.\S+$/.test(email) || !/^\d{6}$/.test(otp)) {
      const error = new Error("Valid email and 6-digit OTP are required.");
      error.statusCode = 400;
      throw error;
    }

    const user = await User.findOne({ email }).select("+emailVerificationOtpHash +emailVerificationOtpExpiresAt");
    
    if (!user) {
      const error = new Error("User not found.");
      error.statusCode = 404;
      throw error;
    }

    if (user.isEmailVerified) {
      const error = new Error("Email is already verified.");
      error.statusCode = 400;
      throw error;
    }

    if (!user.emailVerificationOtpExpiresAt || user.emailVerificationOtpExpiresAt < new Date()) {
      const error = new Error("Verification code has expired. Please request a new one.");
      error.statusCode = 400;
      throw error;
    }

    if (!timingSafeOtpMatch(otp, user.emailVerificationOtpHash)) {
      const error = new Error("Invalid verification code.");
      error.statusCode = 400;
      throw error;
    }

    user.isEmailVerified = true;
    user.emailVerificationOtpHash = "";
    user.emailVerificationOtpExpiresAt = null;
    user.emailVerificationOtpSentAt = null;
    await user.save();

    const tokenData = await issueTokenPair(user, req, res);

    res.json({
      success: true,
      message: "Email verified successfully.",
      data: tokenData
    });
  } catch (error) {
    next(error);
  }
}

export async function resendRegistrationOtp(req, res, next) {
  try {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
      const error = new Error("Valid email is required.");
      error.statusCode = 400;
      throw error;
    }

    const user = await User.findOne({ email }).select("+emailVerificationOtpSentAt");
    
    if (!user) {
      const error = new Error("User not found.");
      error.statusCode = 404;
      throw error;
    }

    if (user.isEmailVerified) {
      const error = new Error("Email is already verified.");
      error.statusCode = 400;
      throw error;
    }

    if (
      user.emailVerificationOtpSentAt &&
      Date.now() - user.emailVerificationOtpSentAt.getTime() < OTP_COOLDOWN_SECONDS * 1000
    ) {
      const error = new Error(`Please wait ${OTP_COOLDOWN_SECONDS} seconds before requesting another code.`);
      error.statusCode = 429;
      throw error;
    }

    await issueRegistrationOtp(user);

    res.json({
      success: true,
      message: "A new verification code has been sent."
    });
  } catch (error) {
    next(error);
  }
}
