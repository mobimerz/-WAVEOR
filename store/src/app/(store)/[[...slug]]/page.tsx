import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getProducts, getSite, storeSettings } from "@/server/catalog";
import { currency } from "@/server/site";
import { SitePage } from "@/components/shop/Page";

type Props = { params: Promise<{ slug?: string[] }> };

async function find(params: Props["params"]) {
  const { slug } = await params;
  const { data } = await getSite();
  if (slug && slug.length > 1) return { data, page: undefined };
  const page = slug ? data.pages.find((p) => p.slug === slug[0] && !p.home) : data.pages.find((p) => p.home);
  return { data, page: page && page.kind !== "section" ? page : undefined };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { data, page } = await find(params);
  if (!page) return { title: "Page not found" };
  return { title: page.home ? { absolute: `${data.siteName} Clothing Co.` } : page.title, description: page.description || undefined, alternates: { canonical: page.home ? "/" : `/${page.slug}` } };
}

export default async function Page({ params }: Props) {
  const { data, page } = await find(params);
  if (!page) notFound();
  if (page.kind === "link") redirect(page.url || "/");
  const [catalog, settings] = await Promise.all([getProducts(), storeSettings()]);
  return <SitePage page={page} data={data} catalog={catalog} currency={currency()} social={(settings.social ?? {}) as Record<string, string>} />;
}
