import express, { Request, Response } from "express";
import mongoose from "mongoose";
import cors from "cors";
import dotenv from "dotenv";
import Quote from "../../database/models/Quote.js";
import User from "../../database/models/Users.js";
import Notification from "../../database/models/notification.js";
import DailyQuote from "../../database/models/DailyQuote.js";
import authRoutes from "./routes/auth.js";
import authMiddleware from "./middleware/authMiddleware.js";
import adminMiddleware from "./middleware/adminMiddleware.js";
import upload from "./middleware/uploadMiddleware.js";
import path from "path";
import { fileURLToPath } from "url";
import socketHandler from "./socket/socket.js";
import http from "http";
import { Server } from "socket.io";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

const app = express();
const PORT = 5000;

app.use(cors());
app.use(express.json());
app.use("/uploads", express.static(path.join(__dirname, "../uploads")));

// MongoDB Connection
const MONGODB_URI = "mongodb://localhost:27017/Quotes";

mongoose
    .connect(MONGODB_URI)
    .then(() => console.log("Connected to MongoDB (Quotes) ✅"))
    .catch((err) => console.error("MongoDB connection error ❌:", err));


const server = http.createServer(app);

const io = new Server(server, {
    cors: {
        origin: "http://localhost:5173", // React
        methods: ["GET", "POST"],
    },
});

// connection
app.set("io", io);

// socket events
io.on("connection", (socket) => {
    console.log("🟢 user connected:", socket.id);

    // 👤 Join personal notification room so we can send targeted notifications
    socket.on("join-user", (userId: string) => {
        socket.join(userId);
        console.log(`👤 User joined personal room: ${userId}`);
    });

    // join quote room
    socket.on("join-quote", (quoteId: string) => {
        socket.join(`quote-${quoteId}`);
        console.log("joined:", quoteId);
    });

    // leave quote room
    socket.on("leave-quote", (quoteId: string) => {
        socket.leave(`quote-${quoteId}`);
    });

    // 🚀 dispatch notifications from external scripts (like scrap.ts)
    socket.on("dispatch-notification", (notif: any) => {
        io.to(notif.receiver.toString()).emit("new-notification", notif);
    });

    socket.on("disconnect", () => {
        console.log("🔴 user disconnected:", socket.id);
    });
});

// ── MongoDB Indexes (idempotent — safe to run on every restart) ──────────────
mongoose.connection.once("open", async () => {
    try {
        await Quote.collection.createIndex({ actor: 1 });
        await Quote.collection.createIndex({ tags: 1 });
        await Quote.collection.createIndex({ createdAt: -1 });
        await Quote.collection.createIndex({ likedBy: 1 });
        // Compound indexes for the most common sorted queries
        await Quote.collection.createIndex({ actor: 1, createdAt: -1 });
        await Quote.collection.createIndex({ tags: 1, createdAt: -1 });
        console.log("✅ MongoDB indexes ensured");
    } catch (e: any) {
        console.warn("⚠️  Index creation warning:", e.message);
    }
});

// ── Simple in-memory TTL cache ───────────────────────────────────────────────
// Avoids re-running expensive aggregations on every page load.
// Keys expire after `ttlMs` milliseconds.
const _cache = new Map<string, { value: any; expiresAt: number }>();
function getCached(key: string): any {
    const entry = _cache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) { _cache.delete(key); return null; }
    return entry.value;
}
function setCached(key: string, value: any, ttlMs: number = 5 * 60 * 1000): void { // default 5 min
    _cache.set(key, { value, expiresAt: Date.now() + ttlMs });
}
function clearCachePattern(pattern: string): void {
    for (const key of Array.from(_cache.keys())) {
        if (key.includes(pattern)) {
            _cache.delete(key);
        }
    }
}
function clearCachesForQuote(quote: any): void {
    if (quote?.actor) clearCachePattern(`quotes:author:${quote.actor}`);
    clearCachePattern("quotes:best");
    clearCachePattern("quotes:random");
    clearCachePattern("quotes:topic:");
}


const MODEL = process.env.HF_MODEL || "Qwen/Qwen2.5-7B-Instruct";
const URL = "https://router.huggingface.co/v1/chat/completions";


///////////Author

async function generateAuthorBio(authorName: string): Promise<string> {
    const prompt = `
Write a clear and well-structured long paragraph (about 7–10 short stories/facts) about the famous quote author ${authorName}.

Rules:
- Start the FIRST sentence by clearly stating who this person is (for example: writer, philosopher, scientist, actor, poet, political leader, etc.).
- Mention their date of birth (if known).
- Mention their date of death (if known; otherwise say "still alive" or "unknown").
- Give a short description of their main achievements or why they are famous.
- Include 7–10 interesting facts or short life stories, written as a continuous narrative (NOT bullet points).
- Do NOT include any quotes from them.
- Keep the language factual, simple, and easy to read.
- If the author cannot be found or is fictional, clearly respond with: "author not found".

The response should be one flowing paragraph.
`;

    if (!process.env.HF_TOKEN) {
        throw new Error("HF_TOKEN is missing in your .env file");
    }

    const response = await fetch(URL, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${process.env.HF_TOKEN}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            model: MODEL,
            messages: [
                {
                    role: "system",
                    content: "You write concise factual bios. Keep answers short and clear.",
                },
                { role: "user", content: prompt },
            ],
            max_tokens: 120,
            temperature: 0.4,
        }),
    });

    const rawText = await response.text();
    let data: any = null;
    try {
        data = JSON.parse(rawText);
    } catch (err) {
        console.warn("Non-JSON AI response:", rawText);
    }

    if (!response.ok) {
        const apiError =
            typeof data?.error === "string"
                ? data.error
                : rawText && rawText.trim()
                    ? rawText.trim().slice(0, 300)
                    : `Hugging Face request failed (${response.status})`;
        throw new Error(apiError);
    }

    if (data?.error) {
        throw new Error(data.error);
    }

    if (!data) {
        throw new Error("AI service returned an unexpected non-JSON success response");
    }

    return (
        data?.choices?.[0]?.message?.content?.trim() ||
        (Array.isArray(data) && data[0]?.generated_text) ||
        data?.generated_text ||
        "No information available"
    );
}

///////Quote


async function generateQuoteExplanation(quoteText: string, authorName: string): Promise<string> {
    const prompt = `
Explain the following quote in a clear and simple way:

Quote: "${quoteText}"
Author: ${authorName}

Rules:
- Mention historical context if possible (without inventing facts).
- Explain the meaning of the quote in simple words.
- Give a real-life interpretation or example.
- Do NOT include the quote itself in the explanation.
- Keep it one single paragraph.

IMPORTANT:
- You MUST try to find the year when this quote was first published or used.
- If the exact year is known, return it in the format below.
- If the year is NOT known or cannot be estimated with confidence:
  → DO NOT output the "date published" line at all
  → Only return the explanation text

OUTPUT FORMAT (strict):

If year is known:
date published: <year>
<explanation>

If year is unknown:
<explanation only>
`;

    if (!process.env.HF_TOKEN) {
        throw new Error("HF_TOKEN is missing in your .env file");
    }

    const response = await fetch(URL, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${process.env.HF_TOKEN}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            model: MODEL,
            messages: [
                {
                    role: "system",
                    content: "You explain quotes clearly, simply, and factually.",
                },
                { role: "user", content: prompt },
            ],
            max_tokens: 180,
            temperature: 0.1,
        }),
    });

    const rawText = await response.text();
    let data: any = null;

    try {
        data = JSON.parse(rawText);
    } catch (err) {
        console.warn("Non-JSON AI response:", rawText);
    }

    if (!response.ok) {
        const apiError =
            typeof data?.error === "string"
                ? data.error
                : rawText?.trim()
                    ? rawText.trim().slice(0, 300)
                    : `AI request failed (${response.status})`;

        throw new Error(apiError);
    }

    if (data?.error) {
        throw new Error(data.error);
    }

    return (
        data?.choices?.[0]?.message?.content?.trim() ||
        (Array.isArray(data) && data[0]?.generated_text) ||
        data?.generated_text ||
        "No explanation available"
    );
}

app.get("/api/author-bio/:name", async (req: Request, res: Response): Promise<any> => {
    const authorName = decodeURIComponent(req.params.name);

    // Check ila parameter kayn
    if (!authorName || authorName.trim() === "") {
        return res.status(400).json({
            error: "Author name is missing",
            description:
                "Please provide an author name in the URL. Example: /api/author-bio/Albert%20Einstein",
            field: "name",
            status: "missing",
        });
    }
    try {
        const bio = await generateAuthorBio(authorName);

        res.json({
            author: authorName,
            bio: bio,
            aiGenerated: true,
        });
    } catch (err) {
        console.error("SERVER ERROR:", err);
        res.status(500).json({ error: "AI service error" });
    }
});

