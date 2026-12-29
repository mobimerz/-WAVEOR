import "server-only";
import type { Section, SiteData } from "@/lib/types";
import { siteSchema } from "@/lib/schema";
import { HttpError } from "./http";
import { cleanHtml, safeUrl } from "./sanitize";

const URL_KEYS = new Set(["href", "src", "url", "logo", "backdrop", "image"]);

/** Walks block settings: rich text is cleaned and addresses that could run code are dropped. */
function clean(value: unknown, key = ""): unknown {
  if (typeof value === "string") {
    if (key === "html") return cleanHtml(value);
    if (URL_KEYS.has(key)) return safeUrl(value);
    return value.slice(0, key === "code" ? 20000 : 2000);
  }
  if (Array.isArray(value)) return value.slice(0, 60).map((v) => clean(v, key));
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, clean(v, k)]));
  return value;
}

const sections = (list: Section[]) =>
  list.map((s) => ({ ...s, bgImage: s.bgImage ? safeUrl(s.bgImage) : undefined, blocks: s.blocks.map((b) => ({ ...b, props: clean(b.props) as Record<string, unknown> })) }));

export function cleanSite(input: unknown): SiteData {
  const parsed = siteSchema.safeParse(input);
  if (!parsed.success) throw new HttpError(422, parsed.error.issues[0]?.message ?? "Something on the page could not be saved.");
  const data = parsed.data as SiteData;
  if (data.pages.filter((p) => p.home).length !== 1) throw new HttpError(422, "The site needs exactly one homepage.");
  const slugs = data.pages.map((p) => p.slug);
  if (new Set(slugs).size !== slugs.length) throw new HttpError(422, "Two pages have the same web address. Rename one.");
  const out: SiteData = {
    ...data,
    pages: data.pages.map((p) => ({ ...p, url: p.url ? safeUrl(p.url) : undefined, header: { ...p.header, image: safeUrl(p.header.image) }, sections: sections(p.sections) })),
    footer: sections(data.footer),
    settings: {
      ...data.settings,
      brand: { logo: safeUrl(data.settings.brand.logo), favicon: safeUrl(data.settings.brand.favicon) },
      announcement: { ...data.settings.announcement, link: safeUrl(data.settings.announcement.link) },
    },
  };
  // Empty optional fields are left out entirely, so the database does not turn them into nulls.
  return JSON.parse(JSON.stringify(out));
}
