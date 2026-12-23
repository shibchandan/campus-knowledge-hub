import { Note } from "./note.model.js";
import { createHttpError, readEnum, readString } from "../../utils/requestValidation.js";

export async function createNote(req, res, next) {
  try {
    const title = readString(req.body?.title, { field: "title", min: 2, max: 160 });
    const type = readEnum(req.body?.type, {
      field: "type",
      allowed: ["notes", "ppt", "book", "pyq", "solution"]
    });
    const course = readString(req.body?.course, { field: "course", min: 1, max: 120 });
    const semester = readString(req.body?.semester, { field: "semester", min: 1, max: 60 });
    const professorName = readString(req.body?.professorName, {
      field: "professorName",
      required: false,
      max: 120
    });
    const tags = Array.isArray(req.body?.tags)
      ? req.body.tags
          .slice(0, 12)
          .map((tag) => String(tag || "").trim().slice(0, 40))
          .filter(Boolean)
      : [];
    const versions = Array.isArray(req.body?.versions)
      ? req.body.versions
          .slice(0, 10)
          .map((v) => ({
            versionLabel: readString(v?.versionLabel, { field: "versionLabel", min: 1, max: 40 }),
            fileUrl: readString(v?.fileUrl, { field: "fileUrl", min: 4, max: 500 })
          }))
          .filter((v) => /^https?:\/\/\S+$/i.test(v.fileUrl))
      : [];
    const isPaid = Boolean(req.body?.isPaid);
    const price = isPaid ? Math.max(0, Number(req.body?.price || 0)) : 0;

    if (!Number.isFinite(price)) {
      throw createHttpError("Invalid note price.", 400);
    }

    const note = await Note.create({
      title,
      type,
      course,
      semester,
      professorName,
      tags,
      versions,
      isPaid,
      price,
      uploadedBy: req.user.id
    });

    res.status(201).json({ success: true, data: note });
  } catch (error) {
    next(error);
  }
}

export async function getNotes(req, res, next) {
  try {
    const filters = {};
    if (req.query.course) filters.course = readString(req.query.course, { field: "course", max: 120 });
    if (req.query.semester) filters.semester = readString(req.query.semester, { field: "semester", max: 60 });
    if (req.query.type) {
      filters.type = readEnum(req.query.type, {
        field: "type",
        allowed: ["notes", "ppt", "book", "pyq", "solution"]
      });
    }

    const notes = await Note.find(filters).populate("uploadedBy", "fullName role");
    const sanitizedNotes = notes.map((doc) => {
      const obj = doc.toObject();
      const isOwner = req.user?.id && String(obj.uploadedBy?._id || obj.uploadedBy) === String(req.user.id);
      const isAdmin = req.user?.role === "admin";
      if (obj.isPaid && !isOwner && !isAdmin) {
        obj.versions = (obj.versions || []).map(({ versionLabel, uploadedAt }) => ({
          versionLabel,
          uploadedAt
        }));
      }
      return obj;
    });

    res.json({ success: true, data: sanitizedNotes });
  } catch (error) {
    next(error);
  }
}
