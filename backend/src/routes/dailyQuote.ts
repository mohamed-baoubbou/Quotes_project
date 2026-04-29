import express from "express";
import {
  getTodayQuotes,
  getQuotesByDate,
  getDailyQuoteById,
  getHistoryQuotes,
} from "../controllers/dailyQuotes/DailyQuoteController";

import {
  toggleLike,
  toggleSave,
} from "../controllers/dailyQuotes/DailyQuoteInteractions";

import {
  addComment,
  deleteComment,
  editComment,
} from "../controllers/dailyQuotes/DailyQuoteComment";
import authMiddleware from "../middleware/authMiddleware";

const router = express.Router();

// QUOTES
router.get("/today", getTodayQuotes);
router.get("/history", getHistoryQuotes);
router.get("/date/:date", getQuotesByDate);
router.get("/:id", getDailyQuoteById);

// INTERACTIONS
router.post("/:id/toggle-like", authMiddleware, toggleLike);
router.post("/:id/toggle-save", authMiddleware, toggleSave);

// COMMENTS
router.post("/:id/comment", authMiddleware, addComment);
router.delete("/:id/comment/:commentId", authMiddleware, deleteComment);
router.patch("/:id/comment/:commentId", authMiddleware, editComment);

export default router;