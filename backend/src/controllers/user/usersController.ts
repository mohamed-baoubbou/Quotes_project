import { Request, Response } from "express";
import mongoose from "mongoose";
import User from "../../../../database/models/Users";

// GET USERS (recommendation system)
export const getUsers = async (req: Request, res: Response) => {
  try {
    const currentUserId = req.user!.id;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 25;
    const skip = (page - 1) * limit;

    const currentUser = await User.findById(currentUserId).select("following");
    const myFollowingIds = currentUser?.following || [];

    const pipeline: any[] = [
      { $match: { _id: { $ne: new mongoose.Types.ObjectId(currentUserId) } } },
      {
        $addFields: {
          isFollowing: { $in: ["$_id", myFollowingIds] },
          // Check if currentUserId follows them: we already have myFollowingIds
          // Check if they follow currentUserId:
          isFollowedBy: { $in: [new mongoose.Types.ObjectId(currentUserId), { $ifNull: ["$followers", []] }] },
        },
      },
      // Mutual connections: people in THIS user's followers who are ALSO in CURRENT USER's following
      {
        $lookup: {
          from: "users", // Adjust if your collection name is different
          let: { userFollowers: { $ifNull: ["$followers", []] } },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $in: ["$_id", "$$userFollowers"] },
                    { $in: ["$_id", myFollowingIds] }
                  ]
                }
              }
            },
            { $limit: 5 },
            { $project: { firstName: 1, lastName: 1, avatar: 1 } }
          ],
          as: "mutualConnections"
        }
      },
      {
        $addFields: {
          relScore: {
            $add: [
              { $size: "$mutualConnections" }, // Higher score for more mutual connections
              {
                $cond: [
                  { $and: ["$isFollowing", "$isFollowedBy"] }, 5,
                  { $cond: ["$isFollowing", 3, { $cond: ["$isFollowedBy", 2, 0] }] },
                ],
              }
            ]
          },
        },
      },
      { $sort: { relScore: -1, createdAt: -1 } },
    ];

    const totalPipeline = [...pipeline, { $count: "total" }];
    const countResult = await User.aggregate(totalPipeline);
    const totalUsers = countResult[0]?.total || 0;

    pipeline.push({ $skip: skip }, { $limit: limit }, { $project: { password: 0, __v: 0 } });

    const users = await User.aggregate(pipeline);

    return res.json({
      users,
      totalUsers,
      totalPages: Math.ceil(totalUsers / limit) || 1,
      currentPage: page,
    });

  } catch (err: any) {
    console.error("Error in getUsers:", err);
    return res.status(500).json({ message: err.message });
  }
};

// REPORT USER
export const reportUser = async (req: Request, res: Response) => {
  try {
    const targetId = req.params.id;
    const reporterId = req.user!.id;
    const { reason, details } = req.body;

    if (!reason) return res.status(400).json({ message: "Reason is required" });
    if (targetId === reporterId) return res.status(400).json({ message: "You cannot report yourself" });

    const targetUser = await User.findById(targetId);
    if (!targetUser) return res.status(404).json({ message: "User not found" });

    const already = targetUser.reports?.history?.some(
      (r: any) => r.reporterId?.toString() === reporterId
    );

    if (already) {
      return res.status(400).json({ message: "Already reported" });
    }

    await User.findByIdAndUpdate(targetId, {
      $inc: { "reports.totalReports": 1 },
      $push: {
        "reports.history": {
          reporterId,
          reason,
          details: details || "",
          timestamp: new Date(),
        },
      },
    });

    return res.json({ message: "Report submitted successfully" });

  } catch (err: any) {
    return res.status(500).json({ message: err.message });
  }
};