import Razorpay from "razorpay";
import crypto from "crypto";
import { Payment } from "./payment.model.js";
import { User } from "../auth/auth.model.js";
import { CommunityGroup } from "../community/community.model.js";
import { Assignment } from "../assignments/assignment.model.js";
import { env } from "../../config/env.js";
import { CircuitBreaker } from "../../utils/circuitBreaker.js";
import { createHttpError, readMongoId } from "../../utils/requestValidation.js";

const razorpayCircuitBreaker = new CircuitBreaker("Razorpay", {
  failureThreshold: 3,
  requestTimeout: 8000,
  cooldownPeriod: 60000
});

if (!env.razorpayKeyId || !env.razorpayKeySecret) {
  console.warn("Payment gateway keys are missing. Payments will fail.");
}

const razorpay = new Razorpay({
  key_id: env.razorpayKeyId || "placeholder",
  key_secret: env.razorpayKeySecret || "placeholder"
});

const VALID_PAYMENT_TYPES = new Set(["subscription", "single_unlock", "group_capacity"]);

function timingSafeHexEqual(expected, actual) {
  if (typeof expected !== "string" || typeof actual !== "string") return false;
  const bufA = Buffer.from(expected, "utf8");
  const bufB = Buffer.from(actual, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function createOrder(req, res, next) {
  try {
    const { paymentType, targetId, extraCapacity } = req.body || {};

    if (!VALID_PAYMENT_TYPES.has(paymentType)) {
      throw createHttpError("Invalid paymentType. Allowed: subscription, single_unlock, group_capacity.", 400);
    }

    let cleanedTargetId = null;
    let cleanedExtraCapacity = 0;
    let amountInRupees = 0;

    if (paymentType === "subscription") {
      amountInRupees = 69;
    } else if (paymentType === "single_unlock") {
      cleanedTargetId = readMongoId(targetId, { field: "targetId" });
      const assignment = await Assignment.findById(cleanedTargetId).select("_id");
      if (!assignment) {
        throw createHttpError("Target assignment not found.", 404);
      }
      amountInRupees = 2;
    } else if (paymentType === "group_capacity") {
      cleanedTargetId = readMongoId(targetId, { field: "targetId" });
      const parsedCap = Number(extraCapacity);
      if (!Number.isInteger(parsedCap) || parsedCap < 100 || parsedCap > 10000 || parsedCap % 100 !== 0) {
        throw createHttpError("extraCapacity must be an integer multiple of 100 between 100 and 10000.", 400);
      }
      const group = await CommunityGroup.findById(cleanedTargetId);
      if (!group) {
        throw createHttpError("Community group not found.", 404);
      }
      const isMember = group.members?.some((m) => String(m) === String(req.user.id));
      const isAdmin = String(group.admin) === String(req.user.id) || req.user.role === "admin";
      if (!isMember && !isAdmin) {
        throw createHttpError("Only group members or admins can purchase capacity upgrades.", 403);
      }
      cleanedExtraCapacity = parsedCap;
      amountInRupees = (cleanedExtraCapacity / 100) * 25;
    }

    const amountInPaise = Math.round(amountInRupees * 100);
    if (!Number.isInteger(amountInPaise) || amountInPaise <= 0) {
      throw createHttpError("Computed payment amount is invalid.", 400);
    }

    const options = {
      amount: amountInPaise,
      currency: "INR",
      receipt: `receipt_order_${Date.now()}`
    };

    const order = await razorpayCircuitBreaker.fire(
      () => razorpay.orders.create(options),
      (err) => {
        throw new Error(
          err?.message
            ? `Payment Gateway Error: ${err.message}`
            : "Payment Gateway is currently unavailable. Please try again later."
        );
      }
    );

    await Payment.create({
      user: req.user.id,
      razorpayOrderId: order.id,
      amount: amountInPaise,
      paymentType,
      targetId: cleanedTargetId,
      extraCapacity: cleanedExtraCapacity
    });

    res.status(201).json({
      success: true,
      data: {
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
        key: env.razorpayKeyId
      }
    });
  } catch (error) {
    next(error);
  }
}

export async function verifyPayment(req, res, next) {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
    if (
      typeof razorpay_order_id !== "string" ||
      typeof razorpay_payment_id !== "string" ||
      typeof razorpay_signature !== "string" ||
      !razorpay_order_id.trim() ||
      !razorpay_payment_id.trim() ||
      !razorpay_signature.trim()
    ) {
      throw createHttpError("Payment verification payload is incomplete.", 400);
    }

    const payment = await Payment.findOne({ razorpayOrderId: razorpay_order_id.trim() });
    if (!payment) {
      return res.status(404).json({ success: false, message: "Order not found." });
    }

    if (String(payment.user) !== String(req.user.id)) {
      return res.status(403).json({ success: false, message: "This payment order does not belong to your account." });
    }

    if (payment.status === "paid") {
      return res.json({
        success: true,
        alreadyVerified: true,
        message: "Payment already verified for this order.",
        data: { paymentType: payment.paymentType }
      });
    }

    if (!env.razorpayKeySecret) {
      throw createHttpError("Payment gateway secret is not configured.", 500);
    }

    const body = `${razorpay_order_id.trim()}|${razorpay_payment_id.trim()}`;
    const expectedSignature = crypto
      .createHmac("sha256", env.razorpayKeySecret)
      .update(body)
      .digest("hex");

    if (!timingSafeHexEqual(expectedSignature, razorpay_signature.trim())) {
      payment.status = "failed";
      await payment.save();
      return res.status(400).json({ success: false, message: "Invalid payment signature." });
    }

    const order = await razorpayCircuitBreaker.fire(
      () => razorpay.orders.fetch(razorpay_order_id.trim()),
      (err) => {
        throw new Error(
          err?.message
            ? `Payment Gateway Error: ${err.message}`
            : "Payment Gateway is currently unavailable. Please try again later."
        );
      }
    );

    if (order.amount !== payment.amount) {
      return res.status(400).json({ success: false, message: "Payment amount mismatch." });
    }

    if (order.currency !== "INR") {
      return res.status(400).json({ success: false, message: "Currency mismatch." });
    }

    if (order.status !== "paid") {
      return res.status(400).json({ success: false, message: "Order not completed." });
    }

    // Atomic state transition prevents concurrent replay / double fulfillment
    const claimed = await Payment.findOneAndUpdate(
      { _id: payment._id, status: { $ne: "paid" } },
      {
        $set: {
          status: "paid",
          razorpayPaymentId: razorpay_payment_id.trim(),
          razorpaySignature: razorpay_signature.trim()
        }
      },
      { new: true }
    );

    if (!claimed) {
      return res.json({
        success: true,
        alreadyVerified: true,
        message: "Payment already verified for this order.",
        data: { paymentType: payment.paymentType }
      });
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      throw createHttpError("User not found.", 404);
    }

    if (claimed.paymentType === "subscription") {
      const currentExpiry = user.premiumUntil && user.premiumUntil > new Date() ? new Date(user.premiumUntil) : new Date();
      currentExpiry.setMonth(currentExpiry.getMonth() + 1);
      user.premiumUntil = currentExpiry;
    } else if (claimed.paymentType === "single_unlock" && claimed.targetId) {
      const alreadyUnlocked = user.unlockedAssignments.some((id) => String(id) === String(claimed.targetId));
      if (!alreadyUnlocked) {
        user.unlockedAssignments.push(claimed.targetId);
      }
    } else if (claimed.paymentType === "group_capacity" && claimed.targetId && claimed.extraCapacity > 0) {
      await CommunityGroup.findByIdAndUpdate(claimed.targetId, {
        $inc: { maxCapacity: claimed.extraCapacity }
      });
    }

    await user.save();

    req.user.premiumUntil = user.premiumUntil;
    req.user.unlockedAssignments = user.unlockedAssignments;

    res.json({
      success: true,
      message: "Payment verified successfully.",
      data: { paymentType: claimed.paymentType }
    });
  } catch (error) {
    next(error);
  }
}
