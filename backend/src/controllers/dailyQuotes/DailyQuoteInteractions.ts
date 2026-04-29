import { Request, Response } from "express";
import DailyQuote from "../../../../database/models/DailyQuote";

// TOGGLE LIKE
export const toggleLike = async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id;

    const quote = await DailyQuote.findById(req.params.id);
    if (!quote) return res.status(404).json({ message: "Quote not found" });

    const isLiked = quote.likedBy.some(id => id.toString() === userId);

    if (isLiked) {
      quote.likedBy = quote.likedBy.filter(id => id.toString() !== userId) as any;
    } else {
      quote.likedBy.push(userId as any);
    }

    await quote.save();

    const updated = await DailyQuote.findById(req.params.id);

    req.app.get("io").emit("quote-liked", {
      quoteId: req.params.id,
      likedBy: updated!.likedBy,
    });

    return res.json({ likedBy: updated!.likedBy });
  } catch (err: any) {
    return res.status(500).json({ message: err.message });
  }
};

// TOGGLE SAVE
export const toggleSave = async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id;

    const quote = await DailyQuote.findById(req.params.id);
    if (!quote) return res.status(404).json({ message: "Quote not found" });

    const isSaved = quote.savedBy.some(id => id.toString() === userId);

    if (isSaved) {
      quote.savedBy = quote.savedBy.filter(id => id.toString() !== userId) as any;
    } else {
      quote.savedBy.push(userId as any);
    }

    await quote.save();

    return res.json({
      savedBy: quote.savedBy,
      isSaved: !isSaved,
    });
  } catch (err: any) {
    return res.status(500).json({ message: err.message });
  }
};