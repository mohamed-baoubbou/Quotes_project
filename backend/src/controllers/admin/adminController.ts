import { Request, Response } from "express";
import Quote from "../../../../database/models/Quote.ts";
import User from "../../../../database/models/Users.ts";

// GET QUOTES (ADMIN)
export const getAdminQuotes = async (req: Request, res: Response): Promise<any> => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 30;
    const skip = (page - 1) * limit;
    const search = (req.query.search as string)?.trim() || "";

    const filter = search
      ? {
        $or: [
          { quote: { $regex: search, $options: "i" } },
          { actor: { $regex: search, $options: "i" } },
        ],
      }
      : {};

    const [total, quotes] = await Promise.all([
      Quote.countDocuments(filter),
      Quote.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    return res.json({
      quotes,
      totalQuotes: total,
      totalPages: Math.ceil(total / limit) || 1,
      currentPage: page,
    });
  } catch (err: any) {
    console.error("getAdminQuotes error:", err.message);
    return res.status(500).json({ message: err.message });
  }
};

// DELETE QUOTE
export const deleteQuote = async (req: Request, res: Response): Promise<any> => {
  try {
    const quote = await Quote.findByIdAndDelete(req.params.id);

    if (!quote)
      return res.status(404).json({ message: "Quote not found" });

    return res.json({
      message: "Quote deleted successfully",
      id: req.params.id,
    });
  } catch (err: any) {
    console.error("deleteQuote error:", err.message);
    return res.status(500).json({ message: err.message });
  }
};

// GET USERS
export const getAdminUsers = async (req: Request, res: Response): Promise<any> => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 25;
    const skip = (page - 1) * limit;
    const search = (req.query.search as string)?.trim() || "";

    const filter = search
      ? {
        $or: [
          { firstName: { $regex: search, $options: "i" } },
          { lastName: { $regex: search, $options: "i" } },
          { email: { $regex: search, $options: "i" } },
        ],
      }
      : {};

    const [total, users] = await Promise.all([
      User.countDocuments(filter),
      User.find(filter)
        .sort({ "reports.totalReports": -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .select("-password -__v")
        .lean(),
    ]);

    return res.json({
      users,
      totalUsers: total,
      totalPages: Math.ceil(total / limit) || 1,
      currentPage: page,
    });
  } catch (err: any) {
    console.error("getAdminUsers error:", err.message);
    return res.status(500).json({ message: err.message });
  }
};

// BAN USER
export const banUser = async (req: Request, res: Response): Promise<any> => {
  try {
    const { reason, until } = req.body;
    const targetId = req.params.id;

    if (targetId === req.user!.id) {
      return res.status(400).json({ message: "You cannot ban yourself." });
    }

    const target = await User.findById(targetId);
    if (!target) return res.status(404).json({ message: "User not found" });

    if (target.role === "admin") {
      return res.status(400).json({ message: "You cannot ban another admin." });
    }

    target.ban = {
      isBanned: true,
      reason: reason?.trim() || "No reason provided",
      until: until ? new Date(until) : null,
      bannedAt: new Date(),
    };

    await target.save();

    req.app.get("io").to(targetId.toString()).emit("user-banned", {
      ban: target.ban,
    });

    return res.json({
      message: "User banned successfully",
      ban: target.ban,
    });
  } catch (err: any) {
    console.error("banUser error:", err.message);
    return res.status(500).json({ message: err.message });
  }
};

// UNBAN USER
export const unbanUser = async (req: Request, res: Response): Promise<any> => {
  try {
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ message: "User not found" });

    target.ban = {
      isBanned: false,
      reason: null,
      until: null,
      bannedAt: null,
    };

    await target.save();

    return res.json({ message: "User unbanned successfully" });
  } catch (err: any) {
    console.error("unbanUser error:", err.message);
    return res.status(500).json({ message: err.message });
  }
};