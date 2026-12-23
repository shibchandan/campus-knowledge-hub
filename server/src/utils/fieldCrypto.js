import crypto from "crypto";
import { env } from "../config/env.js";

const PREFIX = "enc:v1:";

function deriveKey() {
  const baseSecret = process.env.TOTP_ENCRYPTION_KEY || env.jwtSecret;
  return crypto.hkdfSync(
    "sha256",
    Buffer.from(baseSecret, "utf8"),
    Buffer.from("campus-knowledge-hub-field-salt", "utf8"),
    Buffer.from("totp-secret-encryption-v1", "utf8"),
    32
  );
}

export function encryptSensitiveField(plaintext) {
  if (!plaintext || typeof plaintext !== "string") return "";
  if (plaintext.startsWith(PREFIX)) return plaintext;

  const key = deriveKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptSensitiveField(stored) {
  if (!stored || typeof stored !== "string") return "";
  if (!stored.startsWith(PREFIX)) {
    // Legacy plaintext fallback
    return stored;
  }

  const parts = stored.slice(PREFIX.length).split(":");
  if (parts.length !== 3) {
    throw new Error("Malformed encrypted sensitive field.");
  }

  const [ivHex, tagHex, dataHex] = parts;
  const key = deriveKey();
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, "hex")),
    decipher.final()
  ]);
  return decrypted.toString("utf8");
}
