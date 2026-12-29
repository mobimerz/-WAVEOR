import "server-only";
import { cache } from "react";
import type { PublicProduct, SiteData } from "@/lib/types";
import { db } from "./db";
import { Product, Site, StoreSettings } from "./models";
import { ensureSeed } from "./seed";

export const liveFilter = () => ({ status: "published", $or: [{ releaseAt: null }, { releaseAt: { $lte: new Date() } }] });

type Doc = InstanceType<typeof Product>;
export function toPublic(p: Doc): PublicProduct {
  const o = p.toObject() as unknown as Omit<PublicProduct, "id"> & { _id: unknown };
  return {
    id: String(o._id), name: o.name, slug: o.slug, category: o.category, description: o.description ?? "",
    price: o.price, compareAt: o.compareAt ?? null, images: o.images, sizes: o.sizes, collections: o.collections ?? [],
  };
}

export const getProducts = cache(async (): Promise<PublicProduct[]> => {
  await ensureSeed();
  const docs = await Product.find(liveFilter()).sort({ sort: 1, createdAt: -1 });
  return docs.map(toPublic);
});

export const getSite = cache(async (key: "draft" | "published" = "published"): Promise<{ data: SiteData; revision: number }> => {
  await ensureSeed();
  const doc = await Site.findOne({ key }).lean();
  return { data: doc!.data as SiteData, revision: doc!.revision };
});

export async function storeSettings() {
  await db();
  await ensureSeed();
  return (await StoreSettings.findOne({ key: "store" }).lean())!;
}
