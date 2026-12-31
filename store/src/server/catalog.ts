import "server-only";
import { cache } from "react";
import type { PublicProduct, SiteData } from "@/lib/types";
import { db } from "./db";
import { Product, Site, StoreSettings, type ProductDoc } from "./models";
import { ensureSeed } from "./seed";
import type { Where } from "./table";

/** On sale now: published, and either without a release date or past it. */
export const liveFilter = (extra: Where<ProductDoc> = {}): Where<ProductDoc>[] =>
  [{ ...extra, status: "published", releaseAt: null }, { ...extra, status: "published", releaseAt: { lte: new Date() } }];

export function toPublic(o: ProductDoc): PublicProduct {
  return {
    id: o.id, name: o.name, slug: o.slug, category: o.category as PublicProduct["category"], description: o.description ?? "",
    price: o.price, compareAt: o.compareAt ?? null, images: o.images, collections: o.collections, seoTitle: o.seoTitle, seoDescription: o.seoDescription,
    // Stock codes are for staff only.
    sizes: o.sizes.map(({ key, group, label, stock, color }) => ({ key, group, label, stock, ...(color && { color }) })),
  };
}

export const getProducts = cache(async (): Promise<PublicProduct[]> => {
  await ensureSeed();
  const docs = await Product.find(liveFilter(), { sort: [["sort", "ASC"], ["createdAt", "DESC"]] });
  return docs.map(toPublic);
});

export const getSite = cache(async (key: "draft" | "published" = "published"): Promise<{ data: SiteData; revision: number }> => {
  await ensureSeed();
  const doc = await Site.findOne({ key });
  return { data: doc!.data, revision: doc!.revision };
});

export async function storeSettings() {
  await db();
  await ensureSeed();
  return (await StoreSettings.findOne({ key: "store" }))!;
}
