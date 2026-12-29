import type { MetadataRoute } from "next";
import { env } from "@/lib/env";
import { getProducts, getSite } from "@/server/catalog";

export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [{ data }, products] = await Promise.all([getSite(), getProducts()]);
  return [
    ...data.pages.filter((p) => p.kind === "page" && !["cart", "account"].includes(p.slug)).map((p) => ({ url: `${env.siteUrl}${p.home ? "" : `/${p.slug}`}` })),
    ...products.map((p) => ({ url: `${env.siteUrl}/product/${p.slug}` })),
  ];
}
