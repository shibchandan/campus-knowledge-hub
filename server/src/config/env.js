import os from "os";
import dotenv from "dotenv";
import crypto from "crypto";
import { readConfigValue, readListValue, readSecretValue } from "./secretLoader.js";

dotenv.config();

const envNodeEnv = (process.env.NODE_ENV || "development").trim().toLowerCase();

export function parseClientOrigin(value, nodeEnv) {
  const url = value.trim();
  if (!/^https?:\/\/[^/?#@\\\s]+\/?$/i.test(url) || !URL.canParse(url)) {
    throw new Error("CLIENT_URL must be a single HTTP or HTTPS origin without a path.");
  }
  const { origin, protocol } = new URL(url);
  if (nodeEnv === "production" && protocol !== "https:") {
    throw new Error("CLIENT_URL must use HTTPS in production.");
  }
  return origin;
}

let resolvedJwtSecret = readSecretValue("JWT_SECRET", "");
let resolvedJwtRefreshSecret = readSecretValue("JWT_REFRESH_SECRET", "");

if (!resolvedJwtSecret) {
  if (envNodeEnv === "production") {
    throw new Error("FATAL ERROR: JWT_SECRET is not defined in production environment.");
  }
  // Fallback for development only: strong random string
  resolvedJwtSecret = crypto.randomBytes(32).toString("hex");
  console.warn("WARNING: JWT_SECRET not set. Using a random generated secret for development.");
}

if (!resolvedJwtRefreshSecret) {
  if (envNodeEnv === "production") {
    throw new Error("FATAL ERROR: JWT_REFRESH_SECRET is not defined in production environment.");
  }
  // Fallback for development only
  resolvedJwtRefreshSecret = crypto.randomBytes(32).toString("hex");
  console.warn("WARNING: JWT_REFRESH_SECRET not set. Using a random generated secret for development.");
}

const resolvedJwtPreviousSecrets = readListValue("JWT_PREVIOUS_SECRETS").filter(
  (secret) => secret !== resolvedJwtSecret
);

const resolvedJwtRefreshPreviousSecrets = readListValue("JWT_REFRESH_PREVIOUS_SECRETS").filter(
  (secret) => secret !== resolvedJwtRefreshSecret
);

export const env = {
  instanceId: process.env.INSTANCE_ID || process.env.HOSTNAME || os.hostname(),
  port: Number(process.env.PORT || 5000),
  mongodbUri: process.env.MONGODB_URI || "",
  jwtSecret: resolvedJwtSecret,
  jwtPreviousSecrets: resolvedJwtPreviousSecrets,
  jwtAllVerificationSecrets: [resolvedJwtSecret, ...resolvedJwtPreviousSecrets],
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "15m",
  jwtRefreshSecret: resolvedJwtRefreshSecret,
  jwtRefreshPreviousSecrets: resolvedJwtRefreshPreviousSecrets,
  jwtRefreshAllVerificationSecrets: [resolvedJwtRefreshSecret, ...resolvedJwtRefreshPreviousSecrets],
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d",
  clientUrl: parseClientOrigin(process.env.CLIENT_URL || "https://campus-knowledge-hub.com", envNodeEnv),
  nodeEnv: envNodeEnv,
  trustProxy: Number(process.env.TRUST_PROXY || 0),
  enforceHttps: String(process.env.ENFORCE_HTTPS || "false").trim().toLowerCase() === "true",
  authCookieName: process.env.AUTH_COOKIE_NAME || "campus_auth",
  authTokenInCookie:
    String(process.env.AUTH_TOKEN_IN_COOKIE || "false").trim().toLowerCase() === "true",
  cookieSameSite: (process.env.COOKIE_SAMESITE || "lax").trim().toLowerCase(),
  cookieSecure: true,
  malwareScanMode: (
    process.env.MALWARE_SCAN_MODE ||
    ((process.env.NODE_ENV || "").trim().toLowerCase() === "production" ? "on" : "off")
  )
    .trim()
    .toLowerCase(),
  malwareScanCommand: process.env.MALWARE_SCAN_COMMAND || "clamscan",
  malwareScanArgs: String(process.env.MALWARE_SCAN_ARGS || "--no-summary")
    .trim()
    .split(/\s+/)
    .filter(Boolean),
  malwareScanTimeoutMs: Number(process.env.MALWARE_SCAN_TIMEOUT_MS || 30000),
  malwareScanBlockOnError:
    String(process.env.MALWARE_SCAN_BLOCK_ON_ERROR || "true").trim().toLowerCase() === "true",
  aiProvider: (process.env.AI_PROVIDER || "").trim().toLowerCase(),
  openAiApiKey: readSecretValue("OPENAI_API_KEY", ""),
  openAiModel: (process.env.OPENAI_MODEL || "gpt-4o-mini").trim(),
  geminiApiKey: readSecretValue("GEMINI_API_KEY", "").trim(),
  geminiModel: (process.env.GEMINI_MODEL || "gemini-3.5-flash").trim() || "gemini-3.5-flash",
  anthropicApiKey: readSecretValue("ANTHROPIC_API_KEY", "").trim(),
  anthropicModel: process.env.ANTHROPIC_MODEL || "claude-3-5-sonnet-20241022",
  smtpHost: process.env.SMTP_HOST || "",
  smtpPort: Number(process.env.SMTP_PORT || 587),
  smtpSecure: String(process.env.SMTP_SECURE || "false").trim().toLowerCase() === "true",
  smtpUser: process.env.SMTP_USER || "",
  smtpPass: readSecretValue("SMTP_PASS", ""),
  smtpFrom: process.env.SMTP_FROM || "no-reply@campus-knowledge-hub.local",
  adminNotificationEmails: readListValue("ADMIN_NOTIFICATION_EMAILS"),
  r2Endpoint: process.env.R2_ENDPOINT || "",
  r2BucketName: process.env.R2_BUCKET_NAME || "",
  r2AccessKeyId: process.env.R2_ACCESS_KEY_ID || "",
  r2SecretAccessKey: readSecretValue("R2_SECRET_ACCESS_KEY", ""),
  r2PublicBaseUrl: process.env.R2_PUBLIC_BASE_URL || "",
  r2Folder: process.env.R2_FOLDER || "campus-knowledge-hub",
  cloudinaryCloudName: readConfigValue("CLOUDINARY_CLOUD_NAME", ""),
  cloudinaryApiKey: readSecretValue("CLOUDINARY_API_KEY", ""),
  cloudinaryApiSecret: readSecretValue("CLOUDINARY_API_SECRET", ""),
  marketplacePlatformFeePercent: Number(process.env.MARKETPLACE_PLATFORM_FEE_PERCENT || 5),
  marketplaceGstPercent: Number(process.env.MARKETPLACE_GST_PERCENT || 18),
  marketplaceBasicSubscriptionDays: Number(process.env.MARKETPLACE_BASIC_SUBSCRIPTION_DAYS || 30),
  razorpayKeyId: readSecretValue("RAZORPAY_KEY_ID", ""),
  razorpayKeySecret: readSecretValue("RAZORPAY_KEY_SECRET", ""),
  abuseProtectionEnabled:
    String(process.env.ABUSE_PROTECTION_ENABLED || "true").trim().toLowerCase() === "true",
  abuseRequireUserAgent:
    String(process.env.ABUSE_REQUIRE_USER_AGENT || "true").trim().toLowerCase() === "true",
  blockedIpSet: new Set(readListValue("BLOCKED_IPS")),
  multiInstanceEnabled:
    String(process.env.MULTI_INSTANCE_ENABLED || "false").trim().toLowerCase() === "true",
  serverRequestTimeoutMs: Number(process.env.SERVER_REQUEST_TIMEOUT_MS || 60000),
  serverHeadersTimeoutMs: Number(process.env.SERVER_HEADERS_TIMEOUT_MS || 65000),
  serverKeepAliveTimeoutMs: Number(process.env.SERVER_KEEP_ALIVE_TIMEOUT_MS || 5000),
  serverShutdownGraceMs: Number(process.env.SERVER_SHUTDOWN_GRACE_MS || 10000),
  redisUrl: readSecretValue("REDIS_URL", ""),
  enforceCloudStorage: String(process.env.ENFORCE_CLOUD_STORAGE || "false").trim().toLowerCase() === "true",
  serveFrontend: String(process.env.SERVE_FRONTEND || "false").trim().toLowerCase() === "true"
};
