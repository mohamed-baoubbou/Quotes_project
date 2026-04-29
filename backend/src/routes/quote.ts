import express from "express";
import {
  getQuote,
  updateQuote,
  toggleQuoteLike,
} from "../controllers/Quotes/quoteController";

import {
  addComment,
  deleteComment,
  editComment,
  toggleCommentLike,
  replyComment,
} from "../controllers/Quotes/quoteCommentController";
import authMiddleware from "../middleware/authMiddleware";

const router = express.Router();

// QUOTE
router.get("/:id", getQuote);
router.patch("/:id", updateQuote);
router.post("/:id/toggle-like", authMiddleware, toggleQuoteLike);

// COMMENTS
router.post("/:id/comment", authMiddleware, addComment);
router.delete("/:id/comment/:commentId", authMiddleware, deleteComment);
router.patch("/:id/comment/:commentId", authMiddleware, editComment);
router.post("/:id/comment/:commentId/toggle-like", authMiddleware, toggleCommentLike);
router.post("/:id/comment/:commentId/reply", authMiddleware, replyComment);

export default router;