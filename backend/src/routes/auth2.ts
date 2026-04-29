import express from "express";
import {
  signup,
  login,
  getMe,
  googleAuth,
} from "../controllers/auth/authController";

const router = express.Router();

router.post("/signup", signup);
router.post("/login", login);
router.get("/me", getMe);
router.post("/google", googleAuth);

export default router;