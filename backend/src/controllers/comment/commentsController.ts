import { Request, Response } from "express";
import Quote from "../../../../database/models/Quote";
import clearCachesForQuote from "../../services/cach/cleatcashQuotes";
import { quotePopulate } from "../../services/quotePopulate";

// DELETE COMMENT (ADMIN)
export const deleteComment = async (req: Request, res: Response): Promise<any> => {
  try {
    const commentId = req.params.id;

    const quote = await Quote.findOne({ "comments._id": commentId });

    if (!quote) {
      return res.status(404).json({ message: "Comment not found" });
    }

    quote.comments.pull(commentId);
    await quote.save();

    const updatedQuote = await Quote.findById(quote._id).populate(quotePopulate);

    // realtime update
    req.app.get("io")
      .to(`quote-${quote._id.toString()}`)
      .emit("comment-deleted", {
        quoteId: quote._id.toString(),
        commentId,
      });

    // clear cache
    clearCachesForQuote(updatedQuote);

    return res.json(updatedQuote);

  } catch (err: any) {
    console.error("deleteComment error:", err.message);
    return res.status(500).json({ message: "Server error deleting comment" });
  }
};