import "server-only";
import { randomBytes, randomInt } from "node:crypto";
import { env } from "@/lib/env";
import { formatMoney } from "@/lib/money";
import type { Address, CartItem } from "@/lib/types";
import { db } from "./db";
import { sendEmail } from "./email";
import { HttpError } from "./http";
import { Cart, Discount, Order, Product, WebhookEvent } from "./models";
import { activeProvider, type PaymentEvent } from "./payments";
import { quote } from "./quote";

export type OrderDoc = InstanceType<typeof Order>;

export async function placeOrder(input: { items: CartItem[]; code: string; email: string; name: string; address: Address; userId: string | null }) {
  const provider = activeProvider();
  if (!provider.configured) throw new HttpError(503, "Payments are not set up yet. Please try again later.");
  const q = await quote(input.items, input.code, input.address.country);
  if (!q.lines.length) throw new HttpError(409, "Your cart is empty.");
  if (q.problems.length) throw new HttpError(409, q.problems[0]);
  if (provider.live && q.demo) throw new HttpError(409, "This shop is still showing demo prices, so live payment is switched off.");
  if (q.total <= 0) throw new HttpError(409, "There is nothing to pay on this order.");

  const order = await Order.create({
    number: `OW${randomInt(100000, 999999)}${randomInt(10, 99)}`,
    token: randomBytes(18).toString("base64url"),
    userId: input.userId, email: input.email, name: input.name, address: input.address,
    items: q.lines.map((l) => ({ productId: l.productId, name: l.name, slug: l.slug, image: l.image, sizeKey: l.sizeKey, sizeLabel: l.sizeLabel, qty: l.qty, unitPrice: l.unitPrice })),
    subtotal: q.subtotal, discount: q.discount, shipping: q.shipping, tax: q.tax, total: q.total, currency: q.currency,
    discountCode: q.discountCode, provider: provider.id, testMode: !provider.live,
  });
  const start = await provider.start(asPayment(order));
  order.providerRef = start.ref;
  await order.save();
  return { order, start };
}

export const asPayment = (o: OrderDoc) => ({
  id: String(o._id), number: o.number, token: o.token, total: o.total!, currency: o.currency!, email: o.email, providerRef: o.providerRef, paymentId: o.paymentId,
});

/** Safe to call any number of times: only the first call changes anything. */
export async function markPaid(orderId: string, paymentId: string) {
  await db();
  const order = await Order.findOneAndUpdate(
    { _id: orderId, paidAt: null },
    { $set: { paidAt: new Date(), status: "paid", paymentId } },
    { returnDocument: "after" },
  );
  if (!order) return false;

  const short: string[] = [];
  for (const item of order.items) {
    const qty = item.qty!;
    const res = await Product.updateOne(
      { _id: item.productId, sizes: { $elemMatch: { key: item.sizeKey, stock: { $gte: qty } } } },
      { $inc: { "sizes.$.stock": -qty } },
    );
    if (!res.modifiedCount) {
      short.push(`${item.name} (${item.sizeLabel})`);
      order.unfilled = [...(order.unfilled ?? []), `${item.productId}:${item.sizeKey}`] as typeof order.unfilled;
    }
  }
  if (short.length) {
    order.needsAttention = `Paid, but stock ran out for ${short.join(", ")}.`;
    await order.save();
  }
  if (order.discountCode) await Discount.updateOne({ code: order.discountCode }, { $inc: { used: 1 } });
  if (order.userId) await Cart.updateOne({ userId: order.userId }, { $set: { items: [] } });

  const lines = order.items.map((i) => `${i.qty} × ${i.name}, ${i.sizeLabel}`).join("\n");
  await sendEmail(order.email, `Order ${order.number} confirmed`,
    `Thank you, ${order.name}.\n\n${lines}\n\nTotal: ${formatMoney(order.total!, order.currency!)}\n\nTrack it here: ${env.siteUrl}/order/${order.number}?token=${order.token}`);
  if (short.length) {
    const { storeSettings } = await import("./catalog");
    const owner = (await storeSettings()).contactEmail || "owner";
    await sendEmail(owner, `Order ${order.number} is paid and needs attention`, order.needsAttention!);
  }
  return true;
}

export async function applyPaymentEvent(event: PaymentEvent) {
  await db();
  if (event.outcome === "ignore" || !event.ref) return { changed: false };
  const order = await Order.findOne({ providerRef: event.ref });
  if (!order) return { changed: false };
  if (event.outcome === "paid" && event.amount !== undefined && event.amount !== order.total) {
    await Order.updateOne({ _id: order._id }, { $set: { needsAttention: "The amount paid does not match the order total." } });
    return { changed: false };
  }
  let changed = false;
  if (event.outcome === "paid") changed = await markPaid(String(order._id), event.paymentId);
  else changed = !!(await Order.updateOne({ _id: order._id, status: "pending" }, { $set: { status: "failed" } })).modifiedCount;
  // Recorded after the work, so a retry after a crash still completes the order.
  await WebhookEvent.updateOne({ eventId: event.eventId }, { $setOnInsert: { eventId: event.eventId } }, { upsert: true });
  return { changed };
}