app.get("/api/quote-explanation", async (req: Request, res: Response): Promise<any> => {
    const quote = req.query.quote as string;
    const author = (req.query.author as string) || "Unknown";

    if (!quote || quote.trim() === "") {
        return res.status(400).json({
            error: "Quote is missing",
            description: "Please provide a quote in query param: ?quote=...",
            field: "quote",
            status: "missing",
        });
    }

    try {
        const explanation = await generateQuoteExplanation(quote, author);

        res.json({
            quote,
            author,
            explanation,
            aiGenerated: true,
        });
    } catch (err) {
        console.error("SERVER ERROR:", err);
        res.status(500).json({ error: "AI service error" });
    }
});

app.post("/api/author/:name_author/ensure-bio", async (req: Request, res: Response): Promise<any> => {
    try {
        const name = decodeURIComponent(req.params.name_author);
        if (!name || name.trim() === "") {
            return res.status(400).json({ error: "Author name is missing" });
        }

        const existingWithBio = await Quote.findOne({
            actor: name,
            bio: { $exists: true, $nin: [null, ""] },
        }).select("bio actor");

        if (existingWithBio?.bio) {
            return res.json({
                author: name,
                bio: existingWithBio.bio,
                updatedCount: 0,
                source: "quotes",
            });
        }

        const bio = await generateAuthorBio(name);
        const updateResult = await Quote.updateMany(
            {
                actor: name,
                $or: [{ bio: { $exists: false } }, { bio: null }, { bio: "" }],
            },
            { $set: { bio } }
        );

        return res.json({
            author: name,
            bio,
            updatedCount: updateResult.modifiedCount || 0,
            source: "generated",
        });
    } catch (err) {
        console.error("ensure-bio error:", err);
        return res.status(500).json({ error: "Failed to ensure author bio" });
    }
});

app.post("/api/author/:name_author/bio", async (req: Request, res: Response): Promise<any> => {
    try {
        const name = decodeURIComponent(req.params.name_author);
        const bio = (req.body?.bio || "").trim();

        if (!name || name.trim() === "") {
            return res.status(400).json({ error: "Author name is missing" });
        }

        if (!bio) {
            return res.status(400).json({ error: "Bio is required" });
        }

        const updateResult = await Quote.updateMany(
            { actor: name },
            { $set: { bio } }
        );

        return res.json({
            author: name,
            updatedCount: updateResult.modifiedCount || 0,
        });
    } catch (err) {
        console.error("save author bio error:", err);
        return res.status(500).json({ error: "Failed to save author bio" });
    }
});



app.get("/api/quotes", async (req: Request, res: Response): Promise<any> => {
    try {
        const quotes = await Quote.find().sort({ createdAt: -1 }).limit(50).populate(quotePopulate);
        res.json(quotes);
    } catch (err: any) {
        res.status(500).json({ message: err.message });
    }
});

app.get("/api/quote/:id", async (req: Request, res: Response): Promise<any> => {
    try {
        const quote = await Quote.findById(req.params.id).populate(quotePopulate);
        res.json(quote);
    } catch (err: any) {
        res.status(500).json({ message: err.message });
    }
});

app.patch("/api/quote/:id", async (req: Request, res: Response): Promise<any> => {
    try {
        const { explanation } = req.body;

        const updated = await Quote.findByIdAndUpdate(
            req.params.id,
            { $set: { explanation } },
            { new: true }
        );
        clearCachesForQuote(updated);

        res.json(updated);
    } catch (err: any) {
        res.status(500).json({ message: err.message });
    }
});

// POST /api/quote/:id/toggle-like — like or unlike a quote
app.post("/api/quote/:id/toggle-like", authMiddleware, async (req: Request, res: Response): Promise<any> => {
    try {
        const userId = req.user!.id;
        const quoteId = req.params.id;

        const quote = await Quote.findById(quoteId);
        if (!quote) {
            return res.status(404).json({ message: "Quote not found" });
        }

        const isLiked = quote.likedBy && quote.likedBy.some((id) => id.toString() === userId);

        if (isLiked) {
            // Unlike
            quote.likedBy = quote.likedBy.filter((id) => id.toString() !== userId) as any;
        } else {
            // Like
            if (!quote.likedBy) quote.likedBy = [];
            quote.likedBy.push(userId as any);
        }

        await quote.save();
        const updatedQuote = await Quote.findById(quoteId).populate(quotePopulate);

        // 🔥 SOCKET EMIT (broadcast to everyone)
        req.app.get("io").emit("quote-liked", {
            quoteId: updatedQuote!._id.toString(),
            likedBy: updatedQuote!.likedBy,
        });

        // clear old scattered cache pattern calls from previous edit
        clearCachesForQuote(updatedQuote);

        res.json({
            message: isLiked ? "Unliked successfully" : "Liked successfully",
            likedBy: updatedQuote!.likedBy,
        });

    } catch (err: any) {
        console.error("toggle-like error:", err.message);
        res.status(500).json({ message: err.message });
    }
});

// Helper for comment user population
const quotePopulate: any[] = [
    { path: "comments.userId", select: "firstName lastName avatar" },
    { path: "comments.replies.userId", select: "firstName lastName avatar" },
    { path: "likedBy", select: "firstName lastName avatar" },
];

// POST /api/quote/:id/comment — add a comment
// ✅ FIX: Use authMiddleware so userId is extracted from the verified JWT token,
//         not from the request body (which the client never sent).
app.post("/api/quote/:id/comment", authMiddleware, async (req: Request, res: Response): Promise<any> => {
    try {
        const { comment } = req.body;
        const userId = req.user!.id; // ✅ from verified token

        if (!comment) {
            return res.status(400).json({ message: "Comment is required" });
        }

        const quote = await Quote.findById(req.params.id);
        if (!quote) {
            return res.status(404).json({ message: "Quote not found" });
        }

        const newComment = {
            _id: new mongoose.Types.ObjectId(),
            userId,
            comment,
            createdAt: new Date(),
        };



        quote.comments.push(newComment as any);

        console.log(comment);
        console.log(userId);
        console.log(newComment._id);

        await quote.save();

        const n8nResponse = await fetch("http://localhost:5678/webhook/webhook/new-comment", {
            method: "POST",
            headers: {
                "Authorization": "Bearer N8N_SECRET_123456",
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                comment_id: newComment._id,
                user_id: userId,
                comment_text: comment,
            }),
        });

        let moderation: any = {};
        const rawResText = await n8nResponse.text();

        try {
            moderation = JSON.parse(rawResText);
        } catch (e) {
            console.error("n8n did not return valid JSON:", rawResText);
            // Default to 'good' if we couldn't parse the response, so app doesn't break
            moderation = { status: "good" };
        }

        console.log("🛡️ Moderation raw response:", moderation);
        console.log("🛡️ Moderation status:", moderation.status);

        // 🛡️ If moderation flagged the comment as bad, remove it and reject
        if (moderation.status === "bad") {
            quote.comments.pull(newComment._id);
            await quote.save();

            return res.status(403).json({
                message: "Comment rejected by moderation",
                reason: moderation.message || moderation.reason || "Your comment was flagged by moderation.",
            });
        }

        const ioInstance = req.app.get("io");
        const roomName = `quote-${quote._id.toString()}`;

        const populatedQuote = await Quote.findById(req.params.id).populate(quotePopulate);
        const lastComment = populatedQuote!.comments[populatedQuote!.comments.length - 1];

        ioInstance.to(roomName).emit("comment-added", {
            quoteId: quote._id.toString(),
            comment: lastComment,
        });
        clearCachesForQuote(populatedQuote);

        res.json(populatedQuote);
    } catch (err: any) {
        res.status(500).json({ message: err.message });
    }
});

// PATCH /api/quote/:id/comment/:commentId — edit a comment
app.patch("/api/quote/:id/comment/:commentId", authMiddleware, async (req: Request, res: Response): Promise<any> => {
    try {
        const { comment } = req.body;
        const quote = await Quote.findById(req.params.id);
        if (!quote) return res.status(404).json({ message: "Quote not found" });

        const commentDoc = quote.comments.id(req.params.commentId);
        if (!commentDoc) return res.status(404).json({ message: "Comment not found" });

        if (commentDoc.userId.toString() !== req.user!.id) {
            return res.status(403).json({ message: "You can only edit your own comments" });
        }

        commentDoc.comment = comment;
        await quote.save();

        const updatedQuote = await Quote.findById(req.params.id).populate(quotePopulate);

        // 🔥 SOCKET EMIT
        req.app.get("io").to(`quote-${req.params.id}`).emit("comment-updated", {
            quoteId: req.params.id,
            comment: updatedQuote!.comments.id(req.params.commentId),
        });
        clearCachesForQuote(updatedQuote);

        res.json(updatedQuote);
    } catch (err: any) {
        res.status(500).json({ message: err.message });
    }
});

