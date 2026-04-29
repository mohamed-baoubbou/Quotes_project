import { Request, Response } from "express";
import Quote from "../../../../database/models/Quote";
import getCached from "../../services/cach/getCached";
import  setCached  from "../../services/cach/setCached";
import { quotePopulate } from "../../services/quotePopulate";




export const getLatestQuotes = async (req: Request, res: Response) => {
  try {
    const quotes = await Quote.find()
      .sort({ createdAt: -1 })
      .limit(50)
      .populate(quotePopulate);

    return res.json(quotes);

  } catch (err: any) {
    return res.status(500).json({ message: err.message });
  }
};


// RANDOM QUOTES (homepage)
export const getRandomQuotes = async (req: Request, res: Response) => {
  try {
    const quotes = await Quote.aggregate([
      { $match: { "sources.type": "random" } },
      { $sample: { size: 4 } },
    ]);

    const result = await Quote.populate(quotes, quotePopulate);
    return res.json(result);

  } catch (err: any) {
    return res.status(500).json({ message: err.message });
  }
};

// PAGINATED RANDOM SOURCE QUOTES
export const getRandomSourceQuotes = async (req: Request, res: Response) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 30;
    const skip = (page - 1) * limit;

    const cacheKey = `quotes:random:${page}:${limit}`;
    const cached = getCached(cacheKey);
    if (cached) return res.json(cached);

    const totalQuotes = await Quote.countDocuments({ "sources.type": "random" });

    const quotes = await Quote.find({ "sources.type": "random" })
      .sort({ createdAt: 1 })
      .skip(skip)
      .limit(limit)
      .populate(quotePopulate);

    const response = {
      quotes,
      totalQuotes,
      totalPages: Math.ceil(totalQuotes / limit) || 1,
      currentPage: page,
    };

    setCached(cacheKey, response, 5 * 60 * 1000);

    return res.json(response);

  } catch (err: any) {
    return res.status(500).json({ message: err.message });
  }
};

// BEST QUOTES (most liked)
export const getBestQuotes = async (req: Request, res: Response) => {
  try {
    const cached = getCached("quotes:best");
    if (cached) return res.json(cached);

    const quotes = await Quote.aggregate([
      { $addFields: { likesCount: { $size: { $ifNull: ["$likedBy", []] } } } },
      { $sort: { likesCount: -1 } },
      { $limit: 4 },
    ]);

    const result = await Quote.populate(quotes, quotePopulate);

    setCached("quotes:best", result);

    return res.json(result);

  } catch (err: any) {
    return res.status(500).json({ message: err.message });
  }
};

// BY AUTHOR (random samples)
export const getQuotesByAuthor = async (req: Request, res: Response) => {
  try {
    const name = (req.query.name as string) || "Oscar Wilde";

    const match = { actor: name };

    const totalQuotes = await Quote.countDocuments(match);

    const quotes = await Quote.aggregate([
      { $match: match },
      { $sample: { size: 3 } },
    ]);

    return res.json({
      author: name,
      totalQuotes,
      quotes,
    });

  } catch (err: any) {
    return res.status(500).json({ message: err.message });
  }
};

// DISTINCT AUTHORS
export const getAuthors = async (_req: Request, res: Response) => {
  try {
    const actors = await Quote.distinct("actor");
    return res.json(actors);
  } catch (err: any) {
    return res.status(500).json({ message: err.message });
  }
};

// DISTINCT TOPICS
export const getTopics = async (_req: Request, res: Response) => {
  try {
    const tags = await Quote.distinct("tags");
    return res.json(tags);
  } catch (err: any) {
    return res.status(500).json({ message: err.message });
  }
};

// BEST AUTHORS
export const getBestAuthors = async (_req: Request, res: Response) => {
  try {
    const cached = getCached("quotes:best_authors");
    if (cached) return res.json(cached);

    const authors = await Quote.aggregate([
      {
        $group: {
          _id: "$actor",
          totalQuotes: { $sum: 1 },
          quoteAvatar: { $first: "$quoteAvatar" },
        },
      },
      { $match: { quoteAvatar: { $ne: null } } },
      { $sort: { totalQuotes: -1 } },
      { $limit: 10 },
      {
        $project: {
          _id: 0,
          actor: "$_id",
          totalQuotes: 1,
          quoteAvatar: 1,
        },
      },
    ]);

    setCached("quotes:best_authors", authors);

    return res.json(authors);

  } catch (err: any) {
    return res.status(500).json({ message: err.message });
  }
};

// CATEGORIES (featured)
export const getCategories = async (_req: Request, res: Response) => {
  try {
    const categories = ["love", "life", "inspirational", "humor"];

    const results = await Promise.all(
      categories.map(async (cat) => {
        const q = await Quote.aggregate([
          { $match: { tags: new RegExp(cat, "i") } },
          { $sample: { size: 1 } },
        ]);

        return {
          category: cat,
          quote: q[0] || null,
        };
      })
    );

    return res.json(results);

  } catch (err: any) {
    return res.status(500).json({ message: err.message });
  }
};

// BY TOPIC (paginated)
export const getQuotesByTopic = async (req: Request, res: Response) => {
  try {
    const topic = req.params.name_topic;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const skip = (page - 1) * limit;

    const cacheKey = `quotes:topic:${topic}:${page}:${limit}`;
    const cached = getCached(cacheKey);
    if (cached) return res.json(cached);

    const totalQuotes = await Quote.countDocuments({ tags: topic });

    const quotes = await Quote.find({ tags: topic })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate(quotePopulate);

    const response = {
      quotes,
      totalQuotes,
      totalPages: Math.ceil(totalQuotes / limit) || 1,
      currentPage: page,
    };

    setCached(cacheKey, response, 5 * 60 * 1000);

    return res.json(response);

  } catch (err: any) {
    return res.status(500).json({ message: err.message });
  }
};