import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import Razorpay from "razorpay";
import Stripe from "stripe";
import { authSecret, env, testPaymentsAllowed } from "@/lib/env";

export interface PaymentOrder { id: string; number: string; token: string; total: number; currency: string; email: string; providerRef?: string | null; paymentId?: string | null }
export type StartResult =
  | { kind: "redirect"; url: string }
  | { kind: "razorpay"; keyId: string; orderId: string; amount: number; currency: string };
/** What a verified message from the provider means for one order. */
export interface PaymentEvent { eventId: string; ref: string; paymentId: string; outcome: "paid" | "failed" | "ignore"; amount?: number }

export interface PaymentProvider {
  id: "test" | "razorpay" | "stripe";
  live: boolean;
  configured: boolean;
  start(order: PaymentOrder): Promise<StartResult & { ref: string }>;
  /** Reads a webhook from its raw body. Returns null when the signature is wrong. */
  webhook(rawBody: string, headers: Headers): PaymentEvent | null;
  /** Checks what the browser brought back from the payment window. */
  confirm(order: PaymentOrder, data: Record<string, string>): Promise<PaymentEvent | null>;
  /** Gives back part or all of the money. */
  refund(order: PaymentOrder, amount: number): Promise<void>;
}

export const hmac = (secret: string, data: string) => createHmac("sha256", secret).update(data).digest("hex");
export function sameSignature(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
const parse = (raw: string) => { try { return JSON.parse(raw); } catch { return null; } };

export const razorpaySignatureOk = (secret: string, orderId: string, paymentId: string, signature: string) =>
  !!secret && sameSignature(hmac(secret, `${orderId}|${paymentId}`), signature);

export function razorpayEvent(secret: string, raw: string, headers: Headers): PaymentEvent | null {
  if (!secret || !sameSignature(hmac(secret, raw), headers.get("x-razorpay-signature") || "")) return null;
  const e = parse(raw);
  const payment = e?.payload?.payment?.entity;
  const outcome = e?.event === "payment.captured" || e?.event === "order.paid" ? "paid" : e?.event === "payment.failed" ? "failed" : "ignore";
  return { eventId: headers.get("x-razorpay-event-id") || hmac(secret, raw), ref: payment?.order_id ?? "", paymentId: payment?.id ?? "", outcome, amount: payment?.amount };
}

const razorpayClient = () => new Razorpay({ key_id: env.razorpay.keyId, key_secret: env.razorpay.keySecret });

const razorpay: PaymentProvider = {
  id: "razorpay",
  live: env.razorpay.keyId.startsWith("rzp_live_"),
  configured: !!(env.razorpay.keyId && env.razorpay.keySecret),
  async start(order) {
    const created = await razorpayClient().orders.create({ amount: order.total, currency: order.currency, receipt: order.number, payment_capture: true });
    return { kind: "razorpay", keyId: env.razorpay.keyId, orderId: created.id, amount: order.total, currency: order.currency, ref: created.id };
  },
  webhook: (raw, headers) => razorpayEvent(env.razorpay.webhookSecret, raw, headers),
  async confirm(order, d) {
    if (d.razorpay_order_id !== order.providerRef || !razorpaySignatureOk(env.razorpay.keySecret, d.razorpay_order_id, d.razorpay_payment_id, d.razorpay_signature || "")) return null;
    return { eventId: `confirm:${d.razorpay_payment_id}`, ref: d.razorpay_order_id, paymentId: d.razorpay_payment_id, outcome: "paid", amount: order.total };
  },
  async refund(order, amount) { await razorpayClient().payments.refund(order.paymentId!, { amount }); },
};

const stripeClient = () => new Stripe(env.stripe.secretKey);
export function stripeEvent(secret: string, raw: string, headers: Headers): PaymentEvent | null {
  if (!secret) return null;
  let e: Stripe.Event;
  try { e = new Stripe("sk_test_offline").webhooks.constructEvent(raw, headers.get("stripe-signature") || "", secret); } catch { return null; }
  const s = e.data.object as Stripe.Checkout.Session;
  const paid = (e.type === "checkout.session.completed" && s.payment_status === "paid") || e.type === "checkout.session.async_payment_succeeded";
  const failed = e.type === "checkout.session.expired" || e.type === "checkout.session.async_payment_failed";
  return { eventId: e.id, ref: s.id, paymentId: String(s.payment_intent ?? ""), outcome: paid ? "paid" : failed ? "failed" : "ignore", amount: s.amount_total ?? undefined };
}

const stripe: PaymentProvider = {
  id: "stripe",
  live: env.stripe.secretKey.startsWith("sk_live_"),
  configured: !!env.stripe.secretKey,
  async start(order) {
    const session = await stripeClient().checkout.sessions.create({
      mode: "payment",
      customer_email: order.email,
      client_reference_id: order.number,
      line_items: [{ quantity: 1, price_data: { currency: order.currency.toLowerCase(), unit_amount: order.total, product_data: { name: `ØWAVEOR order ${order.number}` } } }],
      success_url: `${env.siteUrl}/order/${order.number}?token=${order.token}&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${env.siteUrl}/checkout?cancelled=1`,
    });
    return { kind: "redirect", url: session.url!, ref: session.id };
  },
  webhook: (raw, headers) => stripeEvent(env.stripe.webhookSecret, raw, headers),
  async confirm(order, d) {
    if (!d.session_id || d.session_id !== order.providerRef) return null;
    const s = await stripeClient().checkout.sessions.retrieve(d.session_id);
    if (s.payment_status !== "paid") return null;
    return { eventId: `confirm:${s.id}`, ref: s.id, paymentId: String(s.payment_intent ?? ""), outcome: "paid", amount: s.amount_total ?? undefined };
  },
  async refund(order, amount) { await stripeClient().refunds.create({ payment_intent: order.paymentId!, amount }); },
};

export const testWebhookSecret = () => hmac(authSecret(), "test-webhook");

const test: PaymentProvider = {
  id: "test",
  live: false,
  get configured() { return testPaymentsAllowed(); },
  async start(order) { return { kind: "redirect", url: `/checkout/test-payment?order=${order.number}&token=${order.token}`, ref: `test_${order.number}` }; },
  webhook(raw, headers) {
    if (!testPaymentsAllowed() || !sameSignature(hmac(testWebhookSecret(), raw), headers.get("x-test-signature") || "")) return null;
    const e = parse(raw);
    return e ? { eventId: String(e.eventId), ref: String(e.ref), paymentId: String(e.paymentId ?? ""), outcome: e.outcome === "paid" ? "paid" : e.outcome === "failed" ? "failed" : "ignore", amount: e.amount } : null;
  },
  async confirm() { return null; },
  async refund() {},
};

export const providers = { test, razorpay, stripe };
export const activeProvider = (): PaymentProvider => providers[env.provider] ?? test;
