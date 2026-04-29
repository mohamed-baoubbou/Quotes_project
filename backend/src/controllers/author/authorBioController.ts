import { Request, Response } from "express";
import generateAuthorBio from "../../utils/generateAuthorBio";

export const getAuthorBio = async (req: Request, res: Response): Promise<any> => {

  const authorName = decodeURIComponent(req.params.name as string);

  if (!authorName || authorName.trim() === "") {
    return res.status(400).json({
      error: "Author name is missing",
      description:
        "Please provide an author name in the URL. Example: /api/author-bio/Albert%20Einstein",
      field: "name",
      status: "missing",
    });
  }

  try {
    const bio = await generateAuthorBio(authorName);

    return res.json({
      author: authorName,
      bio,
      aiGenerated: true,
    });
  } catch (err: any) {
    console.error("getAuthorBio error:", err);
    return res.status(500).json({ error: "AI service error" });
  }
};