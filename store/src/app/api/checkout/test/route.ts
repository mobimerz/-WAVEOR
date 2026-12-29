import { z } from "zod";
import { api, body, HttpError } from "@/server/http";
import { testPaymentsAllowed } from "@/lib/env";
import { db } from "@/server/db";
import { Order } from "@/server/models";
import { applyPaymentEvent } from "@/server/orders";

const schema = z.object({ number: z.string().max(20), token: z.string().max(40), action: z.enum(["succeed", "fail", "cancel"]) });
export const POST = api(async (request) => {
  if (!testPaymentsAllowed(request.headers.get("host"))) throw new HttpError(404, "Not found.");
  const b = await body(request, schema);
  await db();
  const order = await Order.findOne({ number: b.number, token: b.token, provider: "test" });
  if (!order) throw new HttpError(404, "We could not find that order.");
  if (b.action === "cancel") await Order.updateOne({ _id: order._id, status: "pending" }, { $set: { status: "cancelled" } });
  else await applyPaymentEvent({ eventId: `test:${order.number}:${b.action}`, ref: order.providerRef!, paymentId: `testpay_${order.number}`, outcome: b.action === "succeed" ? "paid" : "failed" });
  return { ok: true };
});
