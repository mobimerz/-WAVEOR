/** The single list of blocks. The editor's Insert tab, the server's checks and the page renderer all use it. */
import type { Block, BlockType, Props, Section } from "./types";
import { uid } from "./id";

export interface BlockDef { label: string; group: "basic" | "google" | "store" | "more"; w: number; h: number; defaults: Props }

export const BLOCKS: Record<BlockType, BlockDef> = {
  text: { label: "Text box", group: "basic", w: 12, h: 8, defaults: { html: "<p>Click to type</p>" } },
  image: { label: "Images", group: "basic", w: 6, h: 30, defaults: { src: "", alt: "", href: "", ratio: "auto", focus: "50% 50%" } },
  embed: { label: "Embed", group: "basic", w: 12, h: 30, defaults: { code: "", url: "" } },
  collapsible: { label: "Collapsible group", group: "more", w: 12, h: 8, defaults: { title: "Heading", html: "<p>Details go here.</p>" } },
  toc: { label: "Table of contents", group: "more", w: 6, h: 12, defaults: {} },
  carousel: { label: "Image carousel", group: "more", w: 12, h: 36, defaults: { images: [] } },
  button: { label: "Button", group: "more", w: 4, h: 6, defaults: { label: "Shop now", href: "/shirts", style: "solid" } },
  divider: { label: "Divider", group: "more", w: 12, h: 3, defaults: {} },
  spacer: { label: "Spacer", group: "more", w: 12, h: 6, defaults: { size: 48 } },
  social: { label: "Social links", group: "more", w: 12, h: 6, defaults: { links: [] } },
  placeholder: { label: "Placeholder", group: "more", w: 6, h: 20, defaults: {} },
  youtube: { label: "YouTube", group: "more", w: 8, h: 34, defaults: { url: "" } },
  calendar: { label: "Calendar", group: "more", w: 12, h: 36, defaults: { url: "" } },
  map: { label: "Map", group: "more", w: 12, h: 30, defaults: { query: "" } },
  gdoc: { label: "Docs, Slides, Sheets, Forms, Charts", group: "google", w: 12, h: 36, defaults: { url: "" } },

  hero: { label: "Animated hero", group: "store", w: 12, h: 60, defaults: { logo: "/seed/logo-hero.webp", backdrop: "/seed/cosmos.webp", line: "Clothing drawn from deep space.", button: "Shop shirts", href: "/shirts" } },
  signature: { label: "Signature sequence", group: "store", w: 12, h: 60, defaults: { product: "craft-the-galaxies", title: "Craft the Galaxies", sentence: "Craft The Galaxies is our signature shirt made from pure thought and dedication", button: "Shop Craft the Galaxies" } },
  runStars: { label: "Run with the Stars", group: "store", w: 12, h: 60, defaults: { product: "run-with-the-stars", title: "Run with the Stars", button: "Shop Run with the Stars" } },
  whiteShirts: { label: "White shirts", group: "store", w: 12, h: 50, defaults: { products: ["owaveor", "owaveor-modern"], title: "The white shirts" } },
  collectionRun: { label: "Collection run", group: "store", w: 12, h: 50, defaults: { title: "The collection", collection: "" } },
  categoryTiles: { label: "Category tiles", group: "store", w: 12, h: 30, defaults: { items: [
    { label: "Shorts", image: "/seed/cat-shorts.webp", href: "/shorts" },
    { label: "Shirts", image: "/seed/cat-shirts.webp", href: "/shirts" },
    { label: "Hoodies", image: "/seed/cat-hoodies.webp", href: "/hoodies" },
    { label: "Pants", image: "/seed/cat-pants.webp", href: "/pants" },
  ] } },
  gymShorts: { label: "Gym shorts scene", group: "store", w: 12, h: 60, defaults: { product: "classic-gym-shorts", title: "Classic Gym Shorts", button: "Shop the shorts" } },
  christmas: { label: "Christmas scene", group: "store", w: 12, h: 50, defaults: { product: "christmas-classic", title: "Christmas Classic", button: "See the Christmas collection", href: "/christmas" } },
  emailSignup: { label: "Email sign-up", group: "store", w: 12, h: 18, defaults: { title: "Hear about new drops", note: "One email when something new lands.", button: "Sign me up" } },
  announcement: { label: "Announcement", group: "store", w: 12, h: 6, defaults: { text: "Write your announcement", href: "" } },
  productGrid: { label: "Product grid", group: "store", w: 12, h: 40, defaults: { category: "shirts", collection: "", title: "" } },
  singleProduct: { label: "Single product", group: "store", w: 6, h: 40, defaults: { product: "" } },
  buyBox: { label: "Size and Add to Cart", group: "store", w: 6, h: 36, defaults: { product: "" } },
};

export const newBlock = (type: BlockType, over: Partial<Block> = {}): Block => ({
  id: uid(), type, x: 0, y: 0, w: BLOCKS[type].w, h: BLOCKS[type].h, ...over,
  props: structuredClone({ ...BLOCKS[type].defaults, ...over.props }),
});

export const newSection = (blocks: Block[] = [], over: Partial<Section> = {}): Section => ({
  id: uid(), background: "default", animation: { type: "none", strength: "subtle" }, blocks, ...over,
});

/** Full-width store scenes that paint their own background. */
export const SCENES: BlockType[] = ["hero", "signature", "runStars", "whiteShirts", "collectionRun", "gymShorts", "christmas"];

/** Ready-made layouts from the Insert tab. */
export const LAYOUTS: { name: string; blocks: () => Block[] }[] = [
  [[6, "image"], [6, "text"]],
  [[6, "image", "text"], [6, "image", "text"]],
  [[4, "image", "image"], [8, "image"]],
  [[4, "image", "text"], [4, "image", "text"], [4, "image", "text"]],
  [[2, "image"], [4, "text"], [2, "image"], [4, "text"]],
  [[3, "image", "text"], [3, "image", "text"], [3, "image", "text"], [3, "image", "text"]],
].map((columns, i) => ({
  name: `Layout ${i + 1}`,
  blocks: () => {
    let x = 0;
    return columns.flatMap(([w, ...types]) => {
      const col = (types as BlockType[]).map((type, row) => newBlock(type, { x, y: row * 30, w: w as number }));
      x += w as number;
      return col;
    });
  },
}));
