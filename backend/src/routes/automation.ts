/**
 * automation.ts — n8n Comment Moderation REST API
 *
 * Mounted at: /api  (registered in server.ts)
 * Endpoints:
 *   GET   /api/comments              — all comments, supports ?last24h=true
 *   POST  /api/comments/report       — push report into user.reports array
 *   GET   /api/clients/:id/reports   — all reports for a specific user
 *   PATCH /api/comments/:id/flag     — flag or unflag a comment
 *
 * Auth: all endpoints require  Authorization: Bearer <token>
 */

import express, { Request, Response } from "express";
import mongoose from "mongoose";
import Quote from "../../../database/models/Quote.js";
import User from "../../../database/models/Users.js";
import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

// All automation routes require a valid JWT
router.use(authMiddleware);

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/comments
// Returns all comments across all quotes, flattened into a single array.
// Query:  ?last24h=true  →  only comments posted in the last 24 hours
// ─────────────────────────────────────────────────────────────────────────────
router.get("/comments", async (req: Request, res: Response): Promise<any> => {
    try {
        const pipeline: any[] = [
            { $unwind: "$comments" },

            // Optional 24-hour filter (applied after unwind to match on subdoc field)
            ...(req.query.last24h === "true"
                ? [{ $match: { "comments.createdAt": { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } } }]
                : []),

            // Join author info from users collection
            {
                $lookup: {
                    from: "users",
                    localField: "comments.userId",
                    foreignField: "_id",
                    pipeline: [{ $project: { firstName: 1, lastName: 1, avatar: 1 } }],
                    as: "comments.user",
                },
            },
            { $unwind: { path: "$comments.user", preserveNullAndEmpty: true } },

            // Shape the output
            {
                $project: {
                    _id: 0,
                    commentId:  "$comments._id",
                    quoteId:    "$_id",
                    quoteText:  "$quote",
                    comment:    "$comments.comment",
                    userId:     "$comments.userId",
                    user:       "$comments.user",
                    createdAt:  "$comments.createdAt",
                    flagged:    { $ifNull: ["$comments.flagged", false] },
                    likesCount: { $size: { $ifNull: ["$comments.likes", []] } },
                },
            },
            { $sort: { createdAt: -1 } },
        ];

        const comments = await Quote.aggregate(pipeline);
        return res.json({ count: comments.length, comments });

    } catch (err: any) {
        console.error("[automation] GET /comments error:", err.message);
        return res.status(500).json({ error: "Failed to fetch comments" });
    }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/comments/report
// Body: { comment_id, client_id, reason, severity? }
// Pushes a report entry into the target user's reports.history array.
// ─────────────────────────────────────────────────────────────────────────────
router.post("/comments/report", async (req: Request, res: Response): Promise<any> => {
    const { comment_id, client_id, reason, severity } = req.body;

    if (!comment_id || !client_id || !reason) {
        return res.status(400).json({
            error: "Missing required fields",
            required: ["comment_id", "client_id", "reason"],
        });
    }

    if (!mongoose.Types.ObjectId.isValid(client_id)) {
        return res.status(400).json({ error: "Invalid client_id — must be a valid MongoDB ObjectId" });
    }

    try {
        const client = await User.findById(client_id).select("firstName lastName");
        if (!client) {
            return res.status(404).json({ error: "Client (user) not found" });
        }

        const reportEntry = {
            reporterId: req.user!.id,
            reason,
            // We store comment_id + severity in the existing `details` string field
            details:   `comment_id:${comment_id}${severity ? ` | severity:${severity}` : ""}`,
            timestamp: new Date(),
        };

        await User.findByIdAndUpdate(client_id, {
            $push: { "reports.history": reportEntry },
            $inc:  { "reports.totalReports": 1 },
        });

        return res.status(201).json({
            message: "Report submitted successfully",
            client: { id: client._id, name: `${client.firstName} ${client.lastName}` },
            report: reportEntry,
        });

    } catch (err: any) {
        console.error("[automation] POST /comments/report error:", err.message);
        return res.status(500).json({ error: "Failed to submit report" });
    }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/clients/:id/reports
// Returns totalReports + full history for a specific user (client).
// ─────────────────────────────────────────────────────────────────────────────
router.get("/clients/:id/reports", async (req: Request, res: Response): Promise<any> => {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ error: "Invalid client id" });
    }

    try {
        const user = await User.findById(id)
            .select("firstName lastName reports")
            .populate("reports.history.reporterId", "firstName lastName email");

        if (!user) {
            return res.status(404).json({ error: "Client not found" });
        }

        return res.json({
            client: { id: user._id, name: `${user.firstName} ${user.lastName}` },
            reports: {
                totalReports: user.reports?.totalReports ?? 0,
                history:      user.reports?.history      ?? [],
            },
        });

    } catch (err: any) {
        console.error("[automation] GET /clients/:id/reports error:", err.message);
        return res.status(500).json({ error: "Failed to fetch reports" });
    }
});

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /api/comments/:id/flag
// Body: { flagged: true | false }   — defaults to true when omitted
// Uses MongoDB positional operator ($) to update the embedded comment in-place.
// The `flagged` field is added dynamically — no schema migration needed.
// ─────────────────────────────────────────────────────────────────────────────
router.patch("/comments/:id/flag", async (req: Request, res: Response): Promise<any> => {
    const commentId = req.params.id;
    const flagged   = req.body.flagged !== undefined ? Boolean(req.body.flagged) : true;

    if (!mongoose.Types.ObjectId.isValid(commentId)) {
        return res.status(400).json({ error: "Invalid comment id" });
    }

    try {
        const result = await Quote.findOneAndUpdate(
            { "comments._id": new mongoose.Types.ObjectId(commentId) },
            { $set: { "comments.$.flagged": flagged } },
            { new: true, select: "comments" }
        );

        if (!result) {
            return res.status(404).json({ error: "Comment not found" });
        }

        const updated = result.comments.id(commentId);

        return res.json({
            message:   `Comment ${flagged ? "flagged" : "unflagged"} successfully`,
            commentId,
            flagged,
            comment:   updated,
        });

    } catch (err: any) {
        console.error("[automation] PATCH /comments/:id/flag error:", err.message);
        return res.status(500).json({ error: "Failed to update flag" });
    }
});

export default router;
