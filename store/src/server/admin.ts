import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import { countryName } from "@/lib/countries";
import { env } from "@/lib/env";
import { slugify, uniqueSlug } from "@/lib/id";
import { formatMoney, fromMinor, toMinor } from "@/lib/money";
import { ALL_SIZES, sizeName, type Address, type SizeStock } from "@/lib/types";
import { getSite, storeSettings } from "./catalog";
import { accounts, db } from "./db";
import { sendEmail } from "./email";
import { HttpError } from "./http";
import { Customer, Discount, Email, Order, Product, StoreSettings, Subscriber, type OrderDoc, type ProductDoc } from "./models";
import { activeProvider, providers } from "./payments";
import { asPayment, changeStock, withEvent } from "./orders";
import { ensureSeed } from "./seed";
import { isId, type Where } from "./table";

const ready = async () => { await db(); await ensureSeed(); };
const oid = (id: string) => { if (!isId(id)) throw new HttpError(404, "That no longer exists."); return id; };
const money = (value: string, label: string) => {
  const n = toMinor(value, env.currency);
  if (value.trim() === "" || n === null) throw new HttpError(422, `${label}: enter a number, such as 25 or 25.50.`);
  return n;
};

export const STATUS_LABEL: Record<string, string> = {
  pending: "Not paid", paid: "New", packed: "Packed", shipped: "Shipped", delivered: "Delivered",
  refunded: "Refunded", cancelled: "Cancelled", failed: "Payment failed",
};

/** What was really kept from an order after refunds. */
export const kept = (o: Pick<OrderDoc, "total" | "refunded" | "status">) => (o.status === "refunded" ? 0 : o.total - o.refunded);

/* ---------- Dashboard ---------- */

export async function waitingOrders() {
  await ready();
  return Order.count({ status: { in: ["paid", "packed"] } });
}

export async function dashboard() {
  await ready();
  const settings = await storeSettings();
  const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
  const [toHandle, today, products, demo, site] = await Promise.all([
    Order.find([{ paidAt: { not: null }, status: { in: ["paid", "packed"] } }, { paidAt: { not: null }, needsAttention: { not: "" }, status: { not: "refunded" } }], { sort: [["paidAt", "ASC"]], limit: 50 }),
    Order.findLight({ paidAt: { gte: midnight }, status: { not: "refunded" } }),
    Product.find({ status: "published" }),
    Product.count({ demoPrice: true, status: "published" }),
    getSite("published"),
  ]);
  const from = new Date(midnight); from.setDate(from.getDate() - 6);
  const paid = await Order.findLight({ paidAt: { gte: from }, status: { not: "refunded" } });
  const week = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(from); day.setDate(day.getDate() + i);
    const value = paid.filter((o) => o.paidAt!.toDateString() === day.toDateString()).reduce((n, o) => n + kept(o), 0);
    return { day: day.toLocaleDateString("en", { weekday: "short" }), value, text: formatMoney(value, env.currency) };
  });
  const low = products.flatMap((p) => p.sizes
    .filter((s) => (s.stock ?? 0) <= settings.lowStock)
    .map((s) => ({ id: p.id, name: p.name, size: sizeName(s), stock: s.stock })))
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
    salesToday: formatMoney(today.reduce((n, o) => n + kept(o), 0), env.currency),
    ordersToday: today.length,
    low: low.slice(0, 12), lowCount: low.length, todo,
  };
}

/* ---------- Products ---------- */

