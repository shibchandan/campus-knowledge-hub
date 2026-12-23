import fs from "fs/promises";
import path from "path";
import jwt from "jsonwebtoken";
import { UserSettings } from "./settings.model.js";
import { User, TokenBlacklist } from "../auth/auth.model.js";
import { RefreshToken } from "../auth/refreshToken.model.js";
import { AiHistory } from "../ai/aiHistory.model.js";
import { Resource } from "../resources/resource.model.js";
import { ResourceReport } from "../resources/resourceReport.model.js";
import { Assignment } from "../assignments/assignment.model.js";
import { Payment, PaymentOrder } from "../payments/payment.model.js";
import { MarketplacePurchase } from "../marketplace/marketplace.model.js";
import { QuizResult } from "../quizzes/quiz.model.js";
import { CommunityGroup, CommunityMessage } from "../community/community.model.js";
import { Notification } from "../notifications/notification.model.js";
import { removeStoredFile } from "../../services/resourceStorage.service.js";
import { uploadDirectory } from "../../middleware/uploadMiddleware.js";
import { env } from "../../config/env.js";
import { createAuditLog } from "../../services/audit.service.js";
import { createHttpError, readString } from "../../utils/requestValidation.js";
import { requirePasswordConfirmation } from "../../utils/passwordConfirmation.js";

const defaultPreferences = {
  emailAnnouncements: true,
  noticeAlerts: true,
  quizReminders: true,
  aiHistoryVisible: true,
  darkModePreferred: true
};

async function getOrCreateSettings(userId) {
  let settings = await UserSettings.findOne({ user: userId });

  if (!settings) {
    settings = await UserSettings.create({
      user: userId,
      notificationPreferences: defaultPreferences,
      blockedUsers: []
    });
  }

  return settings;
}

function readBooleanField(value, field) {
  if (typeof value === "boolean") {
    return value;
  }

  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (normalized === "true") {
      return true;
    }

    if (normalized === "false") {
      return false;
    }
  }

  throw createHttpError(`${field} must be true or false.`);
}

function serializeSettings(settings) {
  const payload = settings.toObject();

  payload.notificationPreferences = {
    ...defaultPreferences,
    ...(payload.notificationPreferences || {})
  };

  payload.blockedUsers = (payload.blockedUsers || []).map((item) => ({
    _id: item._id,
    label: item.label,
    email: item.email || "",
    reason: item.reason || "",
    blockedAt: item.blockedAt
  }));

  return payload;
}

export async function getMySettings(req, res, next) {
  try {
    const settings = await getOrCreateSettings(req.user.id);
    res.json({ success: true, data: serializeSettings(settings) });
  } catch (error) {
    next(error);
  }
}

export async function updateMyPreferences(req, res, next) {
  try {
    const settings = await getOrCreateSettings(req.user.id);
    const incoming = req.body || {};
    const nextPreferences = {
      ...defaultPreferences,
      ...(settings.notificationPreferences?.toObject?.() || settings.notificationPreferences || {})
    };
    const allowedKeys = Object.keys(defaultPreferences);
    const updates = {};

    allowedKeys.forEach((key) => {
      if (incoming[key] !== undefined) {
        const parsed = readBooleanField(incoming[key], key);
        nextPreferences[key] = parsed;
        updates[key] = parsed;
      }
    });

    settings.notificationPreferences = nextPreferences;
    await settings.save();

    await createAuditLog({
      req,
      action: "settings.update_preferences",
      entityType: "settings",
      entityId: settings._id,
      metadata: updates
    });

    res.json({
      success: true,
      message: "Settings preferences updated successfully.",
      data: serializeSettings(settings)
    });
  } catch (error) {
    next(error);
  }
}

