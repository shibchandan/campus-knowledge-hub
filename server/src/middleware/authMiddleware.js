import { User, TokenBlacklist } from "../modules/auth/auth.model.js";
import { verifyTokenWithRotation } from "../utils/verifyToken.js";

// Browser media elements and download links cannot set an Authorization header.
export function acceptFileToken(req, _res, next) {
  if (typeof req.query.accessToken === "string") {
    req.fileAccessToken = req.query.accessToken;
  }
  next();
}

function readAccessToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader) {
    return authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  }
  return req.fileAccessToken || "";
}

export async function protect(req, _res, next) {
  const token = readAccessToken(req);
  if (!token) {
    const error = new Error("Unauthorized");
    error.statusCode = 401;
    return next(error);
  }

  try {
    const isBlacklisted = await TokenBlacklist.exists({ token });
    if (isBlacklisted) {
      const error = new Error("Token has been revoked");
      error.statusCode = 401;
      return next(error);
    }

    const decoded = verifyTokenWithRotation(token);
    const user = await User.findById(decoded.id);

    if (!user) {
      const error = new Error("User not found");
      error.statusCode = 401;
      return next(error);
    }

    if (
      user.passwordChangedAt &&
      typeof decoded.iat === "number" &&
      decoded.iat * 1000 < new Date(user.passwordChangedAt).getTime() - 1000
    ) {
      const error = new Error("Session expired after password change. Please log in again.");
      error.statusCode = 401;
      return next(error);
    }

    const status = user.status || "active";

    if (status !== "active") {
      const error = new Error(
        status === "banned"
          ? "This account has been banned by an administrator."
          : "This account has been suspended by an administrator."
      );
      error.statusCode = 403;
      return next(error);
    }

    req.token = token;
    req.user = {
      id: user._id.toString(),
      role: user.role,
      email: user.email,
      collegeName: user.collegeName || "",
      collegeStudentId: user.collegeStudentId || "",
      studentVerificationStatus: user.studentVerificationStatus || "none",
      status
    };
    return next();
  } catch {
    const error = new Error("Invalid token");
    error.statusCode = 401;
    return next(error);
  }
}

export async function optionalProtect(req, _res, next) {
  const token = readAccessToken(req);
  if (!token) {
    return next();
  }

  try {
    const isBlacklisted = await TokenBlacklist.exists({ token });
    if (isBlacklisted) {
      return next();
    }

    const decoded = verifyTokenWithRotation(token);
    const user = await User.findById(decoded.id);

    if (!user) {
      return next();
    }

    const status = user.status || "active";
    if (status !== "active") {
      return next();
    }

    req.token = token;
    req.user = {
      id: user._id.toString(),
      role: user.role,
      email: user.email,
      collegeName: user.collegeName || "",
      collegeStudentId: user.collegeStudentId || "",
      studentVerificationStatus: user.studentVerificationStatus || "none",
      status
    };
    return next();
  } catch {
    return next();
  }
}

export function authorize(...roles) {
  return (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      const error = new Error("Forbidden");
      error.statusCode = 403;
      return next(error);
    }

    return next();
  };
}
