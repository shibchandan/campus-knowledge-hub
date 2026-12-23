import { Router } from "express";
import { createNote, getNotes } from "./note.controller.js";
import { authorize, optionalProtect, protect } from "../../middleware/authMiddleware.js";

export const noteRouter = Router();

noteRouter.get("/", optionalProtect, getNotes);
noteRouter.post("/", protect, authorize("representative", "admin"), createNote);