export async function addBlockedUser(req, res, next) {
  try {
    const settings = await getOrCreateSettings(req.user.id);
    const label = readString(req.body.label, { field: "Blocked user label", min: 2, max: 120 });
    const email = readString(req.body.email, {
      field: "Blocked user email",
      required: false,
      max: 160
    }).toLowerCase();
    const reason = readString(req.body.reason, {
      field: "Blocked user reason",
      required: false,
      max: 220
    });

    const duplicate = settings.blockedUsers.some(
      (item) =>
        item.label.toLowerCase() === label.toLowerCase() ||
        (email && item.email && item.email.toLowerCase() === email)
    );

    if (duplicate) {
      throw createHttpError("This blocked user entry already exists.", 409);
    }

    settings.blockedUsers.push({
      label,
      email,
      reason
    });
    await settings.save();

    const blockedEntry = settings.blockedUsers[settings.blockedUsers.length - 1];
    await createAuditLog({
      req,
      action: "settings.add_blocked_user",
      entityType: "settings",
      entityId: settings._id,
      metadata: {
        label: blockedEntry.label,
        email: blockedEntry.email
      }
    });

    res.status(201).json({
      success: true,
      message: "Blocked user added successfully.",
      data: {
        _id: blockedEntry._id,
        label: blockedEntry.label,
        email: blockedEntry.email || "",
        reason: blockedEntry.reason || "",
        blockedAt: blockedEntry.blockedAt
      }
    });
  } catch (error) {
    next(error);
  }
}

export async function removeBlockedUser(req, res, next) {
  try {
    await requirePasswordConfirmation(req);
    const settings = await getOrCreateSettings(req.user.id);
    const blockedUserId = readString(req.params.blockedUserId, {
      field: "blockedUserId",
      min: 6,
      max: 80
    });
    const existing = settings.blockedUsers.id(blockedUserId);

    if (!existing) {
      throw createHttpError("Blocked user entry not found.", 404);
    }

    const removedLabel = existing.label;
    existing.deleteOne();
    await settings.save();

    await createAuditLog({
      req,
      action: "settings.remove_blocked_user",
      entityType: "settings",
      entityId: settings._id,
      metadata: { blockedUserId, label: removedLabel }
    });

    res.json({
      success: true,
      message: "Blocked user removed successfully.",
      data: serializeSettings(settings)
    });
  } catch (error) {
    next(error);
  }
}

export async function requestEmailMigration(req, res, next) {
  try {
    const user = await User.findById(req.user.id);
    if (!user) throw createHttpError("User not found", 404);
    if (user.role !== "representative") {
      throw createHttpError("Only representatives can request an email migration.", 403);
    }

    const newEmail = readString(req.body.newEmail, { field: "New Email" }).toLowerCase();
    
    // Check if new email is already in use
    const existing = await User.findOne({ email: newEmail });
    if (existing) {
      throw createHttpError("This email is already registered to another account.", 409);
    }

    user.pendingEmailMigration = newEmail;
    user.pendingEmailMigrationStatus = "pending";
    await user.save();

    await createAuditLog({
      req,
      action: "settings.request_email_migration",
      entityType: "user",
      entityId: user._id,
      metadata: { newEmail }
    });

    res.json({
      success: true,
      message: "Email migration requested. Pending admin approval."
    });
  } catch (error) {
    next(error);
  }
}

