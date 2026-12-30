import { createHash } from "node:crypto";
import { z } from "zod";
import { api, body, rateLimit } from "@/server/http";
import { db } from "@/server/db";
import { Subscriber } from "@/server/models";

const schema = z.object({ email: z.string().trim().toLowerCase().pipe(z.email()), source: z.string().max(200).default("") });
export const POST = api(async (request) => {
  rateLimit(request, "subscribe", 8);
  const b = await body(request, schema);
  await db();
  await Subscriber.createIfNew({ ...b, hash: createHash("sha256").update(b.email).digest("hex") });
});
