import jwt from "jsonwebtoken";
import { Request, Response, NextFunction } from "express";
import User from "../../../database/models/Users.js";

const authMiddleware = async (req: Request, res: Response, next: NextFunction): Promise<any> => {
    const authHeader = req.header("Authorization");

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ message: "No token, authorization denied" });
    }

    const token = authHeader.split(" ")[1];

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || "fallback_secret") as any;

        req.user = decoded.user;

        const dbUser = await User.findById(decoded.user.id).select("ban");
        if (dbUser?.ban?.isBanned) {
            const until = dbUser.ban.until;
            if (until && new Date(until) < new Date()) {
                return next();
            }
            return res.status(403).json({
                message: "Your account has been banned.",
                reason: dbUser.ban.reason || "No reason provided.",
                until: until || null,
                banned: true,
            });
        }

        next();
    } catch (err) {
        res.status(401).json({ message: "Token is not valid" });
    }
};

export default authMiddleware;
