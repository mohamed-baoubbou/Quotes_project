import { Request, Response } from "express";
import DailyQuote from "../../../../database/models/DailyQuote";
import getTodayDate from "../../services/getTodayDate";
import { dailyQuotePopulate } from "../../services/dailyQuotePopulate";


// GET TODAY
export const getTodayQuotes = async (req: Request, res: Response) => {
  try {
    const today = getTodayDate();

    const quotes = await DailyQuote.find({
      date: today,
      isActive: true,
    })
      .sort({ position: 1 })
      .populate(dailyQuotePopulate);

    return res.json({ date: today, quotes });
  } catch (err: any) {
    return res.status(500).json({ message: err.message });
  }
};

// GET BY DATE
export const getQuotesByDate = async (req: Request, res: Response) => {
  try {
    const { date } = req.params;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ message: "Invalid date format" });
    }

    const quotes = await DailyQuote.find({
      date,
      isActive: true,
    }).sort({ position: 1 });

    return res.json({ date, quotes });
  } catch (err: any) {
    return res.status(500).json({ message: err.message });
  }
};

// GET ONE DAILY QUOTE
export const getDailyQuoteById = async (req: Request, res: Response) => {
  try {
    const quote = await DailyQuote.findById(req.params.id).populate(dailyQuotePopulate);

    if (!quote) {
      return res.status(404).json({ message: "Daily quote not found" });
    }

    return res.json({
      _id: quote._id,
      quote: quote.text,
      actor: quote.author,
      quoteAvatar: quote.authorAvatar,
      tags: [quote.topic],
      likedBy: quote.likedBy,
      savedBy: quote.savedBy,
      comments: quote.comments,
      shares: quote.shares,
    });
  } catch (err: any) {
    return res.status(500).json({ message: err.message });
  }
};

// GET HISTORY
export const getHistoryQuotes = async (req: Request, res: Response): Promise<any> => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const skip = (page - 1) * limit;

    const all = await DailyQuote.distinct("date");
    all.sort((a: string, b: string) => b.localeCompare(a));

    const sliced = all.slice(skip, skip + limit);

    const counts = await DailyQuote.aggregate([
      { $match: { date: { $in: sliced } } },
      { $group: { _id: "$date", count: { $sum: 1 } } },
    ]);
    const countMap: Record<string, number> = Object.fromEntries(counts.map((c: any) => [c._id, c.count]));

    res.json({
      dates: sliced.map((d: string) => ({ date: d, count: countMap[d] || 0 })),
      totalDays: all.length,
      totalPages: Math.ceil(all.length / limit) || 1,
      currentPage: page,
    });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};