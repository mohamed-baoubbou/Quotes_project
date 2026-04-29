import { Request, Response } from "express";
import generateQuoteExplanation from "../../utils/generateQuoteExplanation";

export const getQuoteExplanation = async (req: Request, res: Response): Promise<any> => {
  const quote = req.query.quote as string;
  const author = (req.query.author as string) || "Unknown";

  if (!quote || quote.trim() === "") {
    return res.status(400).json({
      error: "Quote is missing",
      description: "Please provide a quote in query param: ?quote=...",
      field: "quote",
      status: "missing",
    });
  }

  try {
    const explanation = await generateQuoteExplanation(quote, author);

    return res.json({
      quote,
      author,
      explanation,
      aiGenerated: true,
    });

  } catch (err: any) {
    console.error("getQuoteExplanation error:", err);
    return res.status(500).json({ error: "AI service error" });
  }
};