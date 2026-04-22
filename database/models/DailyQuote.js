import mongoose from "mongoose";

// ── Sub-schemas ─────────────────────────────────────────────
const replySchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    text:   { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const commentSchema = new mongoose.Schema(
  {
    userId:    { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    comment:   { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
    likes:     [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    replies:   [replySchema],
  },
  { _id: true }
);

// ── Main schema ──────────────────────────────────────────────
const dailyQuoteSchema = new mongoose.Schema(
  {
    text:        { type: String, required: true },
    author:      { type: String, default: "Unknown" },
    authorAvatar:{ type: String, default: null },

    // The day this quote belongs to — YYYY-MM-DD string (UTC)
    date: {
      type:     String,
      required: true,
      match:    /^\d{4}-\d{2}-\d{2}$/,
    },

    topic: {
      type:    String,
      enum:    ["motivation", "life", "success", "love", "wisdom"],
      default: "life",
    },

    language: { type: String, default: "en" },

    // 1–8 ordered position within the day
    position: { type: Number, required: true, min: 1, max: 8 },

    isActive: { type: Boolean, default: true },

    // Social
    likedBy:  [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    savedBy:  [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    shares:   { type: Number, default: 0 },
    comments: [commentSchema],
  },
  { timestamps: true }
);

// ── Unique guard: one quote per position per day ─────────────
dailyQuoteSchema.index({ date: 1, position: 1 }, { unique: true });

export default mongoose.model("DailyQuote", dailyQuoteSchema, "daily_quotes");
