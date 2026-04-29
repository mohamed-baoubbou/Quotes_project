import express from "express";
import { deleteComment } from "../controllers/comment/commentsController";
import authMiddleware from "../middleware/authMiddleware";
import adminMiddleware from "../middleware/adminMiddleware";

const router = express.Router();

router.delete(
  "/comments/:id",
  authMiddleware,
  adminMiddleware,
  deleteComment
);

export default router;