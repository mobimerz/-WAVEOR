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
  if (await Site.findOne({ key: "published" })) return;
  for (const [sort, p] of SEED_PRODUCTS.entries()) {
    await Product.createIfNew({ ...p, sort, price: 1000, demoPrice: true, sizes: ALL_SIZES.map((s) => ({ ...s, stock: 10 })) });
  }
  await StoreSettings.createIfNew({ key: "store", shippingRates: [{ name: "Standard shipping", countries: ["*"], amount: 0, freeOver: null }] });
  const data = seedSite();
  for (const key of ["draft", "published"]) await Site.createIfNew({ key, data });
}
