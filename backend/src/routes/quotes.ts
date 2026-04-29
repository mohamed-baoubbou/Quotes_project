import express from "express";
import {
  getRandomQuotes,
  getRandomSourceQuotes,
  getBestQuotes,
  getQuotesByAuthor,
  getAuthors,
  getTopics,
  getBestAuthors,
  getCategories,
  getQuotesByTopic,
  getLatestQuotes,
} from "../controllers/descovery/quotesController";

const router = express.Router();

router.get("/", getLatestQuotes);

router.get("/random", getRandomQuotes);
router.get("/sources/random", getRandomSourceQuotes);
router.get("/best", getBestQuotes);

router.get("/author", getQuotesByAuthor);
router.get("/authors", getAuthors);
router.get("/topics", getTopics);

router.get("/best_authors", getBestAuthors);
router.get("/categories", getCategories);

router.get("/topic/:name_topic", getQuotesByTopic);

export default router;