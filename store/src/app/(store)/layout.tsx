import { themeCss } from "@/lib/themes";
import { getProducts, getSite, storeSettings } from "@/server/catalog";
import { currency, navTree } from "@/server/site";
import { Shell } from "@/components/shop/Shell";
import { PageView } from "@/components/PageView";
import { FlipMemory } from "@/components/shop/ProductView";

export const dynamic = "force-dynamic";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const [{ data }, catalog, settings] = await Promise.all([getSite(), getProducts(), storeSettings()]);
  const vars = Object.entries(themeCss(data.theme)).map(([k, v]) => `${k}:${v}`).join(";");
  const id = data.settings.analytics.measurementId;
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: `:root{${vars}}` }} />
      {data.settings.brand.favicon && <link rel="icon" href={data.settings.brand.favicon} />}
      <Shell siteName={data.siteName} nav={navTree(data)} settings={data.settings}>
        <main id="main" style={{ minHeight: "70vh" }}>{children}</main>
        <footer style={{ borderTop: "1px solid var(--line)" }}>
          <PageView sections={data.footer} ctx={{ catalog, currency: currency(), social: (settings.social ?? {}) as Record<string, string> }} />
          <p className="wrap note" style={{ paddingBottom: 90 }}>© {new Date().getFullYear()} {data.siteName}</p>
        </footer>
      </Shell>
      <FlipMemory />
      {id && (
        <>
          <script async src={`https://www.googletagmanager.com/gtag/js?id=${id}`} />
          <script dangerouslySetInnerHTML={{ __html: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${id}');` }} />
        </>
      )}
    </>
  );
}
