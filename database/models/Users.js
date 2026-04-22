import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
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
            set: (v) => (v === "" ? null : v),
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
                validator: (arr) => arr.length <= 4,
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
                }
            ],
        },
    },
    { timestamps: true }
);

const User = mongoose.model("User", userSchema);

export default User;
