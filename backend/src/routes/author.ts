import express from "express";
import {
  getAuthor,
  ensureAuthorBio,
  saveAuthorBio,
} from "../controllers/author/authorController";

const router = express.Router();

router.get("/:name_author", getAuthor);

router.post("/:name_author/ensure-bio", ensureAuthorBio);

router.post("/:name_author/bio", saveAuthorBio);

export default router;