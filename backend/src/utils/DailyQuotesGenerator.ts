/**
 * Daily Quote Generator Utility
 * Handles automatic daily quote generation and related utilities
 */

import DailyQuote from "../../../database/models/DailyQuote.ts";
import Quote from "../../../database/models/Quote.ts";

/**
 * Get today's date in YYYY-MM-DD format
 */
export function getTodayDate() {
  return new Date().toISOString().split("T")[0];
}

/**
 * Generate 8 daily quotes for a specific date
 * - Checks if quotes already exist
 * - Fills missing positions with random quotes
 * - Assigns topics to quotes
 */
export async function generateDailyQuotes(dateString: any) {
  try {
    const existingCount = await DailyQuote.countDocuments({ date: dateString });

    if (existingCount >= 8) {
      console.log(`[Cron] ${dateString} already has ${existingCount} quotes. Skipping.`);
      return;
    }

    console.log(`[Cron] Generating strictly 8 quotes for ${dateString}...`);

    const existing = await DailyQuote.find({ date: dateString }).select("position");
    const existingPositions = new Set(existing.map((q) => q.position));

    const missing = [1, 2, 3, 4, 5, 6, 7, 8].filter(
      (p) => !existingPositions.has(p)
    );

    const topics = ["motivation", "life", "success", "love", "wisdom"];

    const pool = await Quote.aggregate([
      { $sample: { size: missing.length } }
    ]);

    const docs = missing.map((pos, i) => {
      const rq = pool[i] || {};

      return {
        text: rq.quote || "No quote available",
        author: rq.actor || "Unknown",
        authorAvatar: rq.quoteAvatar || null,
        date: dateString,
        topic: topics[Math.floor(Math.random() * topics.length)],
        position: pos,
        language: rq.language || "en",
        isActive: true,
      };
    });

    await DailyQuote.insertMany(docs, { ordered: false });

    console.log(
      `[Cron] Successfully generated ${docs.length} quotes for ${dateString}.`
    );
  } catch (err) {
    console.error(
      `[Cron] Error generating daily quotes for ${dateString}:`,
      err
    );
  }
}

export default {
  getTodayDate,
  generateDailyQuotes,
};