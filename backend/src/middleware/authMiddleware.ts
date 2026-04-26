import jwt from "jsonwebtoken";
import { Request, Response, NextFunction } from "express";
import User from "../../../database/models/Users.js";

const authMiddleware = async (req: Request, res: Response, next: NextFunction): Promise<any> => {
    // Get token from header
    const authHeader = req.header("Authorization");

    // Check if not token
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ message: "No token, authorization denied" });
    }

    const token = authHeader.split(" ")[1];

    try {
        // Verify token
        const decoded = jwt.verify(token, process.env.JWT_SECRET || "fallback_secret") as any;

        // Set user id in req object
        req.user = decoded.user;

        // ── Ban check ─────────────────────────────────────
        const dbUser = await User.findById(decoded.user.id).select("ban");
        if (dbUser?.ban?.isBanned) {
            const until = dbUser.ban.until;
            // If temporary ban has expired, allow through (ban lifted)
            if (until && new Date(until) < new Date()) {
                return next();
            }
            return res.status(403).json({
                message: "Your account has been banned.",
                reason: dbUser.ban.reason || "No reason provided.",
                until:  until || null, // null = permanent
                banned: true,
            });
        }

        next();
    } catch (err) {
        res.status(401).json({ message: "Token is not valid" });
    }
};

export default authMiddleware;
