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
    receiver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: false,
    },

    type: {
      type: String,
      enum: ["follow", "like", "comment", "new_quote"],
      required: true,
    },

    message: {
      type: String,
      required: true,
    },

    isRead: {
      type: Boolean,
      default: false,
    },

    quoteId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Quote",
    },

    commentId: {
      type: mongoose.Schema.Types.ObjectId,
    },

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
