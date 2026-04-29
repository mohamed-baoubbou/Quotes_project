// config/db.ts
import mongoose from "mongoose";
import Quote from "../models/Quote.ts";

const MONGODB_URI =
  process.env.MONGODB_URI || "mongodb://localhost:27017/Quotes";

const connectDB = async () => {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log("Connected to MongoDB (Quotes) ✅");

    // indexes
    mongoose.connection.once("open", async () => {
      try {


        await Quote.collection.createIndex({ actor: 1 });
        await Quote.collection.createIndex({ tags: 1 });
        await Quote.collection.createIndex({ createdAt: -1 });
        await Quote.collection.createIndex({ likedBy: 1 });
        await Quote.collection.createIndex({ actor: 1, createdAt: -1 });
        await Quote.collection.createIndex({ tags: 1, createdAt: -1 });

        console.log("✅ MongoDB indexes ensured");
      } catch (e: any) {
        console.warn("⚠️ Index creation warning:", e.message);
      }
    });
  } catch (error) {
    console.error("MongoDB connection error ❌:", error);
    process.exit(1);
  }
};

export default connectDB;