// DELETE /api/quote/:id/comment/:commentId — delete a comment
app.delete("/api/quote/:id/comment/:commentId", authMiddleware, async (req: Request, res: Response): Promise<any> => {
    try {
        const quote = await Quote.findById(req.params.id);
        if (!quote) return res.status(404).json({ message: "Quote not found" });

        const commentDoc = quote.comments.id(req.params.commentId);
        if (!commentDoc) return res.status(404).json({ message: "Comment not found" });

        if (commentDoc.userId.toString() !== req.user!.id) {
            return res.status(403).json({ message: "You can only delete your own comments" });
        }

        quote.comments.pull(req.params.commentId);
        await quote.save();

        const updatedQuote = await Quote.findById(req.params.id).populate(quotePopulate);

        // 🔥 SOCKET EMIT
        req.app.get("io").to(`quote-${req.params.id}`).emit("comment-deleted", {
            quoteId: req.params.id,
            commentId: req.params.commentId,
        });
        clearCachesForQuote(updatedQuote);

        res.json(updatedQuote);
    } catch (err: any) {
        res.status(500).json({ message: err.message });
    }
});

/**
 * DELETE /api/comments/:id
 * GLOBAL ADMIN ENDPOINT: allows admins to delete any comment without needing the quoteId.
 */
app.delete("/api/comments/:id", authMiddleware, adminMiddleware, async (req: Request, res: Response): Promise<any> => {
    try {
        const commentId = req.params.id;
        // Find the quote that contains this comment
        const quote = await Quote.findOne({ "comments._id": commentId });

        if (!quote) {
            return res.status(404).json({ message: "Comment not found" });
        }

        // Remove the comment from the array
        quote.comments.pull(commentId);
        await quote.save();

        const updatedQuote = await Quote.findById(quote._id).populate(quotePopulate);




        // 🔥 SOCKET EMIT: Broadcast to the specific quote room
        req.app.get("io").to(`quote-${quote._id.toString()}`).emit("comment-deleted", {
            quoteId: quote._id.toString(),
            commentId: commentId,
        });
        clearCachesForQuote(updatedQuote);

        res.json(updatedQuote);
    } catch (err: any) {
        console.error("Admin global comment delete error:", err.message);
        res.status(500).json({ message: "Server error deleting comment" });
    }
});

// POST /api/quote/:id/comment/:commentId/toggle-like — like/unlike a comment
app.post("/api/quote/:id/comment/:commentId/toggle-like", authMiddleware, async (req: Request, res: Response): Promise<any> => {
    try {
        const userId = req.user!.id;
        const quote = await Quote.findById(req.params.id);
        if (!quote) return res.status(404).json({ message: "Quote not found" });

        const comment = quote.comments.id(req.params.commentId);
        if (!comment) return res.status(404).json({ message: "Comment not found" });

        if (!comment.likes) comment.likes = [];

        const isLiked = comment.likes.some((id) => id.toString() === userId);
        if (isLiked) {
            comment.likes = comment.likes.filter((id) => id.toString() !== userId) as any;
        } else {
            comment.likes.push(userId as any);
        }

        await quote.save();
        const updatedQuote = await Quote.findById(req.params.id).populate(quotePopulate);

        // 🔥 NOTIFICATION EMIT FOR COMMENT LIKE
        if (!isLiked && comment.userId.toString() !== userId) {
            const senderUser = await User.findById(userId).select("firstName lastName");
            if (senderUser) {
                const newNotif = await Notification.create({
                    receiver: comment.userId,
                    sender: userId,
                    type: "like",
                    message: `${senderUser.firstName} ${senderUser.lastName} liked your comment.`,
                    quoteId: req.params.id,
                    commentId: req.params.commentId,
                });
                const populatedNotif = await Notification.findById(newNotif._id).populate("sender", "firstName lastName avatar").lean();
                req.app.get("io").to(comment.userId.toString()).emit("new-notification", populatedNotif);
            }
        }

        // 🔥 SOCKET EMIT
        req.app.get("io").to(`quote-${req.params.id}`).emit("comment-updated", {
            quoteId: req.params.id,
            comment: updatedQuote!.comments.id(req.params.commentId),
        });
        clearCachesForQuote(updatedQuote);

        res.json(updatedQuote);
    } catch (err: any) {
        res.status(500).json({ message: err.message });
    }
});

// POST /api/quote/:id/comment/:commentId/reply — add a reply to a comment
app.post("/api/quote/:id/comment/:commentId/reply", authMiddleware, async (req: Request, res: Response): Promise<any> => {
    try {
        const { text } = req.body;
        if (!text) return res.status(400).json({ message: "Reply text is required" });

        const quote = await Quote.findById(req.params.id);
        if (!quote) return res.status(404).json({ message: "Quote not found" });

        const comment = quote.comments.id(req.params.commentId);
        if (!comment) return res.status(404).json({ message: "Comment not found" });

        if (!comment.replies) comment.replies = [];

        comment.replies.push({
            userId: req.user!.id as any,
            text: text,
        } as any);

        await quote.save();
        const updatedQuote = await Quote.findById(req.params.id).populate(quotePopulate);

        // 🔥 NOTIFICATION EMIT FOR COMMENT REPLY
        const replierId = req.user!.id;
        if (comment.userId.toString() !== replierId) {
            const senderUser = await User.findById(replierId).select("firstName lastName");
            if (senderUser) {
                const preview = text.length > 10 ? text.substring(0, 10) + "..." : text;
                const newNotif = await Notification.create({
                    receiver: comment.userId,
                    sender: replierId,
                    type: "comment",
                    message: `${senderUser.firstName} ${senderUser.lastName} replied to your comment: '${preview}'`,
                    quoteId: req.params.id,
                    commentId: req.params.commentId,
                });
                const populatedNotif = await Notification.findById(newNotif._id).populate("sender", "firstName lastName avatar").lean();
                req.app.get("io").to(comment.userId.toString()).emit("new-notification", populatedNotif);
            }
        }

        // 🔥 SOCKET EMIT
        req.app.get("io").to(`quote-${req.params.id}`).emit("comment-updated", {
            quoteId: req.params.id,
            comment: updatedQuote!.comments.id(req.params.commentId),
        });
        clearCachesForQuote(updatedQuote);

        res.json(updatedQuote);
    } catch (err: any) {
        res.status(500).json({ message: err.message });
    }
});

app.get("/api/quotes/random", async (req: Request, res: Response): Promise<any> => {
    try {
        const quotes = await Quote.aggregate([
            { $match: { "sources.type": "random" } },
            { $sample: { size: 4 } },
        ]);
        const populatedQuotes = await Quote.populate(quotes, quotePopulate);
        res.json(populatedQuotes);
    } catch (err: any) {
        res.status(500).json({ message: err.message });
    }
});

app.get("/api/quotes/sources/random", async (req: Request, res: Response): Promise<any> => {
    try {
        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 30;
        const skip = (page - 1) * limit;

        const cacheKey = `quotes:random:${page}:${limit}`;
        const cached = getCached(cacheKey);
        if (cached) return res.json(cached);

        const totalQuotes = await Quote.countDocuments({ "sources.type": "random" });
        const quotes = await Quote.find({ "sources.type": "random" })
            .sort({ createdAt: 1 })
            .skip(skip)
            .limit(limit)
            .populate(quotePopulate);

        const responseObj = {
            quotes,
            totalQuotes,
            totalPages: Math.ceil(totalQuotes / limit) || 1,
            currentPage: page,
        };

        setCached(cacheKey, responseObj, 5 * 60 * 1000); // 5 minutes cache
        res.json(responseObj);
    } catch (err: any) {
        res.status(500).json({ message: err.message });
    }
});

app.get("/api/quotes/best", async (req: Request, res: Response): Promise<any> => {
    try {
        const cached = getCached("quotes:best");
        if (cached) return res.json(cached);

        const quotes = await Quote.aggregate([
            { $addFields: { likesCount: { $size: { $ifNull: ["$likedBy", []] } } } },
            { $sort: { likesCount: -1 } },
            { $limit: 4 },
        ]);
        const populatedQuotes = await Quote.populate(quotes, quotePopulate);
        setCached("quotes:best", populatedQuotes);
        res.json(populatedQuotes);
    } catch (err: any) {
        res.status(500).json({ message: err.message });
    }
});

