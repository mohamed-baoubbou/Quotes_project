import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { OAuth2Client } from "google-auth-library";
import crypto from "crypto";
import User from "../../../../database/models/Users";

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

/* ===================== */
/* Utils */
/* ===================== */
export const handleBanExpiration = async (user: any): Promise<boolean> => {
  if (!user?.ban?.isBanned) return false;

  if (user.ban.until && new Date(user.ban.until) < new Date()) {
    user.ban.isBanned = false;
    user.ban.reason = null;
    user.ban.until = null;
    await user.save();
    return false;
  }

  return true;
};

const generateToken = (userId: string) =>
  jwt.sign(
    { user: { id: userId } },
    process.env.JWT_SECRET || "fallback_secret",
    { expiresIn: "7d" }
  );

/* ===================== */
/* Controllers */
/* ===================== */

export const signup = async (req: Request, res: Response) => {
  try {
    const { firstName, lastName, email, password, confirmPassword } = req.body;

    if (!firstName || !lastName || !email || !password) {
      return res.status(400).json({ message: "All fields are required" });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({ message: "Passwords do not match" });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: "User already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      firstName,
      lastName,
      email,
      password: hashedPassword,
      role: "user",
      ban: { isBanned: false },
    });

    const token = generateToken(user.id);

    res.status(201).json({ token, user });
  } catch (err) {
    res.status(500).json({ message: "Server Error" });
  }
};

export const login = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "Please enter all fields" });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    const stillBanned = await handleBanExpiration(user);
    if (stillBanned) {
      return res.status(403).json({
        banned: true,
        message: "You are banned from Quotes social media platform",
        until: user.ban.until,
      });
    }

    const token = generateToken(user.id);
    res.json({ token, user });
  } catch (err) {
    res.status(500).json({ message: "Server Error" });
  }
};

export const getMe = async (req: Request, res: Response) => {
  const authHeader = req.header("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return res.status(401).json({ message: "No token" });
  }

  try {
    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET || "fallback_secret"
    ) as any;

    const user = await User.findById(decoded.user.id).select("-password");
    if (!user) return res.status(404).json({ message: "User not found" });

    await handleBanExpiration(user);

    res.json(user);
  } catch {
    res.status(401).json({ message: "Token not valid" });
  }
};

export const googleAuth = async (req: Request, res: Response) => {
  try {
    const { credential } = req.body;
    if (!credential) {
      return res.status(400).json({ message: "Google credential missing" });
    }

    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();
    const { email, given_name, family_name, picture } = payload!;

    let user = await User.findOne({ email });

    if (user) {
      const stillBanned = await handleBanExpiration(user);
      if (stillBanned) {
        return res.status(403).json({
          banned: true,
          message: "You are banned from Quotes social media platform",
          until: user.ban.until,
        });
      }
    }

    if (!user) {
      const randomPassword = crypto.randomBytes(16).toString("hex");
      const hashedPassword = await bcrypt.hash(randomPassword, 10);

      user = await User.create({
        firstName: given_name || "Google",
        lastName: family_name || "User",
        email,
        avatar: picture || "",
        password: hashedPassword,
        role: "user",
        ban: { isBanned: false },
      });
    }

    const token = generateToken(user.id);
    res.json({ token, user });
  } catch (err) {
    res.status(500).json({ message: "Server Error" });
  }
};