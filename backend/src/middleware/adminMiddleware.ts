import { Request, Response, NextFunction } from "express";
import User from "../../../database/models/Users.js";

/**
 * adminMiddleware — must be applied AFTER authMiddleware.
 * Fetches the user from DB and verifies role === "admin".
 * Using a DB lookup (not a JWT claim) so the check cannot
 * be bypassed by crafting a custom token.
 */
const adminMiddleware = async (req: Request, res: Response, next: NextFunction): Promise<any> => {
    try {
        const user = await User.findById(req.user!.id).select("role ban");

        if (!user) {
            return res.status(401).json({ message: "User not found" });
        }

        if (user.role !== "admin") {
            return res.status(403).json({ message: "Access denied: admins only" });
        }

        next();
    } catch (err: any) {
        console.error("adminMiddleware error:", err.message);
        res.status(500).json({ message: "Server error in admin check" });
    }
};

export default adminMiddleware;
