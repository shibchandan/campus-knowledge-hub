import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import crypto from "crypto";

export function createToken(payload) {
  return jwt.sign(payload, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

export function createTwoFactorChallengeToken(userId) {
  return jwt.sign(
    { id: String(userId), purpose: "2fa_login" },
    env.jwtSecret,
    { expiresIn: "5m" }
  );
}

export function createRefreshToken(payload) {
  const payloadWithJti = { ...payload, jti: crypto.randomUUID() };
  return jwt.sign(payloadWithJti, env.jwtRefreshSecret, { expiresIn: env.jwtRefreshExpiresIn });
}
