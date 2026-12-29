import { notFound } from "next/navigation";
import { themeCss } from "@/lib/themes";
import { requireStaff } from "@/server/auth";
import { getProducts, getSite, storeSettings } from "@/server/catalog";
import { currency, navTree } from "@/server/site";
import { SitePage } from "@/components/shop/Page";
import { Shell } from "@/components/shop/Shell";
import { SiteFooter } from "@/components/shop/SiteFooter";
import { PageView } from "@/components/PageView";
import { PreviewLinks } from "@/components/admin/PreviewLinks";

export const dynamic = "force-dynamic";
/** The draft exactly as shoppers would see it, for staff only. */
export default async function Preview({ params }: { params: Promise<{ slug?: string[] }> }) {
  await requireStaff();
  const [{ slug }, { data }, catalog, settings] = await Promise.all([params, getSite("draft"), getProducts(), storeSettings()]);
  const page = slug ? data.pages.find((p) => p.slug === slug[0]) : data.pages.find((p) => p.home);
  if (!page) notFound();
  const social = (settings.social ?? {}) as Record<string, string>;
  const vars = Object.entries(themeCss(data.theme)).map(([k, v]) => `${k}:${v}`).join(";");
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: `:root{${vars}}` }} />
      <PreviewLinks slugs={data.pages.map((p) => (p.home ? "" : p.slug))} />
      <Shell siteName={data.siteName} nav={navTree(data)} settings={data.settings}>
        <main id="main" style={{ minHeight: "70vh" }}><SitePage page={page} data={data} catalog={catalog} currency={currency()} social={social} /></main>
        <SiteFooter siteName={data.siteName}><PageView sections={data.footer} ctx={{ catalog, currency: currency(), social }} /></SiteFooter>
      </Shell>
    </>
  );
}
