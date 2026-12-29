import { z } from "zod";
import { BLOCKS } from "./blocks";
import type { BlockType } from "./types";

const id = z.string().min(1).max(40);
const block = z.object({
  id,
  type: z.enum(Object.keys(BLOCKS) as [BlockType, ...BlockType[]]),
  x: z.number().int().min(0).max(11),
  y: z.number().int().min(0).max(100000),
  w: z.number().int().min(1).max(12),
  h: z.number().int().min(1).max(2000),
  props: z.record(z.string(), z.unknown()),
});
const section = z.object({
  id,
  background: z.enum(["default", "dark", "silver", "image"]),
  bgImage: z.string().max(600).nullish().transform((v) => v ?? undefined),
  animation: z.object({ type: z.enum(["none", "fade", "rise", "reveal", "orbit"]), strength: z.enum(["subtle", "bold"]) }),
  blocks: z.array(block).max(80),
});
const page = z.object({
  id,
  title: z.string().max(120),
  slug: z.string().regex(/^[a-z0-9-]*$/).max(70),
  parentId: id.nullable(),
  hidden: z.boolean(),
  home: z.boolean(),
  kind: z.enum(["page", "link", "section", "embed"]),
  url: z.string().max(2000).nullish().transform((v) => v ?? undefined),
  header: z.object({ type: z.enum(["cover", "large", "banner", "title"]), image: z.string().max(600), title: z.string().max(160) }),
  description: z.string().max(300),
  sections: z.array(section).max(60),
});
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);

export const siteSchema = z.object({
  siteName: z.string().min(1, "Give the site a name.").max(80),
  pages: z.array(page).min(1).max(200),
  footer: z.array(section).max(8),
  theme: z.object({
    preset: z.enum(["eclipse", "chrome", "christmas", "custom"]),
    accent: z.string().max(7),
    font: z.enum(["signature", "engraved", "plain"]),
    custom: z.object({ bg: hex, panel: hex, text: hex, muted: hex, accent: hex, line: hex }).nullable(),
  }),
  settings: z.object({
    navigation: z.object({ mode: z.enum(["top", "side"]), color: z.enum(["transparent", "solid"]) }),
    brand: z.object({ logo: z.string().max(600), favicon: z.string().max(600) }),
    viewerTools: z.object({ search: z.boolean(), backToTop: z.boolean() }),
    analytics: z.object({ measurementId: z.string().regex(/^(G-[A-Z0-9]{4,20})?$/, "A measurement ID looks like G-XXXXXXX.") }),
    announcement: z.object({ enabled: z.boolean(), text: z.string().max(200), link: z.string().max(600) }),
  }),
});
