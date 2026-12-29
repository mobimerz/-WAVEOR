import "server-only";
import { ALL_SIZES } from "@/lib/types";
import { SEED_PRODUCTS, seedSite } from "@/lib/seed-content";
import { db } from "./db";
import { Product, Site, StoreSettings } from "./models";

/** Fills an empty database once. Never overwrites anything that exists. */
let running: Promise<void> | null = null;
export const ensureSeed = () => (running ??= seed().catch((error) => { running = null; throw error; }));

async function seed() {
  await db();
  await Promise.all([Product.init(), Site.init(), StoreSettings.init()]);
  if (await Site.exists({ key: "published" })) return;
  for (const [sort, p] of SEED_PRODUCTS.entries()) {
    await Product.updateOne({ slug: p.slug }, { $setOnInsert: { ...p, sort, price: 1000, demoPrice: true, sizes: ALL_SIZES.map((s) => ({ ...s, stock: 10 })) } }, { upsert: true });
  }
  await StoreSettings.updateOne(
    { key: "store" },
    { $setOnInsert: { shippingRates: [{ name: "Standard shipping", countries: ["*"], amount: 0, freeOver: null }], taxPercent: 0 } },
    { upsert: true },
  );
  const data = seedSite();
  for (const key of ["draft", "published"]) await Site.updateOne({ key }, { $setOnInsert: { data, revision: 1 } }, { upsert: true });
}
