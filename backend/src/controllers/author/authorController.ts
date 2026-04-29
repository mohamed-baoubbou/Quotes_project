import { Request, Response } from "express";
import Quote from "../../../../database/models/Quote";
import generateAuthorBio from "../../utils/generateAuthorBio";

// 1. AUTHOR ANALYTICS
export const getAuthor = async (req: Request, res: Response): Promise<any> => {
  try {
    const name = req.params.name_author;

    const result = await Quote.aggregate([
      { $match: { actor: name } },
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: null,
          quotes: { $push: "$$ROOT" },
          totalQuotes: { $sum: 1 },
          totalLikes: { $sum: { $size: { $ifNull: ["$likedBy", []] } } },
        },
      },
    ]);

    return res.json(result[0] || {
      quotes: [],
      totalQuotes: 0,
      totalLikes: 0,
    });

  } catch (err: any) {
    return res.status(500).json({ message: err.message });
  }
};
// 3. ENSURE BIO (generate if not exists in DB)
export const ensureAuthorBio = async (req: Request, res: Response): Promise<any> => {
  try {
    const name = decodeURIComponent(req.params.name_author);

    const existing = await Quote.findOne({
      actor: name,
      bio: { $exists: true, $nin: [null, ""] },
    });

    if (existing?.bio) {
      return res.json({
        author: name,
        bio: existing.bio,
        source: "db",
      });
    }

    const bio = await generateAuthorBio(name);

    await Quote.updateMany(
      { actor: name },
      { $set: { bio } }
    );

    return res.json({
      author: name,
      bio,
      source: "generated",
    });

  } catch (err: any) {
    return res.status(500).json({ error: "Failed to ensure bio" });
  }
};


// 4. SAVE BIO MANUALLY
export const saveAuthorBio = async (req: Request, res: Response): Promise<any> => {
  try {
    const name = decodeURIComponent(req.params.name_author);
    const bio = (req.body?.bio || "").trim();

    if (!name) {
      return res.status(400).json({ error: "Author name is missing" });
    }

    if (!bio) {
      return res.status(400).json({ error: "Bio is required" });
    }

    const result = await Quote.updateMany(
      { actor: name },
      { $set: { bio } }
    );

    return res.json({
      author: name,
      updatedCount: result.modifiedCount || 0,
    });

  } catch (err: any) {
    return res.status(500).json({ error: "Failed to save bio" });
  }
};