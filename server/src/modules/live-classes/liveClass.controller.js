import crypto from "crypto";
import { LiveClass } from "./liveClass.model.js";
import { createHttpError, readEnum, readMongoId, readString } from "../../utils/requestValidation.js";

function pickLiveClassUpdates(body = {}, { isCreate = false } = {}) {
  const updates = {};

  if (isCreate || body.title !== undefined) {
    updates.title = readString(body.title, { field: "title", min: 2, max: 160 });
  }
  if (body.description !== undefined) {
    updates.description = readString(body.description, { field: "description", required: false, max: 1000 });
  }
  if (isCreate || body.subject !== undefined) {
    updates.subject = readString(body.subject, { field: "subject", min: 1, max: 120 });
  }
  if (isCreate || body.semester !== undefined) {
    updates.semester = readString(body.semester, { field: "semester", min: 1, max: 60 });
  }
  if (isCreate || body.scheduledAt !== undefined) {
    const parsedDate = new Date(body.scheduledAt);
    if (Number.isNaN(parsedDate.getTime())) {
      throw createHttpError("scheduledAt must be a valid date.", 400);
    }
    updates.scheduledAt = parsedDate;
  }
  if (body.duration !== undefined) {
    const duration = Number(body.duration);
    if (!Number.isFinite(duration) || duration < 5 || duration > 600) {
      throw createHttpError("duration must be between 5 and 600 minutes.", 400);
    }
    updates.duration = Math.round(duration);
  }
  if (body.collegeName !== undefined) {
    updates.collegeName = readString(body.collegeName, { field: "collegeName", required: false, max: 120 });
  }
  if (body.status !== undefined) {
    updates.status = readEnum(body.status, {
      field: "status",
      allowed: ["scheduled", "live", "completed", "cancelled"],
      defaultValue: "scheduled"
    });
  }
  if (body.meetingUrl !== undefined && body.meetingUrl !== "") {
    const meetingUrl = readString(body.meetingUrl, { field: "meetingUrl", required: false, max: 400 });
    if (meetingUrl && !/^https:\/\/\S+$/i.test(meetingUrl)) {
      throw createHttpError("meetingUrl must use HTTPS.", 400);
    }
    updates.meetingUrl = meetingUrl;
  }

  return updates;
}

export async function createLiveClass(req, res, next) {
  try {
    const roomId = crypto.randomBytes(8).toString("hex");
    const roomName = `campus-hub-${roomId}`;
    const payload = pickLiveClassUpdates(req.body, { isCreate: true });

    const liveClass = await LiveClass.create({
      ...payload,
      host: req.user.id,
      roomName
    });

    res.status(201).json({ success: true, data: liveClass });
  } catch (error) {
    next(error);
  }
}

export async function getLiveClasses(req, res, next) {
  try {
    const filters = {};
    if (req.query.subject) filters.subject = readString(req.query.subject, { field: "subject", max: 120 });
    if (req.query.semester) filters.semester = readString(req.query.semester, { field: "semester", max: 60 });
    if (req.query.status) {
      filters.status = readEnum(req.query.status, {
        field: "status",
        allowed: ["scheduled", "live", "completed", "cancelled"]
      });
    }

    const liveClasses = await LiveClass.find(filters)
      .populate("host", "fullName role")
      .sort({ scheduledAt: -1 });

    res.json({ success: true, data: liveClasses });
  } catch (error) {
    next(error);
  }
}

export async function updateLiveClass(req, res, next) {
  try {
    const id = readMongoId(req.params.id, { field: "id" });
    const liveClass = await LiveClass.findById(id);
    if (!liveClass) {
      return res.status(404).json({ success: false, message: "Live class not found" });
    }

    if (liveClass.host.toString() !== req.user.id && req.user.role !== "admin") {
      return res.status(403).json({ success: false, message: "Not authorized to update this live class" });
    }

    const updates = pickLiveClassUpdates(req.body, { isCreate: false });
    const updated = await LiveClass.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true, runValidators: true }
    ).populate("host", "fullName role");

    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
}

export async function deleteLiveClass(req, res, next) {
  try {
    const id = readMongoId(req.params.id, { field: "id" });
    const liveClass = await LiveClass.findById(id);
    if (!liveClass) {
      return res.status(404).json({ success: false, message: "Live class not found" });
    }

    if (liveClass.host.toString() !== req.user.id && req.user.role !== "admin") {
      return res.status(403).json({ success: false, message: "Not authorized to delete this live class" });
    }

    await liveClass.deleteOne();
    res.json({ success: true, message: "Live class deleted successfully" });
  } catch (error) {
    next(error);
  }
}
