import mongoose from "mongoose";
const quoteSchema = new mongoose.Schema(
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
            }
        
        ],
    },
    { timestamps: true }
);

const Quote = mongoose.model("Quote", quoteSchema);

export default Quote;