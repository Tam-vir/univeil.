import mongoose from "mongoose";
import { env } from "./env";

mongoose.set("strictQuery", true);

export async function connectDatabase() {
  console.info("Connecting to MongoDB...", process.env.MONGODB_URI);
  await mongoose.connect(process.env.MONGODB_URI || env.MONGODB_URI, {
    autoIndex: env.NODE_ENV !== "production",
    serverSelectionTimeoutMS: 5_000,
  });
  console.info("Connected to MongoDB");
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    console.info("Disconnected from MongoDB");
  }
}

export function isDatabaseReady() {
  return mongoose.connection.readyState === 1;
}
