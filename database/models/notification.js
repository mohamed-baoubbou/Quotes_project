import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    // شكون غادي توصله notification
    receiver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // شكون دار الفعل (user أو system)
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: false, // system = null
    },

    // نوع notification
    type: {
      type: String,
      enum: ["follow", "like", "comment", "new_quote"],
      required: true,
    },

    // الرسالة
    message: {
      type: String,
      required: true,
    },

    // واش تقرات
    isRead: {
      type: Boolean,
      default: false,
    },

    // Quote المرتبطة بالـ notification
    quoteId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Quote",
    },

    // Comment (إلى كان)
    commentId: {
      type: mongoose.Schema.Types.ObjectId,
    },

    // Daily Quote
    isDailyQuote: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

export default mongoose.model("Notification", notificationSchema);