app.get("/api/quotes/author", async (req: Request, res: Response): Promise<any> => {
    try {
        const name = (req.query.name as string) || "Oscar Wilde";

        // 1️⃣ نفس الاسم بالضبط (NO regex → باش ما يطلعش العدد غلط)
        const matchStage = { actor: name };

        // 2️⃣ total quotes (correct count)
        const totalQuotes = await Quote.countDocuments(matchStage);

        // 3️⃣ random 3 quotes
        const quotes = await Quote.aggregate([
            { $match: matchStage },
            { $sample: { size: 3 } },
        ]);

        // 4️⃣ response
        res.json({
            author: name,
            totalQuotes,
            quotes,
        });

    } catch (err: any) {
        res.status(500).json({
            message: err.message,
        });
    }
});

app.get("/api/quotes/authors", async (req: Request, res: Response): Promise<any> => {
    try {
        const actors = await Quote.distinct("actor");

        res.json(actors);

    } catch (err: any) {
        res.status(500).json({ message: err.message });
    }
});

app.get("/api/quotes/topics", async (req: Request, res: Response): Promise<any> => {
    try {
        const tags = await Quote.distinct("tags");

        res.json(tags);

    } catch (err: any) {
        res.status(500).json({ message: err.message });
    }
});

app.get("/api/quotes/best_authors", async (req: Request, res: Response): Promise<any> => {
    try {
        const cached = getCached("quotes:best_authors");
        if (cached) return res.json(cached);

        const autors = await Quote.aggregate([
            { $group: { _id: "$actor", totalQuotes: { $sum: 1 }, quoteAvatar: { $first: "$quoteAvatar" } } },
            { $match: { quoteAvatar: { $ne: null } } },
            { $sort: { totalQuotes: -1 } },
            { $limit: 10 },
            { $project: { _id: 0, actor: "$_id", totalQuotes: 1, quoteAvatar: 1 } },
        ]);
        setCached("quotes:best_authors", autors);
        res.json(autors);
    } catch (err: any) {
        res.status(500).json({ message: err.message });
    }
});

app.get("/api/quotes/categories", async (req: Request, res: Response): Promise<any> => {
    try {
        const categories = ["love", "life", "inspirational", "humor"];
        const results = await Promise.all(categories.map(async (cat) => {
            const q = await Quote.aggregate([
                { $match: { tags: new RegExp(cat, "i") } },
                { $sample: { size: 1 } },
            ]);
            return { category: cat, quote: q[0] || null };
        }));
        res.json(results);
    } catch (err: any) {
        res.status(500).json({ message: err.message });
    }
});

app.get("/api/quotes/topic/:name_topic", async (req: Request, res: Response): Promise<any> => {
    try {
        const name = req.params.name_topic;
        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 10;
        const skip = (page - 1) * limit;

        const cacheKey = `quotes:topic:${name}:${page}:${limit}`;
        const cached = getCached(cacheKey);
        if (cached) return res.json(cached);

        const totalQuotes = await Quote.countDocuments({ tags: name });
        const quotes = await Quote.find({ tags: name })
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .populate(quotePopulate);

        const responseObj = {
            quotes,
            totalQuotes,
            totalPages: Math.ceil(totalQuotes / limit) || 1,
            currentPage: page,
        };

        setCached(cacheKey, responseObj, 5 * 60 * 1000);
        res.json(responseObj);
    } catch (err: any) {
        res.status(500).json({ message: err.message });
    }
});

app.get("/api/author/:name_author", async (req: Request, res: Response): Promise<any> => {
    try {
        const name = req.params.name_author;
        const cacheKey = `quotes:author:${name}`;
        const cached = getCached(cacheKey);
        if (cached) return res.json(cached);

        const result = await Quote.aggregate([
            // 1️⃣ Quotes ديال author
            { $match: { actor: name } },

            // 2️⃣ نضيف tagsCount لكل quote (length ديال tags ديالها)
            {
                $addFields: {
                    tagsCount: { $size: { $ifNull: ["$tags", []] } },
                },
            },

            // 3️⃣ ترتيب حديث
            { $sort: { createdAt: -1 } },

            // 4️⃣ نجمع data ديال author + sample tags
            {
                $group: {
                    _id: null,
                    quotes: { $push: "$$ROOT" },
                    totalQuotes: { $sum: 1 },
                    totalLikes: { $sum: { $size: { $ifNull: ["$likedBy", []] } } },
                    allTags: { $push: { $ifNull: ["$tags", []] } },
                    sampleTags: { $first: { $slice: [{ $ifNull: ["$tags", []] }, 5] } },
                },
            },

            // 5️⃣ نعمل flatten و unique tags
            {
                $addFields: {
                    uniqueTags: {
                        $cond: [
                            { $gt: [{ $size: { $ifNull: ["$allTags", []] } }, 0] },
                            {
                                $reduce: {
                                    input: "$allTags",
                                    initialValue: [],
                                    in: { $setUnion: ["$$value", "$$this"] },
                                },
                            },
                            [],
                        ],
                    },
                    tagsCountUnique: {
                        $cond: [
                            { $gt: [{ $size: { $ifNull: ["$allTags", []] } }, 0] },
                            {
                                $size: {
                                    $reduce: {
                                        input: "$allTags",
                                        initialValue: [],
                                        in: { $setUnion: ["$$value", "$$this"] },
                                    },
                                },
                            },
                            0,
                        ],
                    },
                },
            },

            // 6️⃣ lookup related authors
            {
                $lookup: {
                    from: "quotes",
                    let: { tags: "$sampleTags", currentAuthor: name },
                    pipeline: [
                        {
                            $match: {
                                $expr: {
                                    $and: [
                                        { $ne: ["$actor", "$$currentAuthor"] },
                                        { $gt: [{ $size: { $setIntersection: [{ $ifNull: ["$tags", []] }, { $ifNull: ["$$tags", []] }] } }, 0] },
                                    ],
                                },
                            },
                        },
                        { $sort: { createdAt: -1 } },
                        {
                            $group: {
                                _id: "$actor",
                                quote: { $first: "$quote" },
                                quoteAvatar: { $first: "$quoteAvatar" },
                            },
                        },
                        { $limit: 5 },
                    ],
                    as: "relatedAuthors",
                },
            },

            // 7️⃣ best quote by likes
            {
                $facet: {
                    mainData: [
                        { $project: { quotes: 1, totalQuotes: 1, totalLikes: 1, sampleTags: 1, relatedAuthors: 1, uniqueTags: 1, tagsCountUnique: 1 } },
                    ],
                    topQuoteByLikes: [
                        { $unwind: "$quotes" },
                        { $sort: { "quotes.likes": -1 } },
                        { $limit: 1 },
                        { $replaceRoot: { newRoot: "$quotes" } },
                    ],
                },
            },

            // 8️⃣ clean output
            {
                $project: {
                    quotes: { $arrayElemAt: ["$mainData.quotes", 0] },
                    totalQuotes: { $arrayElemAt: ["$mainData.totalQuotes", 0] },
                    totalLikes: { $arrayElemAt: ["$mainData.totalLikes", 0] },
                    tags: { $arrayElemAt: ["$mainData.sampleTags", 0] },
                    relatedAuthors: { $arrayElemAt: ["$mainData.relatedAuthors", 0] },
                    topQuoteByLikes: 1,
                    uniqueTags: { $arrayElemAt: ["$mainData.uniqueTags", 0] },
                    tagsCountUnique: { $arrayElemAt: ["$mainData.tagsCountUnique", 0] },
                },
            },
        ]);

        const finalResult: any = result[0] || {
            quotes: [],
            totalQuotes: 0,
            totalLikes: 0,
            topQuoteByLikes: [],
            relatedAuthors: [],
            uniqueTags: [],
            tagsCountUnique: 0,
        };

        // Populate comments for the author's quotes
        if (finalResult.quotes && finalResult.quotes.length > 0) {
            finalResult.quotes = await Quote.populate(finalResult.quotes, quotePopulate);
        }

        setCached(cacheKey, finalResult, 10 * 60 * 1000);
        res.json(finalResult);
    } catch (err: any) {
        res.status(500).json({ message: err.message });
    }
});

// ── User Social Routes ──────────────────────────────────────

