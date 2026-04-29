import express from "express";
import {
  getUsers,
  reportUser,
} from "../controllers/user/usersController";

import {
  followUser,
  unfollowUser,
} from "../controllers/user/userFollowController";

import {
  updateProfile,
  getUserProfile,
} from "../controllers/user/userProfileController";

import {
  getFollowers,
  getFollowing,
} from "../controllers/user/userSocialController";
import authMiddleware from "../middleware/authMiddleware";
import upload from "../middleware/uploadMiddleware";

const router = express.Router();

// USERS
router.get("/", authMiddleware, getUsers);
router.post("/:id/report", authMiddleware, reportUser);

// FOLLOW SYSTEM
router.post("/:id/follow", authMiddleware, followUser);
router.post("/:id/unfollow", authMiddleware, unfollowUser);

// PROFILE
router.put("/profile", authMiddleware, upload.single("avatar"), updateProfile);
router.get("/:id/profile", authMiddleware, getUserProfile);

// SOCIAL GRAPH
router.get("/:id/followers", authMiddleware, getFollowers);
router.get("/:id/following", authMiddleware, getFollowing);

export default router;