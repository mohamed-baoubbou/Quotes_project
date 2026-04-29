import { Request, Response } from "express";
import Quote from "../../../../database/models/Quote";
import clearCachesForQuote from "../../services/cach/cleatcashQuotes";
import { quotePopulate } from "../../services/quotePopulate";

// GET SINGLE QUOTE
export const getQuote = async (req: Request, res: Response) => {
  try {
    const quote = await Quote.findById(req.params.id).populate(quotePopulate);
    return res.json(quote);
  } catch (err: any) {
    return res.status(500).json({ message: err.message });
  }
};

// UPDATE EXPLANATION
export const updateQuote = async (req: Request, res: Response) => {
  try {
    const { explanation } = req.body;

    const updated = await Quote.findByIdAndUpdate(
      req.params.id,
      { $set: { explanation } },
      { new: true }
    );

    clearCachesForQuote(updated);

    return res.json(updated);
  } catch (err: any) {
    return res.status(500).json({ message: err.message });
  }
};

// TOGGLE LIKE
export const toggleQuoteLike = async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id;
    const quoteId = req.params.id;

    const quote = await Quote.findById(quoteId);
    if (!quote) return res.status(404).json({ message: "Quote not found" });

    const isLiked = quote.likedBy?.some(id => id.toString() === userId);

    if (isLiked) {
      quote.likedBy = quote.likedBy.filter(id => id.toString() !== userId) as any;
    } else {
      if (!quote.likedBy) quote.likedBy = [];
      quote.likedBy.push(userId as any);
    }

    await quote.save();

    const updated = await Quote.findById(quoteId).populate(quotePopulate);

    req.app.get("io").emit("quote-liked", {
      quoteId,
      likedBy: updated!.likedBy,
    });

    clearCachesForQuote(updated);

    return res.json({
      message: isLiked ? "Unliked successfully" : "Liked successfully",
      likedBy: updated!.likedBy,
    });

  } catch (err: any) {
    return res.status(500).json({ message: err.message });
  }
};