// GET /api/users — all users except the logged-in one, with isFollowing flag
app.get("/api/users", authMiddleware, async (req: Request, res: Response): Promise<any> => {
    try {
        const currentUserId = req.user!.id;
        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 25;
        const skip = (page - 1) * limit;

        const currentUser = await User.findById(currentUserId).select("following");
        const myFollowingIds = currentUser?.following || [];

        // Aggregation pipeline to prioritize meaningful connections
        const pipeline: any[] = [
            { $match: { _id: { $ne: new mongoose.Types.ObjectId(currentUserId) } } },
            {
                $addFields: {
                    isFollowing: { $in: ["$_id", myFollowingIds] },
                    isFollowedBy: { $in: [new mongoose.Types.ObjectId(currentUserId), { $ifNull: ["$following", []] }] },
                },
            },
            {
                $addFields: {
                    isMutual: { $and: ["$isFollowing", "$isFollowedBy"] },
                    relScore: {
                        $cond: [
                            { $and: ["$isFollowing", "$isFollowedBy"] }, 3,
                            { $cond: ["$isFollowing", 2, { $cond: ["$isFollowedBy", 1, 0] }] },
                        ],
                    },
                },
            },
            { $sort: { relScore: -1, createdAt: -1 } },
        ];

        // For total users Count
        const countPipeline = [...pipeline, { $count: "total" }];
        const countResult = await User.aggregate(countPipeline);
        const totalUsers = countResult.length > 0 ? countResult[0].total : 0;

        // Apply pagination
        pipeline.push({ $skip: skip });
        pipeline.push({ $limit: limit });
        pipeline.push({ $project: { password: 0 } });

        const users = await User.aggregate(pipeline);

        // Map mutual connections
        // Find users I already follow who are following ANY of the users in this page
        const userIds = users.map((u: any) => u._id);

        const myConnections = myFollowingIds.length > 0
            ? await User.find({
                _id: { $in: myFollowingIds },
                following: { $in: userIds },
            })
                .select("firstName lastName avatar following")
                .lean()
            : [];

        const result = users.map((u: any) => {
            const followedByMutuals = myConnections
                .filter((friend: any) =>
                    friend.following &&
                    friend.following.some((targetId: any) => targetId.equals(u._id))
                )
                .map((friend: any) => ({
                    _id: friend._id,   // ✅ added
                    firstName: friend.firstName,
                    lastName: friend.lastName,
                    avatar: friend.avatar || "/profile.png",
                }));

            return {
                ...u,
                mutualConnections: followedByMutuals,
            };
        });

        res.json({
            users: result,
            totalUsers,
            totalPages: Math.ceil(totalUsers / limit) || 1,
            currentPage: page,
        });
    } catch (err: any) {
        console.error("GET /api/users error:", err.message);
        res.status(500).json({ message: err.message });
    }
});

// POST /api/users/:id/follow — follow another user
app.post("/api/users/:id/follow", authMiddleware, async (req: Request, res: Response): Promise<any> => {
    try {
        const currentUserId = req.user!.id;
        const targetId = req.params.id;

        if (currentUserId === targetId) {
            return res.status(400).json({ message: "You cannot follow yourself." });
        }

        const senderUser = await User.findById(currentUserId).select("firstName lastName following");
        const isAlreadyFollowing = senderUser!.following && senderUser!.following.some((id) => id.toString() === targetId);

        const updates = [
            User.findByIdAndUpdate(currentUserId, { $addToSet: { following: targetId } }),
            User.findByIdAndUpdate(targetId, { $addToSet: { followers: currentUserId } }),
        ];

        if (!isAlreadyFollowing) {
            const newNotif = await Notification.create({
                receiver: targetId,
                sender: currentUserId,
                type: "follow",
                message: `${senderUser!.firstName} ${senderUser!.lastName} started following you`,
            });
            const populatedNotif = await Notification.findById(newNotif._id).populate("sender", "firstName lastName avatar").lean();

            console.log(`[Socket] Emitting new-notification to room ${targetId.toString()}`);
            req.app.get("io").to(targetId.toString()).emit("new-notification", populatedNotif);
        }

        await Promise.all(updates);

        res.json({ message: "Followed successfully." });
    } catch (err: any) {
        console.error("POST /api/users/:id/follow error:", err.message);
        res.status(500).json({ message: err.message });
    }
});

// POST /api/users/:id/unfollow — unfollow a user
app.post("/api/users/:id/unfollow", authMiddleware, async (req: Request, res: Response): Promise<any> => {
    try {
        const currentUserId = req.user!.id;
        const targetId = req.params.id;

        await Promise.all([
            User.findByIdAndUpdate(currentUserId, { $pull: { following: targetId } }),
            User.findByIdAndUpdate(targetId, { $pull: { followers: currentUserId } }),
        ]);

        res.json({ message: "Unfollowed successfully." });
    } catch (err: any) {
        console.error("POST /api/users/:id/unfollow error:", err.message);
        res.status(500).json({ message: err.message });
    }
});

// GET /api/users/:id/followers
app.get("/api/users/:id/followers", authMiddleware, async (req: Request, res: Response): Promise<any> => {
    try {
        const targetId = req.params.id;
        const currentUserId = req.user ? req.user.id : null;

        const followers = await User.find({ following: targetId })
            .select("firstName lastName avatar")
            .lean();

        let myFollowing: string[] = [];
        if (currentUserId) {
            const currentUser = await User.findById(currentUserId).select("following").lean();
            myFollowing = ((currentUser?.following as any[]) || []).map(String);
        }

        const formattedFollowers = followers.map((f: any) => ({
            ...f,
            isFollowing: myFollowing.includes(String(f._id)),
        }));

        res.json(formattedFollowers);
    } catch (err: any) {
        console.error("GET /api/users/:id/followers error:", err.message);
        res.status(500).json({ message: err.message });
    }
});

// GET /api/users/:id/following
app.get("/api/users/:id/following", authMiddleware, async (req: Request, res: Response): Promise<any> => {
    try {
        const targetId = req.params.id;
        const currentUserId = req.user ? req.user.id : null;

        const targetUser = await User.findById(targetId).select("following").lean();
        if (!targetUser) {
            return res.status(404).json({ message: "User not found" });
        }

        const followingList = await User.find({ _id: { $in: (targetUser as any).following || [] } })
            .select("firstName lastName avatar")
            .lean();

        let myFollowing: string[] = [];
        if (currentUserId) {
            const currentUser = await User.findById(currentUserId).select("following").lean();
            myFollowing = ((currentUser?.following as any[]) || []).map(String);
        }

        const formattedFollowing = followingList.map((f: any) => ({
            ...f,
            isFollowing: myFollowing.includes(String(f._id)),
        }));

        res.json(formattedFollowing);
    } catch (err: any) {
        console.error("GET /api/users/:id/following error:", err.message);
        res.status(500).json({ message: err.message });
    }
});

// PUT /api/users/profile — update user profile data
app.put("/api/users/profile", authMiddleware, upload.single("avatar"), async (req: Request, res: Response): Promise<any> => {
    try {
        const userId = req.user!.id;
        const {
            firstName, lastName, bio, country, avatar, gender,
            zipCode, city, stateProvince, locationPrivacy,
            dobYear, dobMonth, dobDay,
        } = req.body;

        let avatarUrl = avatar;
        if (req.file) {
            avatarUrl = `http://localhost:5000/uploads/${req.file.filename}`;
        }

        const updateData: Record<string, any> = {};
        if (firstName !== undefined) updateData.firstName = firstName;
        if (lastName !== undefined) updateData.lastName = lastName;
        if (bio !== undefined) updateData.bio = bio;
        if (country !== undefined) updateData.country = country;
        if (avatarUrl !== undefined) updateData.avatar = avatarUrl;
        if (gender !== undefined) updateData.gender = gender;
        if (zipCode !== undefined) updateData.zipCode = zipCode;
        if (city !== undefined) updateData.city = city;
        if (stateProvince !== undefined) updateData.stateProvince = stateProvince;
        if (locationPrivacy !== undefined) updateData.locationPrivacy = locationPrivacy;
        if (dobYear !== undefined) updateData.dobYear = dobYear;
        if (dobMonth !== undefined) updateData.dobMonth = dobMonth;
        if (dobDay !== undefined) updateData.dobDay = dobDay;

        const updatedUser = await User.findByIdAndUpdate(userId, updateData, { new: true }).select("-password -__v");

        if (!updatedUser) {
            return res.status(404).json({ message: "User not found" });
        }

        return res.json({ message: "Profile updated successfully.", user: updatedUser });
    } catch (err: any) {
        console.error("PUT /api/users/profile error:", err.message);
        return res.status(500).json({ message: err.message });
    }
});

