import { z } from "zod";
import { api, body, HttpError } from "@/server/http";
import { db } from "@/server/db";
import { Order } from "@/server/models";
import { providers } from "@/server/payments";
import { applyPaymentEvent, asPayment } from "@/server/orders";

const schema = z.object({ number: z.string().max(20), token: z.string().max(40), data: z.record(z.string(), z.string().max(400)) });
export const POST = api(async (request) => {
  const b = await body(request, schema);
  await db();
  const order = await Order.findOne({ number: b.number, token: b.token });
  if (!order) throw new HttpError(404, "We could not find that order.");
  const event = await providers[order.provider as keyof typeof providers].confirm(asPayment(order), b.data);
  if (!event) throw new HttpError(400, "We could not verify that payment. If you were charged, the order will update on its own.");
  await applyPaymentEvent(event);
  return { ok: true };
});
