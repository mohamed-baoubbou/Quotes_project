import mongoose, { Schema, Document, Model } from "mongoose";

export interface IReply {
  userId: mongoose.Types.ObjectId;
  text: string;
  createdAt: Date;
}

export interface IComment {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  comment: string;
  createdAt: Date;
  likes: mongoose.Types.ObjectId[];
  replies: IReply[];
}

export interface ISource {
  type: string;
  page?: number;
  tag?: string;
}

export interface IQuoteDocument extends Document {
  quote: string;
  actor: string;
  quoteAvatar: string | null;
  bio: string;
  tags: string[];
  aiImage: string | null;
  sources: ISource[];
  explanation: string | null;
  likedBy: mongoose.Types.ObjectId[];
  comments: mongoose.Types.DocumentArray<IComment & Document>;
  createdAt: Date;
  updatedAt: Date;
}

const quoteSchema = new Schema<IQuoteDocument>(
  {
    quote: {
      type: String,
      required: true,
      unique: true,
    },

    actor: {
      type: String,
      default: "Unknown",
    },

    quoteAvatar: {
      type: String,
      default: null,
    },

    bio: {
      type: String,
      default: "",
    },

    tags: {
      type: [String],
      default: [],
    },

    aiImage: {
      type: String,
      default: null,
    },

    sources: [
      {
        type: {
          type: String,
        },
        page: Number,
        tag: String,
      },
    ],

    /* =========================
       🔥 EXPLANATION
    ========================= */
    explanation: {
      type: String,
      default: null, // ola "" ila bghiti empty string
    },

    /* =========================
       🔥 LIKES
    ========================= */
    likedBy: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    /* =========================
       💬 COMMENTS
    ========================= */
    comments: [
      {
        userId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: true,
        },
        comment: {
          type: String,
          required: true,
        },
        createdAt: {
          type: Date,
          default: Date.now,
        },
        likes: [
          {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
          },
        ],
        replies: [
          {
            userId: {
              type: mongoose.Schema.Types.ObjectId,
              ref: "User",
              required: true,
            },
            text: {
              type: String,
              required: true,
            },
            createdAt: {
              type: Date,
              default: Date.now,
            },
          },
        ],
      },
    ],
  },
  { timestamps: true }
);

const Quote: Model<IQuoteDocument> = mongoose.model<IQuoteDocument>("Quote", quoteSchema);

export default Quote;