// GET /api/users/:id/profile — get user profile page data

app.get("/api/users/:id/profile", authMiddleware, async (req: Request, res: Response): Promise<any> => {
    try {
        const targetId = req.params.id;
        const currentUserId = req.user ? req.user.id : null;

        // =========================
        // GET TARGET USER
        // =========================
        const user = await User.findById(targetId)
            .select("-password -__v")
            .lean();

        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        // =========================
        // FOLLOWERS + FOLLOWING COUNT
        // =========================
        const followersCount = await User.countDocuments({
            following: targetId,
        });

        const followingCount = ((user as any).following || []).length;

        // =========================
        // IS FOLLOWING
        // =========================
        let isFollowing = false;

        if (currentUserId) {
            const currentUser = await User.findById(currentUserId)
                .select("following")
                .lean();

            const myFollowing = ((currentUser?.following as any[]) || []).map(String);

            isFollowing = myFollowing.includes(targetId);
        }
        let mutualFriends: any[] = [];

        if (currentUserId) {
            const currentUser = await User.findById(currentUserId)
                .select("following")
                .lean();

            const myFollowing = ((currentUser?.following as any[]) || []).map(String);

            mutualFriends = await User.find({
                _id: { $in: myFollowing },
                following: targetId,
            })
                .select("firstName lastName avatar")
                .lean();
        }

        // =========================
        // COMMENTS POPULATE
        // =========================
        const commentPopulate = {
            path: "comments.userId",
            select: "-password -__v",
        };

        const likedQuotes = await Quote.find({ likedBy: targetId })
            .sort({ createdAt: -1 })
            .select("quote actor quoteAvatar likes likedBy comments createdAt tags")
            .populate(quotePopulate)
            .lean();

        const commentedQuotes = await Quote.find({
            "comments.userId": targetId,
        })
            .sort({ createdAt: -1 })
            .select("quote actor quoteAvatar likes likedBy comments createdAt tags")
            .populate(quotePopulate)
            .lean();

        // =========================
        // RESPONSE
        // =========================
        return res.json({
            user: {
                ...user,
                followersCount,
                followingCount,
                isFollowing,
            },
            likedQuotes,
            commentedQuotes,
            mutualFriends,
        });

    } catch (err: any) {
        console.error("GET /api/users/:id/profile error:", err.message);
        return res.status(500).json({ message: err.message });
    }
});

// POST /api/users/:id/report — Report a user
app.post("/api/users/:id/report", authMiddleware, async (req: Request, res: Response): Promise<any> => {
    try {
        const targetId = req.params.id;
        const reporterId = req.user!.id;
        const { reason, details } = req.body;

        if (!reason) {
            return res.status(400).json({ message: "Reason is required" });
        }

        if (targetId === reporterId) {
            return res.status(400).json({ message: "You cannot report yourself" });
        }

        const targetUser = await User.findById(targetId);
        if (!targetUser) {
            return res.status(404).json({ message: "User not found" });
        }

        // Initialize reports object if it doesn't exist
        if (!targetUser.reports) {
            targetUser.reports = { totalReports: 0, history: [] };
        }

        // Check for duplicate reports
        const alreadyReported = targetUser.reports.history.some(
            (r) => r.reporterId && r.reporterId.toString() === reporterId
        );

        if (alreadyReported) {
            return res.status(400).json({ message: "You have already reported this user" });
        }

        await User.findByIdAndUpdate(targetId, {
            $inc: { "reports.totalReports": 1 },
            $push: {
                "reports.history": {
                    reporterId,
                    reason,
                    details: details || "",
                    timestamp: new Date(),
                },
            },
        });

        res.json({ message: "Report submitted successfully" });
    } catch (err: any) {
        console.error("Report error:", err.message);
        res.status(500).json({ message: "Server error during reporting" });
    }
});

app.get("/api/notification/:id", authMiddleware, async (req: Request, res: Response): Promise<any> => {
    try {
        const userId = req.user!.id;

        const notifications = await Notification
            .find({ receiver: userId })
            .populate("sender", "firstName lastName avatar")
            .sort({ createdAt: -1 });

        const unreadCount = await Notification.countDocuments({
            receiver: userId,
            isRead: false,
        });

        return res.json({
            notifications,
            unreadCount,
        });

    } catch (err: any) {
        console.error("GET /api/notification error:", err.message);
        return res.status(500).json({ message: err.message });
    }
});

app.put("/api/notification/read/:id", authMiddleware, async (req: Request, res: Response): Promise<any> => {
    try {
        const notifId = req.params.id;

        const notificationDoc = await Notification.findByIdAndUpdate(
            notifId,
            { isRead: true },
            { new: true }
        );

        if (!notificationDoc) {
            return res.status(404).json({ message: "Notification not found" });
        }

        return res.json({ notification: notificationDoc });

    } catch (err: any) {
        console.error(err.message);
        return res.status(500).json({ message: err.message });
    }
});

// ═══════════════════════════════════════════════════════════
// ── ADMIN ROUTES (authMiddleware + adminMiddleware required) ──
// ═══════════════════════════════════════════════════════════

// GET /api/admin/quotes — all quotes, paginated + searchable
app.get("/api/admin/quotes", authMiddleware, adminMiddleware, async (req: Request, res: Response): Promise<any> => {
    try {
        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 30;
        const skip = (page - 1) * limit;
        const search = (req.query.search as string)?.trim() || "";

        const filter = search
            ? { $or: [{ quote: { $regex: search, $options: "i" } }, { actor: { $regex: search, $options: "i" } }] }
            : {};

        const [total, quotes] = await Promise.all([
            Quote.countDocuments(filter),
            Quote.find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .populate(quotePopulate)
                .lean(),
        ]);

        res.json({
            quotes,
            totalQuotes: total,
            totalPages: Math.ceil(total / limit) || 1,
            currentPage: page,
        });
    } catch (err: any) {
        console.error("GET /api/admin/quotes error:", err.message);
        res.status(500).json({ message: err.message });
    }
});

// DELETE /api/admin/quotes/:id — hard-delete a quote
app.delete("/api/admin/quotes/:id", authMiddleware, adminMiddleware, async (req: Request, res: Response): Promise<any> => {
    try {
        const quote = await Quote.findByIdAndDelete(req.params.id);
        if (!quote) return res.status(404).json({ message: "Quote not found" });
        res.json({ message: "Quote deleted successfully", id: req.params.id });
    } catch (err: any) {
        console.error("DELETE /api/admin/quotes/:id error:", err.message);
        res.status(500).json({ message: err.message });
    }
});

