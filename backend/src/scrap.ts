import axios from "axios";
import * as cheerio from "cheerio";
import mongoose from "mongoose";
import Quote from "../../database/models/Quote.js";
import cron from "node-cron";
import User from "../../database/models/Users.js";
import notification from "../../database/models/notification.js";
import { io } from "socket.io-client";

// Connect to Socket.IO server for dispatching notifications
const socket = io("http://localhost:5000");

const MONGODB_URI = "mongodb://127.0.0.1:27017/Quotes";

function extractQuoteFields($: cheerio.CheerioAPI, el: any): { quote: string; actor: string; quoteAvatar: string | null; tags: string[] } {
  const $text = $(el).find(".quoteText");

  // 1️⃣ Extract actor & avatar BEFORE removing child elements
  const actor = $text.find(".authorOrTitle").first().text().trim();
  const quoteAvatar: string | null = $(el).find("img").attr("src") || null;

  // 2️⃣ Remove spans/scripts so they don't pollute the quote text
  $text.find("span, script").remove();

  // 3️⃣ Extract clean quote text
  const fullText = $text.text().trim();
  const quote = fullText
    .replace(/^["\u201C]|["\u201D]$/g, "")
    .replace(/―.*|--.*/, "")
    .trim();

  // 4️⃣ Extract tags
  const tags: string[] = [];
  $(el)
    .find(".quoteFooter .greyText a")
    .each((_: number, t: any) => { tags.push($(t).text().trim()); });

  return { quote, actor, quoteAvatar, tags };
}

/* ===============================
   SEND NOTIFICATIONS HELPER
================================ */
async function sendNotificationsForNewQuote(newQuote: any, source: { type: string }): Promise<void> {
  try {
    // 🔔 Get all users
    const users = await User.find({}, "_id");

    // 🔔 Prepare notifications
    let message: string | undefined;
    if (source.type === "random") {
      message = `🆕 New quote by ${newQuote.actor}`;
    } else if (source.type === "tag") {
      message = ` New quote by ${newQuote.actor} `;
    }

    const notifications = users.map((u) => ({
      receiver: u._id,
      sender: null, // system
      type: "new_quote",
      quoteId: newQuote._id,
      message: message,
    }));

    // 💾 Save to DB
    const createdNotifs = await notification.insertMany(notifications);

    // 📡 Real-time socket dispatch
    createdNotifs.forEach((notif) => {
      socket.emit("dispatch-notification", notif);
    });

    console.log(`🔔 Sent ${createdNotifs.length} notifications for new quote by ${newQuote.actor}`);
  } catch (err: any) {
    console.error(`❌ Error sending notifications:`, err.message);
  }
}

/* ===============================
   1️⃣ SCRAPE RANDOM PAGE
================================ */
async function scrape_random_page(pageNumber: number): Promise<boolean> {
  const url = `https://www.goodreads.com/quotes?page=${pageNumber}`;
  console.log(`🎲 Random | page ${pageNumber}`);

  try {
    const res = await axios.get(url, {
      headers: { "User-Agent": "Mozilla/5.0" },
    });

    const $ = cheerio.load(res.data);
    const quotesOnPage = $(".quote").toArray();

    if (quotesOnPage.length === 0) return false;

    for (const el of quotesOnPage) {
      const { quote, actor, quoteAvatar, tags } = extractQuoteFields($, el);

      if (!quote || quote.length < 5) continue;

      const sourceObj = { type: "random", page: pageNumber };

      const exists = await Quote.findOne({ quote });

      // 1️⃣ ماكايناش → create
      if (!exists) {
        const newQuote = await Quote.create({
          quote,
          actor,
          quoteAvatar,
          tags,
          sources: [sourceObj],

          // defaults
          likedBy: [],
          comments: [],
          explanation: null,
        });

        // 🔔 Send notifications
        await sendNotificationsForNewQuote(newQuote, sourceObj);

        continue;
      }

      // 2️⃣ كاينة → شوف واش نفس source موجود
      const hasSameSource = exists.sources.some(
        (s) => s.type === "random" && s.page === pageNumber
      );

      // نفس source → دوز
      if (hasSameSource) {
        continue;
      }

      // 3️⃣ source مختلف → زيدو
      await Quote.updateOne(
        { _id: exists._id },
        {
          $addToSet: {
            sources: sourceObj,
          },
        }
      );
    }

    return true;
  } catch (err: any) {
    console.error(`❌ Error on random page ${pageNumber}:`, err.message);
    return false;
  }
}

