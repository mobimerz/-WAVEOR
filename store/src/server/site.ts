import "server-only";
import { env } from "@/lib/env";
import type { Page, SiteData } from "@/lib/types";
import type { NavItem } from "@/components/shop/Shell";

export const pageHref = (p: Page) => (p.kind === "link" ? p.url || "#" : p.home ? "/" : `/${p.slug}`);
export const currency = () => env.currency;

export function navTree(data: SiteData): NavItem[] {
  const build = (parentId: string | null): NavItem[] =>
    data.pages.filter((p) => p.parentId === parentId && !p.hidden).flatMap((p) => {
      const children = build(p.id);
      // A menu section has no page of its own: its children appear in its place.
      if (p.kind === "section") return children;
      return [{ title: p.title, href: pageHref(p), external: p.kind === "link" && /^https?:/.test(p.url ?? ""), children }];
    });
  return build(null);
}
