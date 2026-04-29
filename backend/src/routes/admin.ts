import express from "express";
import {
  getAdminQuotes,
  deleteQuote,
  getAdminUsers,
  banUser,
  unbanUser,
} from "../controllers/admin/adminController";

import authMiddleware from "../middleware/authMiddleware";
import adminMiddleware from "../middleware/adminMiddleware";

const router = express.Router();

// QUOTES
router.get("/quotes", authMiddleware, adminMiddleware, getAdminQuotes);
router.delete("/quotes/:id", authMiddleware, adminMiddleware, deleteQuote);

// USERS
router.get("/users", authMiddleware, adminMiddleware, getAdminUsers);
router.post("/users/:id/ban", authMiddleware, adminMiddleware, banUser);
router.post("/users/:id/unban", authMiddleware, adminMiddleware, unbanUser);

export default router;