const imageUrl = z.string().max(600).regex(/^(\/(seed|media)\/[\w.-]+|https:\/\/[\w-]+\.public\.blob\.vercel-storage\.com\/[^\s"'<>]+)$/, "Upload the picture here.");
export const productInput = z.object({
  name: z.string().trim().min(1, "Give the product a name.").max(120),
  category: z.string().trim().min(1, "Choose a category.").max(40),
  description: z.string().trim().max(4000),
  price: z.string().max(20),
  compareAt: z.string().max(20),
  realPrice: z.boolean(),
  images: z.array(z.object({ url: imageUrl, alt: z.string().trim().max(300), role: z.enum(["front", "back", "detail"]), color: z.string().trim().max(30).optional() })).max(20),
  sizes: z.array(z.object({
    size: z.enum(ALL_SIZES.map((s) => s.key) as [string, ...string[]]), color: z.string().trim().max(30).default(""),
    stock: z.number().int("Stock is a whole number.").min(0).max(100000), sku: z.string().trim().max(60).default(""),
  })).max(ALL_SIZES.length * 12),
  seoTitle: z.string().trim().max(120).default(""),
  seoDescription: z.string().trim().max(320).default(""),
  collections: z.string().max(300),
  status: z.enum(["draft", "published"]),
  releaseAt: z.iso.datetime().nullable(),
  /** When the form was opened, to notice a sale or another edit made meanwhile. */
  updatedAt: z.string().max(40).optional(),
});

/** Turns the form's rows into the store's sizes, in the usual order, with one key per size and colour. */
function buildSizes(rows: z.infer<typeof productInput>["sizes"]): SizeStock[] {
  const colors = [...new Set(rows.map((r) => r.color))];
  if (colors.length > 1 && colors.includes("")) throw new HttpError(422, "Give every size a colour, or none of them.");
  const keys = new Set(colors.map((c) => slugify(c).slice(0, 24)));
  if (keys.size !== colors.length) throw new HttpError(422, "Two colours have the same name. Rename one.");
  return colors.flatMap((color) => ALL_SIZES.flatMap((s) => {
    const row = rows.find((r) => r.size === s.key && r.color === color);
    if (!row) return [];
    return [{ ...s, key: color ? `${s.key}~${slugify(color).slice(0, 24)}` : s.key, stock: row.stock, ...(color && { color }), ...(row.sku && { sku: row.sku }) }];
  }));
}

/** Why a product cannot be put on sale, or an empty text when it can. */
function notReady(p: Pick<ProductDoc, "price" | "images" | "sizes">) {
  if (p.price <= 0) return "Set a price above zero before publishing.";
  if (!p.images.length) return "Add at least one photo before publishing.";
  if (!p.sizes.length) return "Choose at least one size before publishing.";
  return "";
}

export async function saveProduct(input: z.infer<typeof productInput>, id?: string) {
  await ready();
  const price = money(input.price, "Price");
  const compareAt = input.compareAt.trim() ? money(input.compareAt, "Old price") : null;
  if (compareAt !== null && compareAt <= price) throw new HttpError(422, "The old price must be higher than the price, or left empty.");
  if (!(await storeSettings()).categories.includes(input.category)) throw new HttpError(422, "Choose a category from the list. You can add more in Settings.");
  const sizes = buildSizes(input.sizes);
  const problem = input.status === "published" ? notReady({ price, images: input.images, sizes }) : "";
  if (problem) throw new HttpError(422, problem);
  const data = {
    name: input.name, category: input.category, description: input.description, price, compareAt, sizes,
    images: input.images.map((i) => ({ ...i, alt: i.alt || input.name })),
    collections: [...new Set(input.collections.split(",").map((c) => c.trim().toLowerCase()).filter(Boolean))],
    status: input.status, releaseAt: input.releaseAt ? new Date(input.releaseAt) : null,
    seoTitle: input.seoTitle, seoDescription: input.seoDescription,
  };
  if (!id) {
    const taken = new Set((await Product.findLight()).map((p) => p.slug));
    const made = await Product.create({ ...data, slug: uniqueSlug(input.name, taken), demoPrice: false, sort: -Math.floor(Date.now() / 1000) });
    return made.id;
  }
  const current = await Product.findOne({ id: oid(id) });
  if (!current) throw new HttpError(404, "That product was deleted.");
  // A demo price stops being one only when the owner changes it or says it is real.
  const demoPrice = current.demoPrice && price === current.price && !input.realPrice;
  const done = await Product.update({ id, updatedAt: input.updatedAt ? new Date(input.updatedAt) : current.updatedAt }, { ...data, demoPrice });
  if (!done) throw new HttpError(409, "This product changed while you were editing (a sale or another person). Reload the page and try again.");
  return id;
}

export async function duplicateProduct(id: string) {
  await ready();
  const from = await Product.findOne({ id: oid(id) });
  if (!from) throw new HttpError(404, "That product was deleted.");
  const taken = new Set((await Product.findLight()).map((p) => p.slug));
  const { name, category, description, price, compareAt, demoPrice, images, collections } = from;
  const made = await Product.create({
    name: `${name} copy`, slug: uniqueSlug(`${name} copy`, taken), category, description, price, compareAt, demoPrice, images, collections,
    sizes: from.sizes.map((s) => ({ key: s.key, group: s.group, label: s.label, stock: 0, ...(s.color && { color: s.color }) })), status: "draft", sort: from.sort,
  });
  return made.id;
}

export async function deleteProduct(id: string) {
  await ready();
  await Product.remove(oid(id));
}

export async function listProducts() {
  await ready();
  const settings = await storeSettings();
  return (await Product.find({}, { sort: [["sort", "ASC"], ["createdAt", "DESC"]] })).map((p) => ({
    id: p.id, name: p.name, category: p.category, image: p.images[0]?.url ?? "",
    price: formatMoney(p.price, env.currency), amount: p.price, demo: !!p.demoPrice,
    search: [p.name, p.category, ...p.collections, ...p.sizes.flatMap((s) => [s.sku ?? "", s.color ?? ""])].join(" ").toLowerCase(),
    out: p.sizes.every((s) => s.stock <= 0),
    stock: p.sizes.reduce((n, s) => n + (s.stock ?? 0), 0),
    low: p.sizes.some((s) => (s.stock ?? 0) <= settings.lowStock),
    state: p.status !== "published" ? "Draft" : p.releaseAt && p.releaseAt > new Date() ? "Scheduled" : "On sale",
  }));
}

export async function getProduct(id: string) {
  await ready();
  return isId(id) ? Product.findOne({ id }) : null;
}

export const bulkInput = z.object({
  ids: z.array(z.string().max(40)).min(1, "Choose at least one product.").max(500),
  action: z.enum(["publish", "draft", "delete", "category", "price", "percent", "stock"]),
  value: z.string().trim().max(40).default(""),
});

/** One change to many products. Anything that cannot take the change is left alone and named. */
export async function bulkProducts({ ids, action, value }: z.infer<typeof bulkInput>) {
  await ready();
  const price = action === "price" ? money(value, "Price") : 0;
  if (action === "price" && price <= 0) throw new HttpError(422, "Set a price above zero.");
  const number = Number(value);
  if (action === "percent" && (!value || !Number.isFinite(number) || number <= -100 || number > 1000 || number === 0)) throw new HttpError(422, "Enter a percentage, such as 10 or -15.");
  if (action === "stock" && (!value || !Number.isInteger(number) || Math.abs(number) > 100000)) throw new HttpError(422, "Enter a whole number, such as 20 or -5.");
  if (action === "category" && !(await storeSettings()).categories.includes(value)) throw new HttpError(422, "Choose a category from the list.");
  let changed = 0;
  const skipped: string[] = [];
  for (const id of new Set(ids.filter(isId))) {
    if (action === "delete") { await Product.remove(id); changed++; continue; }
    let why = "It was deleted.";
    const done = await Product.update({ id }, (p) => {
      why = `${p.name}: `;
      const priced = (next: number, real: boolean) => ({ price: next, compareAt: p.compareAt !== null && p.compareAt > next ? p.compareAt : null, ...(real && { demoPrice: false }) });
      if (action === "publish") { const no = notReady(p); if (no) { why += no; return null; } return { status: "published" }; }
      if (action === "draft") return { status: "draft" };
      if (action === "category") return { category: value };
      if (action === "price") return priced(price, true);
      if (action === "percent") { const next = Math.round(p.price * (1 + number / 100)); if (next <= 0) { why += "The price would drop to zero."; return null; } return priced(next, false); }
      return { sizes: p.sizes.map((s) => ({ ...s, stock: Math.max(0, s.stock + number) })) };
    });
    if (done) changed++; else skipped.push(why);
  }
  return { changed, skipped };
}

export async function listInventory() {
  await ready();
  const settings = await storeSettings();
  return (await Product.find({}, { sort: [["name", "ASC"]] })).flatMap((p) => p.sizes.map((s) => ({
    id: p.id, key: s.key, product: p.name, image: p.images.find((i) => s.color && i.color === s.color)?.url ?? p.images[0]?.url ?? "", size: sizeName(s),
    sku: s.sku ?? "", stock: s.stock, state: s.stock <= 0 ? "out" : s.stock <= settings.lowStock ? "low" : "ok", published: p.status === "published",
  })));
}

export const inventoryInput = z.object({
  changes: z.array(z.object({ id: z.string().max(40), key: z.string().max(40), by: z.number().int().min(-100000).max(100000), sku: z.string().trim().max(60) })).min(1).max(1000),
});

/** Stock is changed by a difference, so a sale made while the page was open is still counted. */
export async function saveInventory({ changes }: z.infer<typeof inventoryInput>) {
  await ready();
  const skipped: string[] = [];
  for (const id of new Set(changes.map((c) => c.id).filter(isId))) {
    await Product.update({ id }, (p) => ({
      sizes: p.sizes.map((s) => {
        const c = changes.find((x) => x.id === id && x.key === s.key);
        if (!c) return s;
        const stock = s.stock + c.by;
        if (stock < 0) skipped.push(`${p.name} (${sizeName(s)}): some sold meanwhile, only ${s.stock} left.`);
        return { ...s, stock: stock < 0 ? s.stock : stock, sku: c.sku || undefined };
      }),
    }));
  }
  return { skipped: [...new Set(skipped)] };
}

/* ---------- Orders ---------- */

function orderRow(x: OrderDoc) {
  return {
    id: x.id, number: x.number, name: x.name ?? "", email: x.email, status: x.status,
    label: STATUS_LABEL[x.status] ?? x.status, total: formatMoney(x.total ?? 0, x.currency ?? env.currency),
    date: (x.paidAt ?? x.createdAt).toISOString(),
    partly: x.refunded > 0 && x.status !== "refunded",
    items: x.items.reduce((n, i) => n + (i.qty ?? 0), 0), attention: x.needsAttention ?? "", test: !!x.testMode,
  };
}

export const ORDER_VIEWS = {
  handle: ["To handle", { status: { in: ["paid", "packed"] } }],
  all: ["All paid", { paidAt: { not: null } }],
  shipped: ["Shipped", { status: "shipped" }],
  delivered: ["Delivered", { status: "delivered" }],
  refunded: ["Refunded", { status: "refunded" }],
  unpaid: ["Unpaid", { paidAt: null }],
} satisfies Record<string, [string, Where<OrderDoc>]>;

export async function listOrders(view: string, search: string) {
  await ready();
  const term = search.trim().slice(0, 100);
  const filter: Where<OrderDoc> | Where<OrderDoc>[] = term
    ? [{ number: { contains: term } }, { email: { contains: term } }, { name: { contains: term } }]
    : (ORDER_VIEWS[view as keyof typeof ORDER_VIEWS] ?? ORDER_VIEWS.handle)[1];
  return (await Order.find(filter, { sort: [["createdAt", "DESC"]], limit: 200 })).map(orderRow);
}

export async function getOrder(id: string) {
  await ready();
  return isId(id) ? Order.findOne({ id }) : null;
}

export const orderInput = z.object({
  status: z.enum(["paid", "packed", "shipped", "delivered"]).optional(),
  tracking: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(2000).optional(),
  clearAttention: z.boolean().optional(),
  comment: z.string().trim().min(1).max(1000).optional(),
});

export async function updateOrder(id: string, input: z.infer<typeof orderInput>, by: string) {
  await ready();
  const before = await Order.findOne({ id: oid(id) });
  if (!before) throw new HttpError(404, "That order no longer exists.");
  if (input.status && (!before.paidAt || before.status === "refunded")) throw new HttpError(409, "Only a paid order can move to packing and shipping.");
  let shippedNow = false;
  const order = await Order.update({ id }, (now) => {
    // Checked again on the locked order, in case a refund went through a moment ago.
    if (input.status && now.status === "refunded") return null;
    shippedNow = input.status === "shipped" && now.status !== "shipped";
    const events = [...now.events];
    const log = (text: string) => events.push({ at: new Date().toISOString(), by, text });
    if (input.tracking !== undefined && input.tracking !== now.tracking) log(input.tracking ? `Tracking number set to ${input.tracking}` : "Tracking number removed");
    if (input.status && input.status !== now.status) log(`Marked as ${STATUS_LABEL[input.status].toLowerCase()}`);
    if (input.clearAttention && now.needsAttention) log(`Sorted: ${now.needsAttention}`);
    if (input.comment) log(input.comment);
    return {
      ...(input.tracking !== undefined && { tracking: input.tracking }), ...(input.notes !== undefined && { notes: input.notes }),
      ...(input.status && { status: input.status }), ...(input.clearAttention && { needsAttention: "" }), events,
    };
  });
  if (!order) throw new HttpError(409, "That order changed just now. Reload the page and try again.");
  if (shippedNow) {
    await sendEmail(order.email, `Order ${order.number} is on its way`,
      `Hello ${order.name},\n\nYour order has been sent.${order.tracking ? `\nTracking: ${order.tracking}` : ""}\n\nSee it here: ${env.siteUrl}/order/${order.number}?token=${order.token}`);
  }
}

export const refundInput = z.object({
  /** Left out for everything that has not been refunded yet. */
  amount: z.string().max(20).optional(),
  note: z.string().trim().max(300).default(""),
  /** How many of each order line go back into stock. */
  restock: z.array(z.object({ index: z.number().int().min(0).max(100), qty: z.number().int().min(1).max(1000) })).max(100).default([]),
});

export async function refundOrder(id: string, input: z.infer<typeof refundInput>, by: string) {
  await ready();
  const asked = input.amount === undefined ? null : money(input.amount, "Refund");
  let amount = 0, problem = "This order cannot be refunded, or a refund is already under way.";
  // The claim stops two clicks from refunding twice, and checks the amount against what is really left.
  const order = await Order.update({ id: oid(id), paidAt: { not: null }, status: { not: "refunded" }, refundStartedAt: null }, (o) => {
    const left = o.total - o.refunded;
    amount = asked ?? left;
    if (amount <= 0) { problem = "Enter an amount above zero."; return null; }
    if (amount > left) { problem = `Only ${formatMoney(left, o.currency)} is left to refund.`; return null; }
    for (const r of input.restock) {
      const line = o.items[r.index];
      const back = o.refunds.flatMap((x) => x.items).filter((x) => x.index === r.index).reduce((n, x) => n + x.qty, 0);
      const free = line && !o.unfilled.includes(`${line.productId}:${line.sizeKey}`) ? line.qty - back : 0;
      if (r.qty > free || input.restock.filter((x) => x.index === r.index).length > 1) { problem = `${line?.name ?? "That item"}: only ${free} can go back into stock.`; return null; }
    }
    return { refundStartedAt: new Date() };
  });
  if (!order) throw new HttpError(409, problem);
  const release = () => Order.update({ id }, { refundStartedAt: null });
  const provider = providers[order.provider as keyof typeof providers];
  if (!provider || (order.provider !== "test" && (!provider.configured || provider.live === !!order.testMode))) {
    await release();
    throw new HttpError(409, "The payment keys that took this order are not connected, so it cannot be refunded from here.");
  }
  try { await provider.refund(asPayment(order), amount); } catch (error) {
    console.error(error);
    await release();
    throw new HttpError(502, "The payment company did not accept the refund. Nothing was changed. Check their dashboard.");
  }
  const text = formatMoney(amount, order.currency);
  await Order.update({ id }, (o) => {
    const refunded = o.refunded + amount;
    return {
      refunded, refundStartedAt: null, refunds: [...o.refunds, { at: new Date().toISOString(), by, amount, note: input.note, items: input.restock }],
      events: withEvent(o, by, `Refunded ${text}${input.note ? `: ${input.note}` : ""}`), ...(refunded >= o.total && { status: "refunded", needsAttention: "" }),
    };
  });
  for (const r of input.restock) { const item = order.items[r.index]; await changeStock(item.productId, item.sizeKey, r.qty); }
  await sendEmail(order.email, `Order ${order.number} refunded`, `Hello ${order.name},\n\nWe have refunded ${text}. It goes back the way you paid.`);
}

/** Cells that start like a formula are defused so a spreadsheet shows them as text. */
const cell = (v: unknown) => { const s = String(v ?? ""); return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; };

const csv = (head: string[], rows: unknown[][]) => "\uFEFF" + [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");

export async function ordersCsv() {
  await ready();
  const orders = await Order.find({ paidAt: { not: null } }, { sort: [["paidAt", "DESC"]], limit: 10000 });
  const head = ["Order", "Paid on", "Status", "Name", "Email", "Items", "Total", "Refunded", "Currency", "Address", "Country", "Phone", "Tracking", "Test order"];
  const rows = orders.map((o) => {
    const a: Partial<Address> = o.address ?? {};
    return [o.number, o.paidAt!.toISOString(), STATUS_LABEL[o.status], o.name, o.email,
      o.items.map((i) => `${i.qty} x ${i.name} (${i.sizeLabel})`).join("; "), fromMinor(o.total, o.currency), fromMinor(o.total - kept(o), o.currency), o.currency,
      [a.line1, a.line2, a.city, a.region, a.postalCode].filter(Boolean).join(", "), countryName(a.country ?? ""), a.phone, o.tracking, o.testMode ? "yes" : "no"];
  });
  return csv(head, rows);
}

/* ---------- Customers ---------- */

const personKey = (email: string) => createHash("sha256").update(email).digest("hex");

export async function listCustomers() {
  await ready();
  const [paid, signedUp, subscribers] = await Promise.all([
    Order.findLight({ paidAt: { not: null } }, { sort: [["paidAt", "ASC"]] }),
    accounts.list("customers"),
    Subscriber.findLight({}, { sort: [["createdAt", "DESC"]], limit: 1000 }),
  ]);
  const people = new Map(signedUp.map((u) => [u.email, { email: u.email, name: u.name, orders: 0, spent: 0, last: "", account: true }]));
  for (const o of paid) {
    const p = people.get(o.email) ?? { email: o.email, name: o.name, orders: 0, spent: 0, last: "", account: false };
    people.set(o.email, { ...p, name: o.name, orders: p.orders + 1, spent: p.spent + kept(o), last: o.paidAt!.toISOString() });
  }
  return {
    customers: [...people.values()].sort((a, b) => b.spent - a.spent).map((c) => ({ ...c, amount: c.spent, spent: formatMoney(c.spent, env.currency) })),
    subscribers: subscribers.map((s) => ({ email: s.email, at: s.createdAt.toISOString() })),
  };
}

export async function getCustomer(email: string) {
  await ready();
  const [account, orders, saved, subscribed] = await Promise.all([
    accounts.byEmail(email), Order.find({ email }, { sort: [["createdAt", "DESC"]], limit: 200 }), Customer.findOne({ hash: personKey(email) }), Subscriber.count({ email }),
  ]);
  if (!account && !orders.length && !subscribed) return null;
  const paid = orders.filter((o) => o.paidAt);
  const spent = paid.reduce((n, o) => n + kept(o), 0);
  return {
    email, name: orders[0]?.name || account?.name || email, account: !!account, subscribed: subscribed > 0,
    paidOrders: paid.length, spent: formatMoney(spent, env.currency), average: formatMoney(paid.length ? Math.round(spent / paid.length) : 0, env.currency),
    address: orders[0]?.address ?? null, notes: saved?.notes ?? "", tags: (saved?.tags ?? []).join(", "), orders: orders.map(orderRow),
  };
}

export const customerInput = z.object({ email: z.string().max(254), notes: z.string().trim().max(4000), tags: z.string().max(300) });
export async function saveCustomer({ email, notes, tags }: z.infer<typeof customerInput>) {
  if (!(await getCustomer(email))) throw new HttpError(404, "We could not find that customer.");
  const values = { notes, tags: [...new Set(tags.split(",").map((t) => t.trim()).filter(Boolean))].slice(0, 20) };
  if (!(await Customer.createIfNew({ hash: personKey(email), email, ...values }))) await Customer.update({ hash: personKey(email) }, values);
}

export async function customersCsv() {
  const { customers } = await listCustomers();
  return csv(["Name", "Email", "Account", "Paid orders", "Spent", "Currency", "Last order"],
    customers.map((c) => [c.name, c.email, c.account ? "yes" : "no", c.orders, fromMinor(c.amount, env.currency), env.currency, c.last]));
}
export async function subscribersCsv() {
  const { subscribers } = await listCustomers();
  return csv(["Email", "Signed up"], subscribers.map((s) => [s.email, s.at]));
}

/* ---------- Reports ---------- */

const DAY = 86_400_000;
const dayKey = (d: Date) => d.toISOString().slice(0, 10);
/** Reads the dates in the address. Days run midnight to midnight UTC. */
export function reportRange(from?: string, to?: string) {
  const good = (s?: string) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) ? new Date(`${s}T00:00:00Z`) : null);
  const today = new Date(`${dayKey(new Date())}T00:00:00Z`);
  let end = good(to) ?? today, start = good(from) ?? new Date(+end - 29 * DAY);
  if (start > end) [start, end] = [end, start];
  if (+end - +start > 1100 * DAY) start = new Date(+end - 1100 * DAY);
  return { start, end, from: dayKey(start), to: dayKey(end), days: Math.round((+end - +start) / DAY) + 1 };
}

/** Practice orders stop counting as soon as real payments are switched on. */
async function soldBetween(start: Date, end: Date) {
  const live = activeProvider().live;
  const orders = await Order.find({ paidAt: { gte: start } }, { sort: [["paidAt", "ASC"]] });
  return orders.filter((o) => +o.paidAt! < +end && (!live || !o.testMode));
}

export async function report(from?: string, to?: string) {
  await ready();
  const range = reportRange(from, to);
  const until = new Date(+range.end + DAY);
  const [orders, before, products] = await Promise.all([soldBetween(range.start, until), soldBetween(new Date(+range.start - range.days * DAY), range.start), Product.findLight()]);
  const sum = (list: OrderDoc[]) => {
    const gross = list.reduce((n, o) => n + o.total, 0), net = list.reduce((n, o) => n + kept(o), 0);
    return { gross, net, refunds: gross - net, orders: list.length, average: list.length ? Math.round(gross / list.length) : 0, items: list.reduce((n, o) => n + o.items.reduce((m, i) => m + i.qty, 0), 0) };
  };
  const now = sum(orders), then = sum(before);
  const change = (a: number, b: number) => (b ? Math.round(((a - b) / b) * 100) : null);

  // Up to three months by day, longer than that by month.
  const monthly = range.days > 92;
  const buckets = new Map<string, { net: number; orders: number }>();
  for (let t = +range.start; t < +until; t += DAY) buckets.set(dayKey(new Date(t)).slice(0, monthly ? 7 : 10), { net: 0, orders: 0 });
  for (const o of orders) { const b = buckets.get(dayKey(o.paidAt!).slice(0, monthly ? 7 : 10)); if (b) { b.net += kept(o); b.orders++; } }

  const group = (rows: [string, number, number][]) => {
    const out = new Map<string, { qty: number; value: number }>();
    for (const [name, qty, value] of rows) { const g = out.get(name) ?? { qty: 0, value: 0 }; out.set(name, { qty: g.qty + qty, value: g.value + value }); }
    return [...out].map(([name, g]) => ({ name, ...g, text: formatMoney(g.value, env.currency) })).sort((a, b) => b.value - a.value || b.qty - a.qty);
  };
  const lines = orders.filter((o) => o.status !== "refunded").flatMap((o) => o.items);
  const category = new Map(products.map((p) => [p.id, p.category]));
  const label = (key: string) => new Date(`${key}${monthly ? "-01" : ""}T00:00:00Z`).toLocaleDateString("en-GB", monthly ? { month: "short", year: "numeric", timeZone: "UTC" } : { day: "numeric", month: "short", timeZone: "UTC" });
  const show = (n: number) => formatMoney(n, env.currency);
  return {
    from: range.from, to: range.to, days: range.days, monthly,
    totals: {
      net: show(now.net), gross: show(now.gross), refunds: show(now.refunds), orders: now.orders, average: show(now.average), items: now.items,
      netChange: change(now.net, then.net), ordersChange: change(now.orders, then.orders), averageChange: change(now.average, then.average),
    },
    series: [...buckets].map(([key, b]) => ({ key, label: label(key), value: b.net, text: show(b.net), orders: b.orders })),
    products: group(lines.map((i) => [i.name, i.qty, i.qty * i.unitPrice])),
    sizes: group(lines.map((i) => [i.sizeLabel, i.qty, i.qty * i.unitPrice])),
    categories: group(lines.map((i) => [category.get(i.productId) ?? "deleted products", i.qty, i.qty * i.unitPrice])),
    countries: group(orders.map((o) => [countryName(o.address?.country ?? "") || "Unknown", 1, kept(o)])),
    discounts: group(orders.filter((o) => o.discountCode).map((o) => [o.discountCode!, 1, o.discount])),
  };
}

export async function reportCsv(from?: string, to?: string) {
  const r = await report(from, to);
  return csv([r.monthly ? "Month" : "Day", "Orders", "Net sales", "Currency"], r.series.map((s) => [s.key, s.orders, fromMinor(s.value, env.currency), env.currency]));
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
  let value: number;
  if (input.type === "percent") {
    value = Number(input.value);
    if (!Number.isInteger(value) || value < 1 || value > 100) throw new HttpError(422, "A percentage is a whole number from 1 to 100.");
  } else {
    value = money(input.value, "Amount off");
    if (value <= 0) throw new HttpError(422, "The amount off must be above zero.");
  }
  const made = await Discount.createIfNew({
    code: input.code, type: input.type, value,
    minSubtotal: input.minSubtotal.trim() ? money(input.minSubtotal, "Minimum order") : 0,
    usageLimit: input.usageLimit ? Number(input.usageLimit) : null,
    expiresAt: input.expires ? new Date(`${input.expires}T23:59:59`) : null,
  });
  if (!made) throw new HttpError(409, "You already have a code with that name.");
}

export async function setDiscount(id: string, active: boolean) { await ready(); await Discount.update({ id: oid(id) }, { active }); }
export async function deleteDiscount(id: string) { await ready(); await Discount.remove(oid(id)); }

export async function listDiscounts() {
  await ready();
  return (await Discount.find({}, { sort: [["createdAt", "DESC"]] })).map((d) => ({
    id: d.id, code: d.code, active: !!d.active,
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
  categories: z.array(z.string().trim().toLowerCase().min(2, "Give each category a name.").max(40)).min(1, "Keep at least one category.").max(40),
  social: z.object({ instagram: link, youtube: link, tiktok: link, facebook: link, x: link }),
});

export async function saveSettings(input: z.infer<typeof settingsInput>) {
  await ready();
  const shippingRates = input.shippingRates.map((r) => ({ name: r.name, countries: r.countries, amount: money(r.amount, `${r.name}: cost`), freeOver: r.freeOver.trim() ? money(r.freeOver, `${r.name}: free over`) : null }));
  const categories = [...new Set(input.categories)];
  const used = (await Product.findLight()).find((p) => !categories.includes(p.category));
  if (used) throw new HttpError(409, `“${used.category}” is still used by ${used.name}. Move its products to another category first.`);
  await StoreSettings.update({ key: "store" }, { ...input, categories, shippingRates });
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
  return (await Email.findLight({}, { sort: [["createdAt", "DESC"]], limit: 15 })).map((e) => ({
    to: e.to ?? "", subject: e.subject ?? "", sent: !!e.sent, at: e.createdAt.toISOString(),
  }));
}
