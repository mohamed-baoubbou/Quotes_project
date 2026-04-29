import express from "express";
import { getQuoteExplanation } from "../controllers/Quotes/quoteExplanationController";

const router = express.Router();

router.get("/quote-explanation", getQuoteExplanation);

export default router;