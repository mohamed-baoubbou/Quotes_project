import { Request, Response } from "express";
import User from "../../../../database/models/Users";
import Quote from "../../../../database/models/Quote";

// UPDATE PROFILE
export const updateProfile = async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id;

    const avatarUrl = req.file
      ? `http://localhost:5000/uploads/${req.file.filename}`
      : req.body.avatar;

    const updated = await User.findByIdAndUpdate(
      userId,
      { ...req.body, avatar: avatarUrl },
      { new: true }
    ).select("-password -__v");

    return res.json({
      message: "Profile updated successfully",
      user: updated,
    });

  } catch (err: any) {
    return res.status(500).json({ message: err.message });
  }
};

// GET PROFILE
export const getUserProfile = async (req: Request, res: Response) => {
  try {
    const userId = req.params.id;
    const currentUserId = req.user?.id;

    const user = await User.findById(userId).select("-password -__v").lean();
    if (!user) return res.status(404).json({ message: "User not found" });

    // Fetch liked quotes
    const likedQuotes = await Quote.find({ likedBy: userId })
      .populate("likedBy", "firstName lastName avatar")
      .populate("comments.userId", "firstName lastName avatar")
      .lean();

    // Fetch commented quotes
    const commentedQuotes = await Quote.find({ "comments.userId": userId })
      .populate("likedBy", "firstName lastName avatar")
      .populate("comments.userId", "firstName lastName avatar")
      .lean();

    // Mutual friends: people that the current user follows AND who follow the profile user
    let mutualFriends = [];
    if (currentUserId && currentUserId !== userId) {
      const currentUser = await User.findById(currentUserId).select("following");
      if (currentUser && currentUser.following.length > 0) {
        mutualFriends = await User.find({
          _id: { $in: currentUser.following },
          following: userId // They follow the profile user
        }).select("firstName lastName avatar").limit(10).lean();
      }
    }

    const responseUser = {
      ...user,
      followersCount: user.followers?.length || 0,
      followingCount: user.following?.length || 0,
      isFollowing: currentUserId ? user.followers?.some((id: any) => id.toString() === currentUserId.toString()) : false
    };

    return res.json({
      user: responseUser,
      likedQuotes,
      commentedQuotes,
      mutualFriends
    });

  } catch (err: any) {
    console.error("Error in getUserProfile:", err);
    return res.status(500).json({ message: err.message });
  }
};