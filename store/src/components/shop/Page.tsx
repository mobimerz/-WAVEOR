import type { Page, PublicProduct, SiteData } from "@/lib/types";
import { PageView } from "../PageView";

export function PageHeader({ page }: { page: Page }) {
  const { type, image, title } = page.header;
  if (!title) return null;
  if (type === "title") return <header className="wrap page-head"><h1 style={{ margin: 0 }}>{title}</h1></header>;
  const height = { cover: "min(100svh, 820px)", large: "min(56svh, 520px)", banner: "240px" }[type];
  return (
    <header className="page-banner" style={{ minHeight: height, backgroundImage: image ? `linear-gradient(#0007,#0007), url("${image}")` : undefined }}>
      <h1 style={{ margin: 0, padding: "0 16px" }}>{title}</h1>
    </header>
  );
}

export function SitePage({ page, data, catalog, currency, social }: { page: Page; data: SiteData; catalog: PublicProduct[]; currency: string; social: Record<string, string> }) {
  return (
    <>
      <PageHeader page={page} />
      <PageView key={data.pages.length + page.id} sections={page.sections} ctx={{ catalog, currency, social }} />
    </>
  );
}
