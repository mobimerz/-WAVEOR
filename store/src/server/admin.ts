import "server-only";
import mongoose from "mongoose";
import { z } from "zod";
import { countryName } from "@/lib/countries";
import { env } from "@/lib/env";
import { uniqueSlug } from "@/lib/id";
import { formatMoney, toMinor } from "@/lib/money";
import { ALL_SIZES, CATEGORIES } from "@/lib/types";
import { getSite, storeSettings } from "./catalog";
import { db } from "./db";
import { sendEmail } from "./email";
import { HttpError } from "./http";
import { Discount, Email, Order, Product, StoreSettings, Subscriber } from "./models";
import { activeProvider, providers } from "./payments";
import { asPayment } from "./orders";
import { ensureSeed } from "./seed";

const ready = async () => { await db(); await ensureSeed(); };
const oid = (id: string) => { if (!/^[a-f0-9]{24}$/.test(id)) throw new HttpError(404, "That no longer exists."); return id; };
const money = (value: string, label: string) => {
  const n = toMinor(value, env.currency);
  if (value.trim() === "" || n === null) throw new HttpError(422, `${label}: enter a number, such as 25 or 25.50.`);
  return n;
};

export const STATUS_LABEL: Record<string, string> = {
  pending: "Not paid", paid: "New", packed: "Packed", shipped: "Shipped", delivered: "Delivered",
  refunded: "Refunded", cancelled: "Cancelled", failed: "Payment failed",
};

/* ---------- Dashboard ---------- */

export async function waitingOrders() {
  await ready();
  return Order.countDocuments({ status: { $in: ["paid", "packed"] } });
}

