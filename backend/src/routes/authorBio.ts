import express from "express";
import { getAuthorBio } from "../controllers/author/authorBioController";

const router = express.Router();

router.get("/author-bio/:name", getAuthorBio);

export default router;