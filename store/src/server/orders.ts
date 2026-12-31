import "server-only";
import { randomBytes, randomInt } from "node:crypto";
import { env } from "@/lib/env";
import { formatMoney } from "@/lib/money";
import type { Address, CartItem } from "@/lib/types";
import { db } from "./db";
import { sendEmail } from "./email";
import { HttpError } from "./http";
import { Cart, Discount, Order, Product, WebhookEvent, type OrderDoc } from "./models";
import { activeProvider, type PaymentEvent } from "./payments";
import { quote } from "./quote";

export async function placeOrder(input: { items: CartItem[]; code: string; email: string; name: string; address: Address; userId: string | null }) {
  const provider = activeProvider();
  if (!provider.configured) throw new HttpError(503, "Payments are not set up yet. Please try again later.");
  const q = await quote(input.items, input.code, input.address.country);
  if (!q.lines.length) throw new HttpError(409, "Your cart is empty.");
  if (q.problems.length) throw new HttpError(409, q.problems[0]);
  if (provider.live && q.demo) throw new HttpError(409, "This shop is still showing demo prices, so live payment is switched off.");
  if (q.total <= 0) throw new HttpError(409, "There is nothing to pay on this order.");

  const products = await Product.find({ id: { in: q.lines.map((l) => l.productId) } });
  const sku = (productId: string, key: string) => products.find((p) => p.id === productId)?.sizes.find((s) => s.key === key)?.sku;
  const order = await Order.create({
    number: `OW${randomInt(100000, 999999)}${randomInt(10, 99)}`,
    token: randomBytes(18).toString("base64url"),
    userId: input.userId, email: input.email, name: input.name, address: input.address,
    items: q.lines.map((l) => ({ productId: l.productId, name: l.name, slug: l.slug, image: l.image, sizeKey: l.sizeKey, sizeLabel: l.sizeLabel, qty: l.qty, unitPrice: l.unitPrice, sku: sku(l.productId, l.sizeKey) })),
    subtotal: q.subtotal, discount: q.discount, shipping: q.shipping, tax: q.tax, total: q.total, currency: q.currency,
    discountCode: q.discountCode, provider: provider.id, testMode: !provider.live,
  });
  const start = await provider.start(asPayment(order));
  await Order.update({ id: order.id }, { providerRef: start.ref });
  return { order, start };
}

export const asPayment = (o: OrderDoc) => ({
  id: o.id, number: o.number, token: o.token, total: o.total!, currency: o.currency!, email: o.email, providerRef: o.providerRef, paymentId: o.paymentId,
});

/** The order's history with one more line. */
export const withEvent = (o: Pick<OrderDoc, "events">, by: string, text: string) => [...o.events, { at: new Date().toISOString(), by, text }];

/** Adds or takes stock for one size. Refuses, and returns false, when there is not enough left to take. */
export async function changeStock(productId: string, sizeKey: string, by: number) {
  return !!(await Product.update({ id: productId }, (p) => {
    const size = p.sizes.find((s) => s.key === sizeKey);
    if (!size || size.stock + by < 0) return null;
    return { sizes: p.sizes.map((s) => (s === size ? { ...s, stock: s.stock + by } : s)) };
  }));
}

/** Safe to call any number of times: only the first call changes anything. */
export async function markPaid(orderId: string, paymentId: string) {
  await db();
  let order = await Order.update({ id: orderId, paidAt: null }, (o) => ({ paidAt: new Date(), status: "paid", paymentId, events: withEvent(o, "Store", `Paid ${formatMoney(o.total, o.currency)}`) }));
  if (!order) return false;

  const short: string[] = [];
  const unfilled: string[] = [];
  for (const item of order.items) {
    if (await changeStock(item.productId, item.sizeKey, -item.qty)) continue;
    short.push(`${item.name} (${item.sizeLabel})`);
    unfilled.push(`${item.productId}:${item.sizeKey}`);
  }
  if (short.length) {
    order = (await Order.update({ id: order.id }, { unfilled, needsAttention: `Paid, but stock ran out for ${short.join(", ")}.` })) ?? order;
  }
  if (order.discountCode) await Discount.update({ code: order.discountCode }, (d) => ({ used: d.used + 1 }));
  if (order.userId) await Cart.update({ userId: order.userId }, { items: [] });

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
    await Order.update({ id: order.id }, { needsAttention: "The amount paid does not match the order total." });
    return { changed: false };
  }
  let changed = false;
  if (event.outcome === "paid") changed = await markPaid(order.id, event.paymentId);
  else changed = !!(await Order.update({ id: order.id, status: "pending" }, { status: "failed" }));
  // Recorded after the work, so a retry after a crash still completes the order.
  await WebhookEvent.createIfNew({ eventId: event.eventId });
  return { changed };
}