export async function dashboard() {
  await ready();
  const settings = await storeSettings();
  const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
  const [toHandle, today, products, demo, site] = await Promise.all([
    Order.find({ paidAt: { $ne: null }, $or: [{ status: { $in: ["paid", "packed"] } }, { needsAttention: { $ne: "" }, status: { $ne: "refunded" } }] }).sort({ paidAt: 1 }).limit(50).lean(),
    Order.find({ paidAt: { $gte: midnight }, status: { $ne: "refunded" } }, { total: 1 }).lean(),
    Product.find({ status: "published" }).lean(),
    Product.countDocuments({ demoPrice: true, status: "published" }),
    getSite("published"),
  ]);
  const from = new Date(midnight); from.setDate(from.getDate() - 6);
  const paid = await Order.find({ paidAt: { $gte: from }, status: { $ne: "refunded" } }, { total: 1, paidAt: 1 }).lean();
  const week = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(from); day.setDate(day.getDate() + i);
    const value = paid.filter((o) => o.paidAt!.toDateString() === day.toDateString()).reduce((n, o) => n + (o.total ?? 0), 0);
    return { day: day.toLocaleDateString("en", { weekday: "short" }), value, text: formatMoney(value, env.currency) };
  });
  const low = products.flatMap((p) => p.sizes
    .filter((s) => (s.stock ?? 0) <= settings.lowStock)
    .map((s) => ({ id: String(p._id), name: p.name, size: `${s.group} ${s.label}`, stock: s.stock ?? 0 })))
    .sort((a, b) => a.stock - b.stock);

  const provider = activeProvider();
  const blanks = site.data.pages.filter((p) => p.sections.some((s) => s.blocks.some((b) => /\[[^\]<>"]{2,60}\]/.test(String(b.props.html ?? b.props.body ?? "")))));
  const todo: { text: string; href: string }[] = [];
  if (demo) todo.push({ text: `${demo} ${demo === 1 ? "product still has a demo price" : "products still have demo prices"}. Live payments stay off until you set real prices.`, href: "/admin/products" });
  if (!provider.live) todo.push({ text: "Payments are in test mode. No real money can be taken yet.", href: "/admin/settings" });
  if (!env.resendKey || !env.emailFrom) todo.push({ text: "Email sending is not set up. Messages are kept here but not delivered.", href: "/admin/settings" });
  if (!settings.contactEmail) todo.push({ text: "Add a contact email so order alerts reach you.", href: "/admin/settings" });
  if (!settings.businessCountry) todo.push({ text: "Choose the country your business is in.", href: "/admin/settings" });
  if (settings.shippingRates.every((r) => !r.amount)) todo.push({ text: "Shipping is free everywhere. Check that this is what you want.", href: "/admin/settings" });
  if (blanks.length) todo.push({ text: `Fill in the [blanks] on: ${blanks.map((p) => p.title).join(", ")}.`, href: "/admin/site" });

  return {
    week, weekTotal: formatMoney(week.reduce((n, d) => n + d.value, 0), env.currency), productCount: products.length,
    toHandle: toHandle.map(orderRow),
    salesToday: formatMoney(today.reduce((n, o) => n + (o.total ?? 0), 0), env.currency),
    ordersToday: today.length,
    low: low.slice(0, 12), lowCount: low.length, todo,
  };
}

/* ---------- Products ---------- */

const imageUrl = z.string().max(600).regex(/^(\/(seed|media)\/[\w.-]+|https:\/\/[\w-]+\.public\.blob\.vercel-storage\.com\/[^\s"'<>]+)$/, "Upload the picture here.");
export const productInput = z.object({
  name: z.string().trim().min(1, "Give the product a name.").max(120),
  category: z.enum(CATEGORIES as [string, ...string[]]),
  description: z.string().trim().max(4000),
  price: z.string().max(20),
  compareAt: z.string().max(20),
  realPrice: z.boolean(),
  images: z.array(z.object({ url: imageUrl, alt: z.string().trim().max(300), role: z.enum(["front", "back", "detail"]) })).max(20),
  sizes: z.array(z.object({ key: z.enum(ALL_SIZES.map((s) => s.key) as [string, ...string[]]), stock: z.number().int("Stock is a whole number.").min(0).max(100000) })).max(ALL_SIZES.length),
  collections: z.string().max(300),
  status: z.enum(["draft", "published"]),
  releaseAt: z.iso.datetime().nullable(),
  /** When the form was opened, to notice a sale or another edit made meanwhile. */
  updatedAt: z.string().max(40).optional(),
});

export async function saveProduct(input: z.infer<typeof productInput>, id?: string) {
  await ready();
  const price = money(input.price, "Price");
  const compareAt = input.compareAt.trim() ? money(input.compareAt, "Old price") : null;
  if (compareAt !== null && compareAt <= price) throw new HttpError(422, "The old price must be higher than the price, or left empty.");
  if (input.status === "published") {
    if (price <= 0) throw new HttpError(422, "Set a price above zero before publishing.");
    if (!input.images.length) throw new HttpError(422, "Add at least one photo before publishing.");
    if (!input.sizes.length) throw new HttpError(422, "Choose at least one size before publishing.");
  }
  const sizes = ALL_SIZES.flatMap((s) => { const found = input.sizes.find((x) => x.key === s.key); return found ? [{ ...s, stock: found.stock }] : []; });
  const data = {
    name: input.name, category: input.category, description: input.description, price, compareAt, sizes,
    images: input.images.map((i) => ({ ...i, alt: i.alt || input.name })),
    collections: [...new Set(input.collections.split(",").map((c) => c.trim().toLowerCase()).filter(Boolean))],
    status: input.status, releaseAt: input.releaseAt ? new Date(input.releaseAt) : null,
  };
  if (!id) {
    const taken = new Set((await Product.find({}, { slug: 1 }).lean()).map((p) => p.slug));
    const made = await Product.create({ ...data, slug: uniqueSlug(input.name, taken), demoPrice: false, sort: -Math.floor(Date.now() / 1000) });
    return String(made._id);
  }
  const current = await Product.findById(oid(id));
  if (!current) throw new HttpError(404, "That product was deleted.");
  // A demo price stops being one only when the owner changes it or says it is real.
  const demoPrice = current.demoPrice && price === current.price && !input.realPrice;
  const done = await Product.updateOne({ _id: id, updatedAt: input.updatedAt ? new Date(input.updatedAt) : current.get("updatedAt") }, { $set: { ...data, demoPrice } });
  if (!done.matchedCount) throw new HttpError(409, "This product changed while you were editing (a sale or another person). Reload the page and try again.");
  return id;
}

export async function duplicateProduct(id: string) {
  await ready();
  const from = await Product.findById(oid(id)).lean();
  if (!from) throw new HttpError(404, "That product was deleted.");
  const taken = new Set((await Product.find({}, { slug: 1 }).lean()).map((p) => p.slug));
  const { name, category, description, price, compareAt, demoPrice, images, collections } = from;
  const made = await Product.create({
    name: `${name} copy`, slug: uniqueSlug(`${name} copy`, taken), category, description, price, compareAt, demoPrice, images, collections,
    sizes: from.sizes.map((s) => ({ key: s.key, group: s.group, label: s.label, stock: 0 })), status: "draft", sort: from.sort,
  });
  return String(made._id);
}

export async function deleteProduct(id: string) {
  await ready();
  await Product.deleteOne({ _id: oid(id) });
}

export async function listProducts() {
  await ready();
  const settings = await storeSettings();
  return (await Product.find().sort({ sort: 1, createdAt: -1 }).lean()).map((p) => ({
    id: String(p._id), name: p.name, category: p.category, image: p.images[0]?.url ?? "",
    price: formatMoney(p.price, env.currency), demo: !!p.demoPrice,
    stock: p.sizes.reduce((n, s) => n + (s.stock ?? 0), 0),
    low: p.sizes.some((s) => (s.stock ?? 0) <= settings.lowStock),
    state: p.status !== "published" ? "Draft" : p.releaseAt && p.releaseAt > new Date() ? "Scheduled" : "On sale",
  }));
}

export async function getProduct(id: string) {
  await ready();
  return /^[a-f0-9]{24}$/.test(id) ? Product.findById(id).lean() : null;
}

/* ---------- Orders ---------- */

type OrderLean = Awaited<ReturnType<typeof Order.findOne>> extends infer D ? NonNullable<D> : never;
function orderRow(o: unknown) {
  const x = o as OrderLean;
  return {
    id: String(x._id), number: x.number, name: x.name ?? "", email: x.email, status: x.status,
    label: STATUS_LABEL[x.status] ?? x.status, total: formatMoney(x.total ?? 0, x.currency ?? env.currency),
    date: (x.paidAt ?? x.get?.("createdAt") ?? (x as unknown as { createdAt: Date }).createdAt).toISOString(),
    items: x.items.reduce((n, i) => n + (i.qty ?? 0), 0), attention: x.needsAttention ?? "", test: !!x.testMode,
  };
}

export const ORDER_VIEWS = {
  handle: ["To handle", { status: { $in: ["paid", "packed"] } }],
  all: ["All paid", { paidAt: { $ne: null } }],
  shipped: ["Shipped", { status: "shipped" }],
  delivered: ["Delivered", { status: "delivered" }],
  refunded: ["Refunded", { status: "refunded" }],
  unpaid: ["Unpaid", { paidAt: null }],
} as const;

export async function listOrders(view: string, search: string) {
  await ready();
  const filter: Record<string, unknown> = { ...(ORDER_VIEWS[view as keyof typeof ORDER_VIEWS] ?? ORDER_VIEWS.handle)[1] };
  let q: Record<string, unknown> = filter;
  const term = search.trim().slice(0, 100);
  if (term) {
    const re = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    q = { $or: [{ number: re }, { email: re }, { name: re }] };
  }
  return (await Order.find(q).sort({ createdAt: -1 }).limit(200).lean()).map(orderRow);
}

export async function getOrder(id: string) {
  await ready();
  return /^[a-f0-9]{24}$/.test(id) ? Order.findById(id).lean() : null;
}

export const orderInput = z.object({
  status: z.enum(["paid", "packed", "shipped", "delivered"]).optional(),
  tracking: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(2000).optional(),
  clearAttention: z.boolean().optional(),
});

export async function updateOrder(id: string, input: z.infer<typeof orderInput>) {
  await ready();
  const order = await Order.findById(oid(id));
  if (!order) throw new HttpError(404, "That order no longer exists.");
  if (input.status && (!order.paidAt || order.status === "refunded")) throw new HttpError(409, "Only a paid order can move to packing and shipping.");
  const shippedNow = input.status === "shipped" && order.status !== "shipped";
  if (input.tracking !== undefined) order.tracking = input.tracking;
  if (input.notes !== undefined) order.notes = input.notes;
  if (input.status) order.status = input.status;
  if (input.clearAttention) order.needsAttention = "";
  await order.save();
  if (shippedNow) {
    await sendEmail(order.email, `Order ${order.number} is on its way`,
      `Hello ${order.name},\n\nYour order has been sent.${order.tracking ? `\nTracking: ${order.tracking}` : ""}\n\nSee it here: ${env.siteUrl}/order/${order.number}?token=${order.token}`);
  }
}

export async function refundOrder(id: string, restock: boolean) {
  await ready();
  // The claim stops two clicks from refunding twice.
  const order = await Order.findOneAndUpdate(
    { _id: oid(id), paidAt: { $ne: null }, status: { $ne: "refunded" }, refundStartedAt: null },
    { $set: { refundStartedAt: new Date() } }, { returnDocument: "after" },
  );
  if (!order) throw new HttpError(409, "This order cannot be refunded, or a refund is already under way.");
  const release = () => Order.updateOne({ _id: order._id }, { $set: { refundStartedAt: null } });
  const provider = providers[order.provider as keyof typeof providers];
  if (!provider || (order.provider !== "test" && (!provider.configured || provider.live === !!order.testMode))) {
    await release();
    throw new HttpError(409, "The payment keys that took this order are not connected, so it cannot be refunded from here.");
  }
  try { await provider.refund(asPayment(order)); } catch (error) {
    console.error(error);
    await release();
    throw new HttpError(502, "The payment company did not accept the refund. Nothing was changed. Check their dashboard.");
  }
  order.status = "refunded";
  order.needsAttention = "";
  await order.save();
  if (restock) {
    for (const item of order.items) {
      if (order.unfilled?.includes(`${item.productId}:${item.sizeKey}`)) continue;
      await Product.updateOne({ _id: item.productId, "sizes.key": item.sizeKey }, { $inc: { "sizes.$.stock": item.qty! } });
    }
  }
  await sendEmail(order.email, `Order ${order.number} refunded`, `Hello ${order.name},\n\nWe have refunded ${formatMoney(order.total!, order.currency!)}. It goes back the way you paid.`);
}

/** Cells that start like a formula are defused so a spreadsheet shows them as text. */
const cell = (v: unknown) => { const s = String(v ?? ""); return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; };

export async function ordersCsv() {
  await ready();
  const orders = await Order.find({ paidAt: { $ne: null } }).sort({ paidAt: -1 }).limit(10000).lean();
  const head = ["Order", "Paid on", "Status", "Name", "Email", "Items", "Total", "Currency", "Address", "Country", "Phone", "Tracking", "Test order"];
  const rows = orders.map((o) => {
    const a = (o.address ?? {}) as Record<string, string>;
    return [o.number, o.paidAt!.toISOString(), STATUS_LABEL[o.status], o.name, o.email,
      o.items.map((i) => `${i.qty} x ${i.name} (${i.sizeLabel})`).join("; "), (o.total! / 100).toFixed(2), o.currency,
      [a.line1, a.line2, a.city, a.region, a.postalCode].filter(Boolean).join(", "), countryName(a.country ?? ""), a.phone, o.tracking, o.testMode ? "yes" : "no"];
  });
  return "\uFEFF" + [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
}

/* ---------- Customers ---------- */

export async function listCustomers() {
  await ready();
  const [paid, accounts, subscribers] = await Promise.all([
    Order.aggregate<{ _id: string; name: string; orders: number; spent: number; last: Date }>([
      { $match: { paidAt: { $ne: null }, status: { $ne: "refunded" } } }, { $sort: { paidAt: 1 } },
      { $group: { _id: "$email", name: { $last: "$name" }, orders: { $sum: 1 }, spent: { $sum: "$total" }, last: { $last: "$paidAt" } } },
    ]),
    mongoose.connection.db!.collection<{ email: string; name: string; role?: string }>("user").find({ role: { $nin: ["owner", "editor"] } }).toArray(),
    Subscriber.find().sort({ createdAt: -1 }).limit(1000).lean(),
  ]);
  const people = new Map(accounts.map((u) => [u.email, { email: u.email, name: u.name, orders: 0, spent: 0, last: "", account: true }]));
  for (const p of paid) people.set(p._id, { email: p._id, name: p.name, orders: p.orders, spent: p.spent, last: p.last.toISOString(), account: people.has(p._id) });
  return {
    customers: [...people.values()].sort((a, b) => b.spent - a.spent).slice(0, 500).map((c) => ({ ...c, spent: formatMoney(c.spent, env.currency) })),
    subscribers: subscribers.map((s) => s.email),
  };
}

/* ---------- Discounts ---------- */

export const discountInput = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,30}$/, "Use 3 to 30 letters, numbers or dashes."),
  type: z.enum(["percent", "fixed"]),
  value: z.string().max(20),
  minSubtotal: z.string().max(20),
  usageLimit: z.string().regex(/^\d{0,7}$/, "Use a whole number, or leave it empty."),
  expires: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/),
});

export async function createDiscount(input: z.infer<typeof discountInput>) {
  await ready();
  await Discount.init();
  let value: number;
  if (input.type === "percent") {
    value = Number(input.value);
    if (!Number.isInteger(value) || value < 1 || value > 100) throw new HttpError(422, "A percentage is a whole number from 1 to 100.");
  } else {
    value = money(input.value, "Amount off");
    if (value <= 0) throw new HttpError(422, "The amount off must be above zero.");
  }
  if (await Discount.exists({ code: input.code })) throw new HttpError(409, "You already have a code with that name.");
  await Discount.create({
    code: input.code, type: input.type, value,
    minSubtotal: input.minSubtotal.trim() ? money(input.minSubtotal, "Minimum order") : 0,
    usageLimit: input.usageLimit ? Number(input.usageLimit) : null,
    expiresAt: input.expires ? new Date(`${input.expires}T23:59:59`) : null,
  });
}

export async function setDiscount(id: string, active: boolean) { await ready(); await Discount.updateOne({ _id: oid(id) }, { $set: { active } }); }
export async function deleteDiscount(id: string) { await ready(); await Discount.deleteOne({ _id: oid(id) }); }

export async function listDiscounts() {
  await ready();
  return (await Discount.find().sort({ createdAt: -1 }).lean()).map((d) => ({
    id: String(d._id), code: d.code, active: !!d.active,
    off: d.type === "percent" ? `${d.value}% off` : `${formatMoney(d.value, env.currency)} off`,
    min: d.minSubtotal ? formatMoney(d.minSubtotal, env.currency) : "",
    used: `${d.used}${d.usageLimit != null ? ` of ${d.usageLimit}` : ""}`,
    expires: d.expiresAt?.toISOString() ?? "",
    over: (!!d.expiresAt && d.expiresAt < new Date()) || (d.usageLimit != null && d.used >= d.usageLimit),
  }));
}

/* ---------- Settings ---------- */

export const SOCIALS = ["instagram", "youtube", "tiktok", "facebook", "x"] as const;
const link = z.union([z.literal(""), z.url({ protocol: /^https$/, error: "Paste the full address, starting with https://" }).max(300)]);
export const settingsInput = z.object({
  shippingRates: z.array(z.object({
    name: z.string().trim().min(1, "Name each shipping rate.").max(60),
    countries: z.array(z.string().regex(/^([A-Z]{2}|\*)$/)).min(1, "Choose where each rate applies.").max(250),
    amount: z.string().max(20),
    freeOver: z.string().max(20),
  })).min(1, "Keep at least one shipping rate.").max(20),
  taxPercent: z.number().min(0).max(100),
  lowStock: z.number().int().min(0).max(1000),
  contactEmail: z.union([z.literal(""), z.email("Enter a valid email address.")]),
  businessCountry: z.string().regex(/^([A-Z]{2})?$/),
  social: z.object({ instagram: link, youtube: link, tiktok: link, facebook: link, x: link }),
});

export async function saveSettings(input: z.infer<typeof settingsInput>) {
  await ready();
  const shippingRates = input.shippingRates.map((r) => ({ name: r.name, countries: r.countries, amount: money(r.amount, `${r.name}: cost`), freeOver: r.freeOver.trim() ? money(r.freeOver, `${r.name}: free over`) : null }));
  await StoreSettings.updateOne({ key: "store" }, { $set: { ...input, shippingRates } });
}

export function paymentStatus() {
  const p = activeProvider();
  const webhook = p.id === "razorpay" ? !!env.razorpay.webhookSecret : p.id === "stripe" ? !!env.stripe.webhookSecret : true;
  return {
    provider: { test: "Test Payment (practice screen)", razorpay: "Razorpay", stripe: "Stripe" }[p.id],
    live: p.live, connected: p.configured, webhook, currency: env.currency,
    email: !!(env.resendKey && env.emailFrom),
  };
}

export async function recentEmails() {
  await db();
  // Subjects only: the message bodies hold private links.
  return (await Email.find().sort({ createdAt: -1 }).limit(15).lean()).map((e) => ({
    to: e.to ?? "", subject: e.subject ?? "", sent: !!e.sent, at: (e as unknown as { createdAt: Date }).createdAt.toISOString(),
  }));
}
