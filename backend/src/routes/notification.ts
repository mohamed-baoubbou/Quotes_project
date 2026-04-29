import express from "express";
import {
  getNotifications,
  markAsRead,
} from "../controllers/notification/notificationController";
import authMiddleware from "../middleware/authMiddleware";

const router = express.Router();

router.get("/:id", authMiddleware, getNotifications);
router.put("/read/:id", authMiddleware, markAsRead);

export default router;