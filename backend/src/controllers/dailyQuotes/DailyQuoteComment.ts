import { Request, Response } from "express";
import mongoose from "mongoose";
import DailyQuote from "../../../../database/models/DailyQuote.ts";

import User from "../../../../database/models/Users.ts"
import Notification from "../../../../database/models/notification.ts"

// ADD COMMENT
export const addComment = async (req: Request, res: Response) => {
  try {
    const { comment } = req.body;
    const userId = req.user!.id;

    if (!comment) {
      return res.status(400).json({ message: "Comment is required" });
    }

    const quote = await DailyQuote.findById(req.params.id);
    if (!quote) return res.status(404).json({ message: "Quote not found" });

    const newId = new mongoose.Types.ObjectId();

    quote.comments.push({
      _id: newId,
      userId,
      comment,
      createdAt: new Date(),
    } as any);

    await quote.save();

    const updated = await DailyQuote.findById(req.params.id);
    const last = updated!.comments[updated!.comments.length - 1];

    req.app.get("io").to(`quote-${req.params.id}`).emit("comment-added", {
      quoteId: req.params.id,
      comment: last,
    });

    return res.json({ comments: updated!.comments });
  } catch (err: any) {
    return res.status(500).json({ message: err.message });
  }
};

// DELETE COMMENT
export const deleteComment = async (req: Request, res: Response) => {
  try {
    const { id, commentId } = req.params;

    const quote = await DailyQuote.findById(id);
    if (!quote) return res.status(404).json({ message: "Quote not found" });

    const comment = quote.comments.id(commentId);
    if (!comment) return res.status(404).json({ message: "Comment not found" });

    if (comment.userId.toString() !== req.user!.id && req.user!.role !== "admin") {
      return res.status(403).json({ message: "Not allowed" });
    }

    quote.comments.pull(commentId);
    await quote.save();

    return res.json({ comments: quote.comments });
  } catch (err: any) {
    return res.status(500).json({ message: err.message });
  }
};

// EDIT COMMENT
export const editComment = async (req: Request, res: Response) => {
  try {
    const { comment } = req.body;

    const quote = await DailyQuote.findById(req.params.id);
    if (!quote) return res.status(404).json({ message: "Quote not found" });

    const commentDoc = quote.comments.id(req.params.commentId);
    if (!commentDoc) return res.status(404).json({ message: "Comment not found" });

    if (commentDoc.userId.toString() !== req.user!.id) {
      return res.status(403).json({ message: "Not allowed" });
    }

    commentDoc.comment = comment;

    await quote.save();

    return res.json({ comments: quote.comments });
  } catch (err: any) {
    return res.status(500).json({ message: err.message });
  }
};