export async function exportMyData(req, res, next) {
  try {
    const userId = req.user.id;
    const user = await User.findById(userId);
    if (!user) {
      throw createHttpError("User not found.", 404);
    }

    const [
      settings,
      aiHistory,
      resources,
      assignments,
      payments,
      paymentOrders,
      purchases,
      quizResults,
      notifications
    ] = await Promise.all([
      UserSettings.findOne({ user: userId }).lean(),
      AiHistory.find({ user: userId }).select("-answer.debug").sort({ createdAt: -1 }).lean(),
      Resource.find({ uploadedBy: userId }).select("title categoryId programId branchId semesterId subjectId visibility fileOriginalName createdAt").lean(),
      Assignment.find({ author: userId }).select("title subject message createdAt").lean(),
      Payment.find({ user: userId }).select("-razorpaySignature").sort({ createdAt: -1 }).lean(),
      PaymentOrder.find({ buyer: userId }).select("-gatewaySignature").sort({ createdAt: -1 }).lean(),
      MarketplacePurchase.find({ buyer: userId }).populate("item", "title price currency resourceType").sort({ createdAt: -1 }).lean(),
      QuizResult.find({ studentId: userId }).sort({ createdAt: -1 }).lean(),
      Notification.find({ recipientId: userId }).sort({ createdAt: -1 }).limit(100).lean()
    ]);

    await createAuditLog({
      req,
      action: "user.export_data",
      entityType: "user",
      entityId: user._id,
      message: "User exported personal account data."
    });

    res.json({
      success: true,
      data: {
        exportedAt: new Date().toISOString(),
        profile: {
          ...user.toSafeObject(),
          acceptedTermsAt: user.acceptedTermsAt || null,
          acceptedTermsVersion: user.acceptedTermsVersion || "",
          ageConfirmedAt: user.ageConfirmedAt || null,
          premiumUntil: user.premiumUntil || null
        },
        settings: settings
          ? {
              notificationPreferences: settings.notificationPreferences,
              blockedUsers: settings.blockedUsers
            }
          : null,
        aiHistory,
        resources,
        assignments,
        payments,
        paymentOrders,
        purchases,
        quizResults,
        notifications
      }
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteMyAccount(req, res, next) {
  try {
    await requirePasswordConfirmation(req);

    const userId = req.user.id;
    const user = await User.findById(userId);
    if (!user) {
      throw createHttpError("User not found.", 404);
    }

    if (user.role === "admin") {
      const otherAdmins = await User.countDocuments({
        _id: { $ne: user._id },
        role: "admin",
        status: "active"
      });
      if (otherAdmins === 0) {
        throw createHttpError("Cannot delete the sole active administrator account.", 400);
      }
    }

    // 1. Delete local verification proof document if present
    if (user.studentProofStoredName) {
      const baseDir = path.resolve(uploadDirectory);
      const proofPath = path.resolve(baseDir, user.studentProofStoredName);
      if (proofPath.startsWith(baseDir + path.sep)) {
        await fs.unlink(proofPath).catch(() => {});
      }
    }

    // 2. Delete user's personal resources and stored files
    const personalResources = await Resource.find({
      uploadedBy: user._id,
      visibility: "personal"
    });
    await Promise.all(personalResources.map((doc) => removeStoredFile(doc).catch(() => {})));
    if (personalResources.length) {
      await Resource.deleteMany({ _id: { $in: personalResources.map((doc) => doc._id) } });
    }

    // 3. Remove personal records, settings, AI history, tokens, notifications, community participation
    await Promise.all([
      UserSettings.deleteMany({ user: user._id }),
      AiHistory.deleteMany({ user: user._id }),
      RefreshToken.deleteMany({ user: user._id }),
      Notification.deleteMany({ recipientId: user._id }),
      ResourceReport.deleteMany({ reportedBy: user._id }),
      QuizResult.deleteMany({ studentId: user._id }),
      CommunityMessage.deleteMany({ sender: user._id }),
      CommunityGroup.updateMany({ members: user._id }, { $pull: { members: user._id } })
    ]);

    // 4. Blacklist active access token & clear refresh cookie
    if (req.token) {
      const decoded = jwt.decode(req.token);
      if (decoded?.exp) {
        await TokenBlacklist.create({
          token: req.token,
          expiresAt: new Date(decoded.exp * 1000)
        }).catch(() => {});
      }
    }

    res.clearCookie(env.authCookieName, {
      httpOnly: true,
      secure: true,
      sameSite: env.cookieSameSite === "strict" || env.cookieSameSite === "none" ? env.cookieSameSite : "lax",
      path: "/"
    });

    await createAuditLog({
      req,
      action: "user.delete_account",
      entityType: "user",
      entityId: user._id,
      actorEmail: "[deleted]",
      message: "User permanently deleted their account and personal data."
    });

    await user.deleteOne();

    res.json({
      success: true,
      message: "Your account and personal data have been permanently deleted."
    });
  } catch (error) {
    next(error);
  }
}
