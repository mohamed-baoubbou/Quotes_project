import { Request, Response } from "express";
import User from "../../../../database/models/Users";
import Notification from "../../../../database/models/notification";

// FOLLOW
export const followUser = async (req: Request, res: Response) => {
  try {
    const currentUserId = req.user!.id;
    const targetId = req.params.id;

    if (currentUserId === targetId) {
      return res.status(400).json({ message: "Cannot follow yourself" });
    }

    const sender = await User.findById(currentUserId).select("firstName lastName following");
    const isFollowing = sender?.following?.some(id => id.toString() === targetId);

    await Promise.all([
      User.findByIdAndUpdate(currentUserId, { $addToSet: { following: targetId } }),
      User.findByIdAndUpdate(targetId, { $addToSet: { followers: currentUserId } }),
    ]);

    if (!isFollowing) {
      const notif = await Notification.create({
        receiver: targetId,
        sender: currentUserId,
        type: "follow",
        message: `${sender!.firstName} ${sender!.lastName} started following you`,
      });

      const populated = await Notification.findById(notif._id)
        .populate("sender", "firstName lastName avatar")
        .lean();

      req.app.get("io").to(targetId).emit("new-notification", populated);
    }

    return res.json({ message: "Followed successfully" });

  } catch (err: any) {
    return res.status(500).json({ message: err.message });
  }
};

// UNFOLLOW
export const unfollowUser = async (req: Request, res: Response) => {
  try {
    const currentUserId = req.user!.id;
    const targetId = req.params.id;

    await Promise.all([
      User.findByIdAndUpdate(currentUserId, { $pull: { following: targetId } }),
      User.findByIdAndUpdate(targetId, { $pull: { followers: currentUserId } }),
    ]);

    return res.json({ message: "Unfollowed successfully" });

  } catch (err: any) {
    return res.status(500).json({ message: err.message });
  }
};