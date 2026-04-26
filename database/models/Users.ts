import mongoose, { Schema, Document, Model } from "mongoose";

export interface IReportEntry {
  reporterId: mongoose.Types.ObjectId;
  reason: string;
  details: string;
  timestamp: Date;
}

export interface IBan {
  isBanned: boolean;
  reason: string | null;
  until: Date | null;
  bannedAt: Date | null;
}

export interface IUserDocument extends Document {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  avatar: string;
  country: string;
  zipCode: string | null;
  city: string | null;
  stateProvince: string | null;
  locationPrivacy: "Everyone" | "Followers" | "Only Me";
  dobYear: number | null;
  dobMonth: number | null;
  dobDay: number | null;
  gender: "male" | "female" | "other" | null;
  bio: string;
  likedTags: string[];
  following: mongoose.Types.ObjectId[];
  followers: mongoose.Types.ObjectId[];
  role: "user" | "admin";
  ban: IBan;
  reports: {
    totalReports: number;
    history: IReportEntry[];
  };
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUserDocument>(
  {
    firstName: {
      type: String,
      required: true,
      trim: true,
    },
    lastName: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
      minlength: 6,
    },
    avatar: {
      type: String,
      default: "/profile.png",
    },
    country: {
      type: String,
      default: "Morocco",
    },
    zipCode: {
      type: String,
      default: null,
    },
    city: {
      type: String,
      default: null,
    },
    stateProvince: {
      type: String,
      default: null,
    },
    locationPrivacy: {
      type: String,
      enum: ["Everyone", "Followers", "Only Me"],
      default: "Everyone",
    },
    dobYear: {
      type: Number,
      default: null,
    },
    dobMonth: {
      type: Number,
      default: null,
    },
    dobDay: {
      type: Number,
      default: null,
    },
    gender: {
      type: String,
      enum: ["male", "female", "other", ""],
      default: null,
      trim: true,
      set: (v: string) => (v === "" ? null : v),
    },
    bio: {
      type: String,
      default: "",
      maxlength: 300,
    },
    // Tags the user has liked – capped at 4
    likedTags: {
      type: [String],
      default: [],
      validate: {
        validator: (arr: string[]) => arr.length <= 4,
        message: "A user can have at most 4 liked tags.",
      },
    },
    // Users this person follows (array of User _ids)
    following: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    // Users who follow this person
    followers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    // ── Role ──────────────────────────────────────────
    role: {
      type: String,
      enum: ["user", "admin"],
      default: "user",
    },

    // ── Ban ───────────────────────────────────────────
    ban: {
      isBanned: { type: Boolean, default: false },
      reason:   { type: String,  default: null },
      until:    { type: Date,    default: null },  // null = permanent
      bannedAt: { type: Date,    default: null },
    },

    // ── Reports ───────────────────────────────────────
    reports: {
      totalReports: { type: Number, default: 0 },
      history: [
        {
          reporterId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
          reason:     { type: String, required: true },
          details:    { type: String, default: "" },
          timestamp:  { type: Date, default: Date.now },
        },
      ],
    },
  },
  { timestamps: true }
);

const User: Model<IUserDocument> = mongoose.model<IUserDocument>("User", userSchema);

export default User;
