import { Router } from "express";
import { protect } from "../../middleware/authMiddleware.js";
import {
  addBlockedUser,
  deleteMyAccount,
  exportMyData,
  getMySettings,
  removeBlockedUser,
  updateMyPreferences,
  requestEmailMigration
} from "./settings.controller.js";

export const settingsRouter = Router();

settingsRouter.get("/me", protect, getMySettings);
settingsRouter.get("/me/export", protect, exportMyData);
settingsRouter.delete("/me", protect, deleteMyAccount);
settingsRouter.patch("/preferences", protect, updateMyPreferences);
settingsRouter.post("/blocked-users", protect, addBlockedUser);
settingsRouter.delete("/blocked-users/:blockedUserId", protect, removeBlockedUser);
settingsRouter.post("/request-email-migration", protect, requestEmailMigration);
