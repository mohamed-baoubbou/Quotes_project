import { Request, Response } from "express";
import mongoose from "mongoose";
import Quote from "../../../../database/models/Quote";
import User from "../../../../database/models/Users";
import Notification from "../../../../database/models/notification";
import clearCachesForQuote from "../../services/cach/cleatcashQuotes";
import { quotePopulate } from "../../services/quotePopulate";

// ADD COMMENT
export const addComment = async (req: Request, res: Response) => {
  try {
    const { comment } = req.body;
    const userId = req.user!.id;

    if (!comment) {
      return res.status(400).json({ message: "Comment is required" });
    }

    const quote = await Quote.findById(req.params.id);
    if (!quote) return res.status(404).json({ message: "Quote not found" });

    const newComment = {
      _id: new mongoose.Types.ObjectId(),
      userId,
      comment,
      createdAt: new Date(),
    };

    quote.comments.push(newComment as any);
    await quote.save();

    // moderation webhook (keep same logic)
    const response = await fetch("http://localhost:5678/webhook/webhook/new-comment", {
      method: "POST",
      headers: {
        Authorization: "Bearer N8N_SECRET_123456",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        comment_id: newComment._id,
        user_id: userId,
        comment_text: comment,
      }),
    });

    let moderation: any = {};
    try {
      moderation = await response.json();
    } catch {
      moderation = { status: "good" };
    }

    if (moderation.status === "bad") {
      quote.comments.pull(newComment._id);
      await quote.save();

      return res.status(403).json({
        message: "Comment rejected",
        reason: moderation.message,
      });
    }

    const updated = await Quote.findById(req.params.id).populate(quotePopulate);
    const last = updated!.comments[updated!.comments.length - 1];

    req.app.get("io").to(`quote-${req.params.id}`).emit("comment-added", {
      quoteId: req.params.id,
      comment: last,
    });

    clearCachesForQuote(updated);

    return res.json(updated);
  } catch (err: any) {
    return res.status(500).json({ message: err.message });
  }
};

// DELETE COMMENT
export const deleteComment = async (req: Request, res: Response) => {
  try {
    const quote = await Quote.findById(req.params.id);
    if (!quote) return res.status(404).json({ message: "Quote not found" });

    const comment = quote.comments.id(req.params.commentId);
    if (!comment) return res.status(404).json({ message: "Comment not found" });

    if (comment.userId.toString() !== req.user!.id) {
      return res.status(403).json({ message: "Not allowed" });
    }

    quote.comments.pull(req.params.commentId);
    await quote.save();

    const updated = await Quote.findById(req.params.id).populate(quotePopulate);

    req.app.get("io").to(`quote-${req.params.id}`).emit("comment-deleted", {
      quoteId: req.params.id,
      commentId: req.params.commentId,
    });

    clearCachesForQuote(updated);

    return res.json(updated);
  } catch (err: any) {
    return res.status(500).json({ message: err.message });
  }
};

// EDIT COMMENT
export const editComment = async (req: Request, res: Response) => {
  try {
    const { comment } = req.body;

    const quote = await Quote.findById(req.params.id);
    if (!quote) return res.status(404).json({ message: "Quote not found" });

    const commentDoc = quote.comments.id(req.params.commentId);
    if (!commentDoc) return res.status(404).json({ message: "Comment not found" });

    if (commentDoc.userId.toString() !== req.user!.id) {
      return res.status(403).json({ message: "Not allowed" });
    }

    commentDoc.comment = comment;
    await quote.save();

    const updated = await Quote.findById(req.params.id).populate(quotePopulate);

    req.app.get("io").to(`quote-${req.params.id}`).emit("comment-updated", {
      quoteId: req.params.id,
      comment: updated!.comments.id(req.params.commentId),
    });

    clearCachesForQuote(updated);

    return res.json(updated);
  } catch (err: any) {
    return res.status(500).json({ message: err.message });
  }
};

// TOGGLE COMMENT LIKE
export const toggleCommentLike = async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id;

    const quote = await Quote.findById(req.params.id);
    if (!quote) return res.status(404).json({ message: "Quote not found" });

    const comment = quote.comments.id(req.params.commentId);
    if (!comment) return res.status(404).json({ message: "Comment not found" });

    if (!comment.likes) comment.likes = [];

    const isLiked = comment.likes.some(id => id.toString() === userId);

    if (isLiked) {
      comment.likes = comment.likes.filter(id => id.toString() !== userId) as any;
    } else {
      comment.likes.push(userId as any);
    }

    await quote.save();

    // REAL-TIME NOTIFICATION FOR LIKE
    if (!isLiked && comment.userId.toString() !== userId) {
      try {
        const sender = await User.findById(userId).select("firstName lastName");
        const notification = new Notification({
          receiver: comment.userId,
          sender: userId,
          type: "like",
          message: `${sender?.firstName} ${sender?.lastName} liked your comment`,
          quoteId: req.params.id,
          commentId: req.params.commentId,
        });
        await notification.save();

        const populatedNotif = await Notification.findById(notification._id).populate("sender", "firstName lastName avatar");
        req.app.get("io").to(comment.userId.toString()).emit("new-notification", populatedNotif);
      } catch (notifErr) {
        console.error("Failed to send like notification:", notifErr);
      }
    }

    const updated = await Quote.findById(req.params.id).populate(quotePopulate);

    return res.json(updated);
  } catch (err: any) {
    return res.status(500).json({ message: err.message });
  }
};

// REPLY
export const replyComment = async (req: Request, res: Response) => {
  try {
    const { text } = req.body;

    const quote = await Quote.findById(req.params.id);
    if (!quote) return res.status(404).json({ message: "Quote not found" });

    const comment = quote.comments.id(req.params.commentId);
    if (!comment) return res.status(404).json({ message: "Comment not found" });

    if (!comment.replies) comment.replies = [];

    comment.replies.push({
      userId: req.user!.id,
      text,
    } as any);

    await quote.save();

    // REAL-TIME NOTIFICATION FOR REPLY
    if (comment.userId.toString() !== req.user!.id) {
      try {
        const sender = await User.findById(req.user!.id).select("firstName lastName");
        const notification = new Notification({
          receiver: comment.userId,
          sender: req.user!.id,
          type: "comment",
          message: `${sender?.firstName} ${sender?.lastName} replied to your comment: "${text.substring(0, 25)}..."`,
          quoteId: req.params.id,
          commentId: req.params.commentId,
        });
        await notification.save();

        const populatedNotif = await Notification.findById(notification._id).populate("sender", "firstName lastName avatar");
        req.app.get("io").to(comment.userId.toString()).emit("new-notification", populatedNotif);
      } catch (notifErr) {
        console.error("Failed to send reply notification:", notifErr);
      }
    }

    const updated = await Quote.findById(req.params.id).populate(quotePopulate);

    return res.json(updated);
  } catch (err: any) {
    return res.status(500).json({ message: err.message });
  }
};