// GET /api/admin/users — all users, paginated + searchable
app.get("/api/admin/users", authMiddleware, adminMiddleware, async (req: Request, res: Response): Promise<any> => {
    try {
        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 25;
        const skip = (page - 1) * limit;
        const search = (req.query.search as string)?.trim() || "";

        const filter = search
            ? {
                $or: [
                    { firstName: { $regex: search, $options: "i" } },
                    { lastName: { $regex: search, $options: "i" } },
                    { email: { $regex: search, $options: "i" } },
                ],
            }
            : {};

        const [total, users] = await Promise.all([
            User.countDocuments(filter),
            User.find(filter)
                .sort({ "reports.totalReports": -1, createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .select("-password -__v")
                .lean(),
        ]);

        res.json({
            users,
            totalUsers: total,
            totalPages: Math.ceil(total / limit) || 1,
            currentPage: page,
        });
    } catch (err: any) {
        console.error("GET /api/admin/users error:", err.message);
        res.status(500).json({ message: err.message });
    }
});

// POST /api/admin/users/:id/ban — ban a user
app.post("/api/admin/users/:id/ban", authMiddleware, adminMiddleware, async (req: Request, res: Response): Promise<any> => {
    try {
        const { reason, until } = req.body; // until = ISO date string or null (permanent)
        const targetId = req.params.id;

        if (targetId === req.user!.id) {
            return res.status(400).json({ message: "You cannot ban yourself." });
        }

        const target = await User.findById(targetId);
        if (!target) return res.status(404).json({ message: "User not found" });

        if (target.role === "admin") {
            return res.status(400).json({ message: "You cannot ban another admin." });
        }

        target.ban = {
            isBanned: true,
            reason: reason?.trim() || "No reason provided",
            until: until ? new Date(until) : null,
            bannedAt: new Date(),
        };
        await target.save();

        // 🔴 Real-time kick — emit to the banned user's socket room
        req.app.get("io").to(targetId.toString()).emit("user-banned", {
            ban: {
                isBanned: true,
                reason: target.ban.reason,
                until: target.ban.until ?? null,
            },
        });

        res.json({ message: "User banned successfully", ban: target.ban });
    } catch (err: any) {
        console.error("POST /api/admin/users/:id/ban error:", err.message);
        res.status(500).json({ message: err.message });
    }
});

// POST /api/admin/users/:id/unban — lift a ban
app.post("/api/admin/users/:id/unban", authMiddleware, adminMiddleware, async (req: Request, res: Response): Promise<any> => {
    try {
        const target = await User.findById(req.params.id);
        if (!target) return res.status(404).json({ message: "User not found" });

        target.ban = { isBanned: false, reason: null, until: null, bannedAt: null };
        await target.save();

        res.json({ message: "User unbanned successfully" });
    } catch (err: any) {
        console.error("POST /api/admin/users/:id/unban error:", err.message);
        res.status(500).json({ message: err.message });
    }
});

// ═══════════════════════════════════════════════════════════
// ── DAILY QUOTES ROUTES ─────────────────────────────────────
// ═══════════════════════════════════════════════════════════

/** Returns today's date as YYYY-MM-DD (UTC) */
function getTodayDate(): string {
    return new Date().toISOString().split("T")[0];
}

const dailyQuotePopulate: any[] = [
    { path: "comments.userId", select: "firstName lastName avatar" },
    { path: "comments.replies.userId", select: "firstName lastName avatar" },
    { path: "likedBy", select: "firstName lastName avatar" },
    { path: "savedBy", select: "firstName lastName avatar" },
];

// ── Public ────────────────────────────────────────────────────

// GET /api/daily-quotes/today
app.get("/api/daily-quotes/today", async (req: Request, res: Response): Promise<any> => {
    try {
        const today = getTodayDate();
        const quotes = await DailyQuote.find({ date: today, isActive: true })
            .sort({ position: 1 })
            .populate(dailyQuotePopulate);
        res.json({ date: today, quotes });
    } catch (err: any) {
        res.status(500).json({ message: err.message });
    }
});

// GET /api/daily-quotes/date/:date  (YYYY-MM-DD)
app.get("/api/daily-quotes/date/:date", async (req: Request, res: Response): Promise<any> => {
    try {
        const { date } = req.params;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
            return res.status(400).json({ message: "Invalid date format. Use YYYY-MM-DD" });
        }
        const quotes = await DailyQuote.find({ date, isActive: true })
            .sort({ position: 1 })
            .populate(dailyQuotePopulate);
        res.json({ date, quotes });
    } catch (err: any) {
        res.status(500).json({ message: err.message });
    }
});

// GET /api/daily-quotes/history?page=1&limit=10
app.get("/api/daily-quotes/history", async (req: Request, res: Response): Promise<any> => {
    try {
        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 10;
        const skip = (page - 1) * limit;

        const all = await DailyQuote.distinct("date");
        all.sort((a: string, b: string) => b.localeCompare(a)); // newest first

        const sliced = all.slice(skip, skip + limit);

        // Get count per date
        const counts = await DailyQuote.aggregate([
            { $match: { date: { $in: sliced } } },
            { $group: { _id: "$date", count: { $sum: 1 } } },
        ]);
        const countMap: Record<string, number> = Object.fromEntries(counts.map((c: any) => [c._id, c.count]));

        res.json({
            dates: sliced.map((d: string) => ({ date: d, count: countMap[d] || 0 })),
            totalDays: all.length,
            totalPages: Math.ceil(all.length / limit) || 1,
            currentPage: page,
        });
    } catch (err: any) {
        res.status(500).json({ message: err.message });
    }
});

// GET /api/daily-quotes/:id (Fetch a single daily quote mapping it to match regular Quote properties)
app.get("/api/daily-quotes/:id", async (req: Request, res: Response): Promise<any> => {
    try {
        const quote = await DailyQuote.findById(req.params.id).populate(dailyQuotePopulate);
        if (!quote) return res.status(404).json({ message: "Daily quote not found" });
        res.json({
            _id: quote._id,
            quote: quote.text,
            actor: quote.author,
            quoteAvatar: quote.authorAvatar,
            tags: [quote.topic],
            likedBy: quote.likedBy,
            savedBy: quote.savedBy,
            comments: quote.comments,
            shares: quote.shares,
            explanation: "", // Daily quotes don't currently have explanations
        });
    } catch (err: any) {
        res.status(500).json({ message: err.message });
    }
});

// ── Auth-protected interactions ───────────────────────────────

// POST /api/daily-quotes/:id/toggle-like
app.post("/api/daily-quotes/:id/toggle-like", authMiddleware, async (req: Request, res: Response): Promise<any> => {
    try {
        const userId = req.user!.id;
        const quote = await DailyQuote.findById(req.params.id);
        if (!quote) return res.status(404).json({ message: "Quote not found" });

        const isLiked = quote.likedBy.some((id) => id.toString() === userId);
        if (isLiked) {
            quote.likedBy = quote.likedBy.filter((id) => id.toString() !== userId) as any;
        } else {
            quote.likedBy.push(userId as any);
        }
        await quote.save();
        const updated = await DailyQuote.findById(req.params.id).populate(dailyQuotePopulate);

        // 📡 Broadcast to ALL clients — same event shape Quotes.tsx, UserShow.tsx etc. already handle
        req.app.get("io").emit("quote-liked", {
            quoteId: req.params.id,
            likedBy: updated!.likedBy,
        });

        res.json({ likedBy: updated!.likedBy });
    } catch (err: any) {
        res.status(500).json({ message: err.message });
    }
});

// POST /api/daily-quotes/:id/toggle-save
app.post("/api/daily-quotes/:id/toggle-save", authMiddleware, async (req: Request, res: Response): Promise<any> => {
    try {
        const userId = req.user!.id;
        const quote = await DailyQuote.findById(req.params.id);
        if (!quote) return res.status(404).json({ message: "Quote not found" });

        const isSaved = quote.savedBy.some((id) => id.toString() === userId);
        if (isSaved) {
            quote.savedBy = quote.savedBy.filter((id) => id.toString() !== userId) as any;
        } else {
            quote.savedBy.push(userId as any);
        }
        await quote.save();
        res.json({ savedBy: quote.savedBy, isSaved: !isSaved });
    } catch (err: any) {
        res.status(500).json({ message: err.message });
    }
});



// POST /api/daily-quotes/:id/comment
app.post("/api/daily-quotes/:id/comment", authMiddleware, async (req: Request, res: Response): Promise<any> => {
    try {
        const { comment } = req.body;
        const userId = req.user!.id; // extracted from token

        if (!comment) return res.status(400).json({ message: "Comment is required" });

        const quote = await DailyQuote.findById(req.params.id);
        if (!quote) return res.status(404).json({ message: "Quote not found" });

        const newCommentId = new mongoose.Types.ObjectId();

        quote.comments.push({
            _id: newCommentId,
            userId: userId as any,
            comment,
            createdAt: new Date(),
        } as any);

        await quote.save();

        const n8nResponse = await fetch("http://localhost:5678/webhook/webhook/new-comment", {
            method: "POST",
            headers: {
                "Authorization": "Bearer N8N_SECRET_123456",
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                comment_id: newCommentId,
                user_id: userId,
                comment_text: comment,
            }),
        });

        let moderation: any = {};
        const rawResText = await n8nResponse.text();

        try {
            moderation = JSON.parse(rawResText);
        } catch (e) {
            console.error("n8n did not return valid JSON:", rawResText);
            moderation = { status: "good" };
        }

        console.log("🛡️ Moderation raw response (Daily Quote):", moderation);
        console.log("🛡️ Moderation status (Daily Quote):", moderation.status);

        // 🛡️ If moderation flagged the comment as bad, remove it and reject
        if (moderation.status === "bad") {
            quote.comments.pull(newCommentId);
            await quote.save();

            return res.status(403).json({
                message: "Comment rejected by moderation",
                reason: moderation.message || moderation.reason || "Your comment was flagged by moderation.",
            });
        }

        const updated = await DailyQuote.findById(req.params.id).populate(dailyQuotePopulate);
        const last = updated!.comments[updated!.comments.length - 1];

        // 📡 Real-time: broadcast new comment to everyone viewing this daily quote
        req.app.get("io").to(`quote-${req.params.id}`).emit("comment-added", {
            quoteId: req.params.id,
            comment: last,
        });

        res.json({ comments: updated!.comments });
    } catch (err: any) {
        res.status(500).json({ message: err.message });
    }
});

