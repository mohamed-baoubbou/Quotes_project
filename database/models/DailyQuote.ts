import mongoose, { Schema, Document, Model } from "mongoose";

export interface IDailyReply {
  userId: mongoose.Types.ObjectId;
  text: string;
  createdAt: Date;
}

export interface IDailyComment {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  comment: string;
  createdAt: Date;
  likes: mongoose.Types.ObjectId[];
  replies: IDailyReply[];
}

export interface IDailyQuoteDocument extends Document {
  text: string;
  author: string;
  authorAvatar: string | null;
  date: string;
  topic: "motivation" | "life" | "success" | "love" | "wisdom";
  language: string;
  position: number;
  isActive: boolean;
  likedBy: mongoose.Types.ObjectId[];
  savedBy: mongoose.Types.ObjectId[];
  shares: number;
  comments: mongoose.Types.DocumentArray<IDailyComment & Document>;
  createdAt: Date;
  updatedAt: Date;
}

// ── Sub-schemas ─────────────────────────────────────────────
const replySchema = new Schema<IDailyReply>(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    text:   { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const commentSchema = new Schema<IDailyComment>(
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
const dailyQuoteSchema = new Schema<IDailyQuoteDocument>(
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

const DailyQuote: Model<IDailyQuoteDocument> = mongoose.model<IDailyQuoteDocument>(
  "DailyQuote",
  dailyQuoteSchema,
  "daily_quotes"
);

export default DailyQuote;
