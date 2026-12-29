import "server-only";
import mongoose from "mongoose";
import { env } from "@/lib/env";

const cache = globalThis as unknown as { _db?: Promise<typeof mongoose> };

export function db() {
  cache._db ??= mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 8000 }).catch((error) => {
    cache._db = undefined;
    throw error;
  });
  return cache._db;
}
