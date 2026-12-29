import { z } from "zod";
import { api, body, HttpError, rateLimit } from "@/server/http";
import { db } from "@/server/db";
import { Order } from "@/server/models";

const schema = z.object({ number: z.string().trim().toUpperCase().max(20), email: z.string().trim().toLowerCase().max(200) });
export const POST = api(async (request) => {
  rateLimit(request, "track", 12);
  const b = await body(request, schema);
  await db();
  const order = await Order.findOne({ number: b.number, email: b.email }).lean();
  if (!order) throw new HttpError(404, "No order matches that number and email.");
  return { url: `/order/${order.number}?token=${order.token}` };
});
