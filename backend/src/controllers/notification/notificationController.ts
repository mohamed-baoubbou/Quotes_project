import { Request, Response } from "express";
import Notification from "../../../../database/models/notification";

// GET USER NOTIFICATIONS
export const getNotifications = async (req: Request, res: Response): Promise<any> => {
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
    console.error("getNotifications error:", err.message);
    return res.status(500).json({ message: err.message });
  }
};

// MARK NOTIFICATION AS READ
export const markAsRead = async (req: Request, res: Response): Promise<any> => {
  try {
    const notifId = req.params.id;
    const userId = req.user!.id;

    const notification = await Notification.findOneAndUpdate(
      {
        _id: notifId,
        receiver: userId, // مهم باش مايديرش update لشي واحد آخر
      },
      { isRead: true },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({ message: "Notification not found" });
    }

    return res.json({ notification });

  } catch (err: any) {
    console.error("markAsRead error:", err.message);
    return res.status(500).json({ message: err.message });
  }
};