import express, { Request, Response } from "express";
import mongoose from "mongoose";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import fs from "fs";
import { fileURLToPath, pathToFileURL } from "url";
import cron from "node-cron";
import connectDB from "../../database/config/db.js";
import serverPower from "./serverPower.ts";
import authRoutes from "./routes/auth2.ts"
import quotesRoutes from "./routes/quotes.ts"
import quoteRoutes from "./routes/quote.ts"
import quote_explainRoutes from "./routes/quoteExplanation.ts"
import authorRoutes from "./routes/author.ts"
import authorBioRoutes from "./routes/authorBio.ts"
import dailyQuoteRoutes from "./routes/dailyQuote.ts"
import userRoutes from "./routes/users.ts"
import notificationRoutes from "./routes/notification.ts"
import commentsRoutes from "./routes/comments.ts"
import adminRoutes from "./routes/admin.ts"

// Database and utilities
import { getTodayDate, generateDailyQuotes } from "./utils/DailyQuotesGenerator.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

const app = express();

// ============================================
// Middleware Setup
// ============================================
app.use(cors());
app.use(express.json());
app.use("/uploads", express.static(path.join(__dirname, "../uploads")));

app.use("/api/auth", authRoutes);
// Quote routes
app.use("/api/quote", quoteRoutes);
app.use("/api/quote-explanation", quote_explainRoutes);
app.use("/api/quotes", quotesRoutes);
// Author routes
app.use("/api/author", authorRoutes);
app.use("/api/author-bio", authorBioRoutes);
// Daily Quote routes
app.use("/api/daily-quotes", dailyQuoteRoutes);
// User routes
app.use("/api/users", userRoutes);
// Notification routes
app.use("/api/notification", notificationRoutes);
app.use("/api/comments", commentsRoutes);
// Admin routes
app.use("/api/admin", adminRoutes);


async function bootstrap() {
  try {
    await connectDB();      // 🔌 DB
    serverPower(app);       // 🚀 Server + Socket
  } catch (err) {
    console.error("❌ Failed to start server:", err);
    process.exit(1);
  }
}

bootstrap();

cron.schedule("0 0 * * *", async () => {
  const today = getTodayDate();
  console.log(`[Cron] Midnight triggered. Generating quotes for ${today}...`);
  await generateDailyQuotes(today);
});

// Generate quotes for today on startup
generateDailyQuotes(getTodayDate());

// ============================================
// Health Check Endpoint
// ============================================
app.get("/api/health", (req: Request, res: Response) => {
  res.json({ status: "✅ Server is running", timestamp: new Date().toISOString() });
});

// ============================================
// Error Handling
// ============================================
app.use((err: any, req: Request, res: Response, next: any) => {
  console.error("Unhandled error:", err);
  res.status(500).json({ message: "Internal server error", error: err.message });
});

export default app;