async function getAllTagsFromDB(): Promise<string[]> {
  const tags = await Quote.distinct("tags");
  console.log(`🏷️ Found ${tags.length} unique tags in DB`);
  return tags;
}

/* ===============================
   2️⃣ SCRAPE BY TAG
================================ */
async function scrape_by_tag(tagName: string): Promise<void> {
  console.log(`🏷️ Starting tag: "${tagName}"`);

  for (let page = 1; page <= 100; page++) {
    const url =
      page === 1
        ? `https://www.goodreads.com/quotes/tag/${tagName}`
        : `https://www.goodreads.com/quotes/tag/${tagName}?page=${page}`;

    console.log(`📄 ${tagName} | page ${page}`);

    try {
      const res = await axios.get(url, {
        headers: { "User-Agent": "Mozilla/5.0" },
      });

      const $ = cheerio.load(res.data);
      const quotesOnPage = $(".quote").toArray();

      if (quotesOnPage.length === 0) {
        console.log(`✅ End of pages for tag "${tagName}"`);
        break;
      }

      for (const el of quotesOnPage) {
        const { quote, actor, quoteAvatar, tags } = extractQuoteFields($, el);

        if (!quote || quote.length < 5) continue;

        const exists = await Quote.findOne({ quote });
        const sourceObj = { type: "tag", tag: tagName, page };

        if (exists) {
          const hasSource = exists.sources.some(
            (s) => s.type === "tag" && s.tag === tagName && s.page === page
          );

          if (hasSource) {
            continue;
          }

          await Quote.updateOne(
            { _id: exists._id },
            {
              $addToSet: {
                sources: sourceObj,
              },
            }
          );
        } else {
          // 1️⃣ Create new quote
          const newQuote = await Quote.create({
            quote,
            actor,
            quoteAvatar,
            tags,
            sources: [sourceObj],

            // defaults
            likedBy: [],
            comments: [],
            explanation: null,
          });

          // 2️⃣ Send notifications
          await sendNotificationsForNewQuote(newQuote, sourceObj);
        }
      }

      // await sleep(1500);
    } catch (err: any) {
      console.error(`❌ Error on tag "${tagName}" page ${page}:`, err.message);
      break;
    }
  }

  console.log(`🏁 Finished tag "${tagName}"`);
}

/* ===============================
   🚀 MAIN
================================ */
async function main(): Promise<void> {
  try {
    console.log("🔌 Connecting to MongoDB...");
    await mongoose.connect(MONGODB_URI);
    console.log("✅ MongoDB connected");

    // 1️⃣ Scrape random pages 1–100
    console.log("🚀 Starting Random Quotes Scrape (Pages 1–100)");
    for (let i = 1; i <= 100; i++) {
      const success = await scrape_random_page(i);
      if (!success) {
        console.log(`⚠️ No quotes found on page ${i}, stopping random scrape.`);
        break;
      }
      // await sleep(1500);
    }

    // 2️⃣ Get all tags currently in DB
    const tags = await getAllTagsFromDB();

    // 3️⃣ Scrape by tag
    for (const tag of tags) {
      await scrape_by_tag(tag);
      // await sleep(1500);
    }

    console.log("🎉 ALL SCRAPING TASKS COMPLETED");
  } catch (err) {
    console.error("❌ CRITICAL ERROR:", err);
  } finally {
    await mongoose.disconnect();
    console.log("👋 MongoDB disconnected");
  }
}

cron.schedule("39 12 * * 3", () => {
  main();
});