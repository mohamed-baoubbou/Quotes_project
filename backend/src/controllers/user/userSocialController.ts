import { Request, Response } from "express";
import User from "../../../../database/models/Users";

// FOLLOWERS
export const getFollowers = async (req: Request, res: Response) => {
  try {
    const targetId = req.params.id;
    const currentUserId = req.user?.id;

    const followers = await User.find({ following: targetId })
      .select("firstName lastName avatar")
      .lean();

    const currentUser = currentUserId ? await User.findById(currentUserId).select("following").lean() : null;

    const results = followers.map((u: any) => ({
      ...u,
      isFollowing: currentUser ? currentUser.following?.some((id: any) => id.toString() === u._id.toString()) : false
    }));

    return res.json(results);

  } catch (err: any) {
    return res.status(500).json({ message: err.message });
  }
};

// FOLLOWING
export const getFollowing = async (req: Request, res: Response) => {
  try {
    const targetId = req.params.id;
    const currentUserId = req.user?.id;

    const targetUser = await User.findById(targetId).select("following").lean();

    const followingList = await User.find({ _id: { $in: targetUser?.following || [] } })
      .select("firstName lastName avatar")
      .lean();

    const currentUser = currentUserId ? await User.findById(currentUserId).select("following").lean() : null;

    const results = followingList.map((u: any) => ({
      ...u,
      isFollowing: currentUser ? currentUser.following?.some((id: any) => id.toString() === u._id.toString()) : false
    }));

    return res.json(results);

  } catch (err: any) {
    return res.status(500).json({ message: err.message });
  }
};