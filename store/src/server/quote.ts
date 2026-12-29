import "server-only";
import { env } from "@/lib/env";
import { computeTotals, pickShipping } from "@/lib/totals";
import type { CartItem, CartLine, Quote } from "@/lib/types";
import { liveFilter, storeSettings, toPublic } from "./catalog";
import { db } from "./db";
import { Discount, Product } from "./models";

async function findDiscount(code: string, subtotal: number) {
  const d = await Discount.findOne({ code, active: true }).lean();
  if (!d) return { rule: null, error: "That code is not valid." };
  if (d.expiresAt && d.expiresAt < new Date()) return { rule: null, error: "That code has expired." };
  if (d.usageLimit != null && d.used >= d.usageLimit) return { rule: null, error: "That code has been used up." };
  if (subtotal < d.minSubtotal) return { rule: null, error: "Your order is below the minimum for this code." };
  return { rule: { code: d.code, type: d.type as "percent" | "fixed", value: d.value, minSubtotal: d.minSubtotal }, error: null };
}

/** The only place prices and totals are worked out. Nothing from the browser is trusted but ids, sizes and counts. */
export async function quote(items: CartItem[], code = "", country = ""): Promise<Quote> {
  await db();
  const settings = await storeSettings();
  const valid = items.filter((i) => /^[a-f0-9]{24}$/.test(i.productId));
  const docs = await Product.find({ _id: { $in: valid.map((i) => i.productId) }, ...liveFilter() });
  const byId = new Map(docs.map((d) => [String(d._id), { pub: toPublic(d), demo: d.demoPrice }]));
  const lines: CartLine[] = [];
  const problems: string[] = [];
  let demo = false;

  for (const item of valid) {
    const found = byId.get(item.productId);
    const size = found?.pub.sizes.find((s) => s.key === item.sizeKey);
    if (!found || !size) { problems.push("An item in your cart is no longer on sale and was removed."); continue; }
    const p = found.pub;
    demo ||= !!found.demo;
    if (size.stock < item.qty) problems.push(size.stock <= 0 ? `${p.name} (${size.group} ${size.label}) has sold out.` : `Only ${size.stock} of ${p.name} (${size.group} ${size.label}) left.`);
    lines.push({
      ...item, name: p.name, slug: p.slug, image: p.images[0]?.url ?? "", sizeLabel: `${size.group} ${size.label}`,
      unitPrice: p.price, lineTotal: p.price * item.qty, available: size.stock, sizes: p.sizes,
    });
  }

  const subtotal = lines.reduce((n, l) => n + l.lineTotal, 0);
  const discount = code ? await findDiscount(code.toUpperCase(), subtotal) : { rule: null, error: null };
  const rate = pickShipping(
    settings.shippingRates.map((r) => ({ name: r.name!, countries: r.countries, amount: r.amount!, freeOver: r.freeOver ?? null })),
    country,
  );
  if (country && !rate && lines.length) problems.push("We do not ship to that country yet.");
  const totals = computeTotals({ subtotal, discount: discount.rule, rate, taxPercent: settings.taxPercent });

  return {
    lines, subtotal, ...totals, currency: env.currency, problems, demo,
    discountCode: discount.rule?.code ?? null, discountError: discount.error, shippingName: rate?.name ?? null,
  };
}
