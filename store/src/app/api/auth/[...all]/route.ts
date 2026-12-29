import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/server/auth";
import { ensureSeed } from "@/server/seed";

async function handler(request: Request) {
  await ensureSeed();
  return auth().handler(request);
}
export const { GET, POST } = toNextJsHandler(handler);
