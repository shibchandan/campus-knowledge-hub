import test from "node:test";
import assert from "node:assert/strict";
import { login2fa } from "../src/modules/auth/auth.controller.js";
import { verifyPayment } from "../src/modules/payments/payment.controller.js";
import { Payment } from "../src/modules/payments/payment.model.js";
import { encryptSensitiveField, decryptSensitiveField } from "../src/utils/fieldCrypto.js";
import { calculateToken, generateSecret, verifyToken } from "../src/utils/totp.js";
import { createTwoFactorChallengeToken } from "../src/utils/createToken.js";

test("login2fa rejects requests missing pre-auth twoFactorToken", async () => {
  let caughtError = null;
  await login2fa(
    { body: { userId: "507f1f77bcf86cd799439011", code: "123456" } },
    { json() {} },
    (err) => {
      caughtError = err;
    }
  );
  assert.equal(caughtError?.statusCode, 400);
});

test("login2fa rejects forged or mismatched twoFactorToken", async () => {
  const wrongUserToken = createTwoFactorChallengeToken("507f1f77bcf86cd799439099");
  let caughtError = null;
  await login2fa(
    {
      body: {
        userId: "507f1f77bcf86cd799439011",
        code: "123456",
        twoFactorToken: wrongUserToken
      }
    },
    { json() {} },
    (err) => {
      caughtError = err;
    }
  );
  assert.equal(caughtError?.statusCode, 401);
});

test("verifyPayment rejects cross-user payment verification", async (t) => {
  t.mock.method(Payment, "findOne", async () => ({
    _id: "pay1",
    user: "owner-user-id",
    status: "created"
  }));

  let statusCode = 0;
  let payload = null;
  await verifyPayment(
    {
      user: { id: "attacker-user-id" },
      body: {
        razorpay_order_id: "order_123",
        razorpay_payment_id: "pay_123",
        razorpay_signature: "sig_123"
      }
    },
    {
      status(code) {
        statusCode = code;
        return this;
      },
      json(body) {
        payload = body;
      }
    },
    (err) => {
      if (err) throw err;
    }
  );

  assert.equal(statusCode, 403);
  assert.equal(payload?.success, false);
});

test("verifyPayment treats already paid order idempotently without re-granting", async (t) => {
  t.mock.method(Payment, "findOne", async () => ({
    _id: "pay1",
    user: "user-1",
    status: "paid",
    paymentType: "subscription"
  }));

  let payload = null;
  await verifyPayment(
    {
      user: { id: "user-1" },
      body: {
        razorpay_order_id: "order_123",
        razorpay_payment_id: "pay_123",
        razorpay_signature: "sig_123"
      }
    },
    {
      status() {
        return this;
      },
      json(body) {
        payload = body;
      }
    },
    (err) => {
      if (err) throw err;
    }
  );

  assert.equal(payload?.success, true);
  assert.equal(payload?.alreadyVerified, true);
});

test("fieldCrypto encrypts and decrypts TOTP secrets with legacy plaintext compatibility", () => {
  const secret = generateSecret();
  const encrypted = encryptSensitiveField(secret);
  assert.ok(encrypted.startsWith("enc:v1:"));
  assert.notEqual(encrypted, secret);
  assert.equal(decryptSensitiveField(encrypted), secret);
  assert.equal(decryptSensitiveField(secret), secret);
});

test("totp verifies strict 6-digit codes and rejects malformed strings", () => {
  const secret = generateSecret();
  const counter = Math.floor(Date.now() / 1000 / 30);
  const validCode = calculateToken(secret, counter);

  assert.equal(verifyToken(secret, validCode), true);
  assert.equal(verifyToken(secret, "1e3456"), false);
  assert.equal(verifyToken(secret, " 12345"), false);
  assert.equal(verifyToken(secret, "000000"), validCode === "000000");
});