// DELETE /api/daily-quotes/:id/comment/:commentId
app.delete("/api/daily-quotes/:id/comment/:commentId", authMiddleware, async (req: Request, res: Response): Promise<any> => {
    try {
        const quote = await DailyQuote.findById(req.params.id);
        if (!quote) return res.status(404).json({ message: "Quote not found" });

        const commentDoc = quote.comments.id(req.params.commentId);
        if (!commentDoc) return res.status(404).json({ message: "Comment not found" });

        // Allow owner OR admin to delete
        if (commentDoc.userId.toString() !== req.user!.id && req.user!.role !== "admin") {
            return res.status(403).json({ message: "You can only delete your own comments" });
        }

        quote.comments.pull(req.params.commentId);
        await quote.save();
        const updated = await DailyQuote.findById(req.params.id).populate(dailyQuotePopulate);
        res.json({ comments: updated!.comments });
    } catch (err: any) {
        res.status(500).json({ message: err.message });
    }
});

// PATCH /api/daily-quotes/:id/comment/:commentId  (edit)
app.patch("/api/daily-quotes/:id/comment/:commentId", authMiddleware, async (req: Request, res: Response): Promise<any> => {
    try {
        const { comment } = req.body;
        if (!comment) return res.status(400).json({ message: "Comment text is required" });

        const quote = await DailyQuote.findById(req.params.id);
        if (!quote) return res.status(404).json({ message: "Quote not found" });

        const commentDoc = quote.comments.id(req.params.commentId);
        if (!commentDoc) return res.status(404).json({ message: "Comment not found" });

        if (commentDoc.userId.toString() !== req.user!.id) {
            return res.status(403).json({ message: "You can only edit your own comments" });
        }

        commentDoc.comment = comment;
        await quote.save();
        const updated = await DailyQuote.findById(req.params.id).populate(dailyQuotePopulate);
        res.json({ comments: updated!.comments });
    } catch (err: any) {
        res.status(500).json({ message: err.message });
    }
});

// POST /api/daily-quotes/:id/comment/:commentId/toggle-like
app.post("/api/daily-quotes/:id/comment/:commentId/toggle-like", authMiddleware, async (req: Request, res: Response): Promise<any> => {
    try {
        const userId = req.user!.id;
        const quote = await DailyQuote.findById(req.params.id);
        if (!quote) return res.status(404).json({ message: "Quote not found" });

        const commentDoc = quote.comments.id(req.params.commentId);
        if (!commentDoc) return res.status(404).json({ message: "Comment not found" });

        if (!commentDoc.likes) commentDoc.likes = [];
        const isLiked = commentDoc.likes.some((id) => id.toString() === userId);
        if (isLiked) {
            commentDoc.likes = commentDoc.likes.filter((id) => id.toString() !== userId) as any;
        } else {
            commentDoc.likes.push(userId as any);
        }
        await quote.save();
        const updated = await DailyQuote.findById(req.params.id).populate(dailyQuotePopulate);
        const updatedComment = updated!.comments.id(req.params.commentId);

        // 🔔 Notification: only when liking (not unliking) and not liking own comment
        if (!isLiked && commentDoc.userId.toString() !== userId) {
            const sender = await User.findById(userId).select("firstName lastName");
            if (sender) {
                const newNotif = await Notification.create({
                    receiver: commentDoc.userId,
                    sender: userId,
                    type: "like",
                    message: `${sender.firstName} ${sender.lastName} liked your comment.`,
                    quoteId: req.params.id,
                    commentId: req.params.commentId,
                    isDailyQuote: true,
                });
                const populatedNotif = await Notification.findById(newNotif._id)
                    .populate("sender", "firstName lastName avatar").lean();
                req.app.get("io").to(commentDoc.userId.toString()).emit("new-notification", populatedNotif);
            }
        }

        // 📡 Real-time: update comment for everyone in this quote's room
        req.app.get("io").to(`quote-${req.params.id}`).emit("comment-updated", {
            quoteId: req.params.id,
            comment: updatedComment,
        });

        res.json({ comments: updated!.comments });
    } catch (err: any) {
        res.status(500).json({ message: err.message });
    }
});

// POST /api/daily-quotes/:id/comment/:commentId/reply
app.post("/api/daily-quotes/:id/comment/:commentId/reply", authMiddleware, async (req: Request, res: Response): Promise<any> => {
    try {
        const { text } = req.body;
        if (!text) return res.status(400).json({ message: "Reply text is required" });

        const quote = await DailyQuote.findById(req.params.id);
        if (!quote) return res.status(404).json({ message: "Quote not found" });

        const commentDoc = quote.comments.id(req.params.commentId);
        if (!commentDoc) return res.status(404).json({ message: "Comment not found" });

        if (!commentDoc.replies) commentDoc.replies = [];
        commentDoc.replies.push({
            _id: new mongoose.Types.ObjectId(),
            userId: req.user!.id as any,
            text,
            createdAt: new Date(),
        } as any);
        await quote.save();
        const updated = await DailyQuote.findById(req.params.id).populate(dailyQuotePopulate);
        const updatedComment = updated!.comments.id(req.params.commentId);

        // 🔔 Notification: notify comment owner about the reply
        const replierId = req.user!.id;
        if (commentDoc.userId.toString() !== replierId) {
            const sender = await User.findById(replierId).select("firstName lastName");
            if (sender) {
                const preview = text.length > 40 ? text.substring(0, 40) + "..." : text;
                const newNotif = await Notification.create({
                    receiver: commentDoc.userId,
                    sender: replierId,
                    type: "comment",
                    message: `${sender.firstName} ${sender.lastName} replied to your comment: '${preview}'`,
                    quoteId: req.params.id,
                    commentId: req.params.commentId,
                    isDailyQuote: true,
                });
                const populatedNotif = await Notification.findById(newNotif._id)
                    .populate("sender", "firstName lastName avatar").lean();
                req.app.get("io").to(commentDoc.userId.toString()).emit("new-notification", populatedNotif);
            }
        }

        // 📡 Real-time: push updated comment (with new reply) to everyone in the room
        req.app.get("io").to(`quote-${req.params.id}`).emit("comment-updated", {
            quoteId: req.params.id,
            comment: updatedComment,
        });

        res.json({ comments: updated!.comments });
    } catch (err: any) {
        res.status(500).json({ message: err.message });
    }
});

// ── Auto-Generation & Cron Job ───────────────────────────────────

import cron from "node-cron";

/**
 * Automates the generation of 8 daily quotes for a given date.
 */
async function generateDailyQuotes(dateString: string): Promise<void> {
    try {
        const existingCount = await DailyQuote.countDocuments({ date: dateString });
        if (existingCount >= 8) {
            console.log(`[Cron] ${dateString} already has ${existingCount} quotes. Skipping.`);
            return;
        }

        console.log(`[Cron] Generating strictly 8 quotes for ${dateString}...`);
        const existing = await DailyQuote.find({ date: dateString }).select("position");
        const existingPositions = new Set(existing.map((q) => q.position));
        const missing = [1, 2, 3, 4, 5, 6, 7, 8].filter((p) => !existingPositions.has(p));

        const topics = ["motivation", "life", "success", "love", "wisdom"];

        // Fetch random quotes equal to the missing positions
        const pool = await Quote.aggregate([{ $sample: { size: missing.length } }]);

        const docs = missing.map((pos, i) => {
            const rq: any = pool[i] || {};
            // Make sure language exists on the source quote or fallback
            return {
                text: rq.quote || "No quote available",
                author: rq.actor || "Unknown",
                authorAvatar: rq.quoteAvatar || null,
                date: dateString,
                topic: topics[Math.floor(Math.random() * topics.length)],
                position: pos,
                language: rq.language || "en",
                isActive: true,
            };
        });

        await DailyQuote.insertMany(docs, { ordered: false });
        console.log(`[Cron] Successfully generated ${docs.length} quotes for ${dateString}.`);
    } catch (err) {
        console.error(`[Cron] Error generating daily quotes for ${dateString}:`, err);
    }
}

// 1. Run exactly at midnight every day
cron.schedule("0 0 * * *", async () => {
    const today = getTodayDate();
    console.log(`[Cron] Midnight triggered. Generating quotes for ${today}...`);
    await generateDailyQuotes(today);
});

// 2. Server Startup Guard
// If the server boots up and today's quotes are missing (e.g. server was down at midnight), generate them.
generateDailyQuotes(getTodayDate());

// Auth Routes
app.use("/api/auth", authRoutes);

server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT} 🚀`);
});
