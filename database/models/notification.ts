import mongoose, { Schema, Document, Model } from "mongoose";

export interface INotificationDocument extends Document {
  receiver: mongoose.Types.ObjectId;
  sender: mongoose.Types.ObjectId | null;
  type: "follow" | "like" | "comment" | "new_quote";
  message: string;
  isRead: boolean;
  quoteId?: mongoose.Types.ObjectId;
  commentId?: mongoose.Types.ObjectId;
  isDailyQuote: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<INotificationDocument>(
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

const Notification: Model<INotificationDocument> = mongoose.model<INotificationDocument>(
  "Notification",
  notificationSchema
);

export default Notification;
