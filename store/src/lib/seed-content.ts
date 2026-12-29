import { newBlock, newSection } from "./blocks";
import type { Category, Page, ProductImage, Section, SiteData } from "./types";

const img = (name: string, alt: string, role: ProductImage["role"]): ProductImage => ({ url: `/seed/${name}.webp`, alt, role });

export const SEED_PRODUCTS: { name: string; slug: string; category: Category; description: string; images: ProductImage[]; collections: string[]; status: "draft" | "published" }[] = [
  { name: "Craft the Galaxies", slug: "craft-the-galaxies", category: "shirts", status: "published", collections: [],
    description: "Craft The Galaxies is our signature shirt made from pure thought and dedication",
    images: [img("craft-front", "Black washed shirt with the ØWAVEOR wordmark inside an orbit ring, silver stars and a spiral galaxy near the hem", "front"), img("craft-back", "Back of the black shirt scattered with silver four-point stars", "back")] },
  { name: "Run with the Stars", slug: "run-with-the-stars", category: "shirts", status: "published", collections: [],
    description: "Black performance shirt with curved side panels, silver piping and a four-point star.",
    images: [img("run-front", "Front of the black performance shirt with a small ØWAVEOR wordmark and star", "front"), img("run-back", "Back with a large four-point star and ØWAVEOR down the spine", "back"), img("run-chest", "Chest wordmark and star, close up", "detail"), img("run-sleeve", "Sleeve detail with piping", "detail"), img("run-collar", "Inside collar print", "detail")] },
  { name: "ØWAVEOR", slug: "owaveor", category: "shirts", status: "published", collections: [],
    description: "White oversized shirt with a halftone planet, orbit rings and a tall four-point star.",
    images: [img("owaveor-front", "White oversized shirt with a black halftone planet and ØWAVEOR across it", "front")] },
  { name: "ØWAVEOR Modern", slug: "owaveor-modern", category: "shirts", status: "published", collections: [],
    description: "White shirt with a large back print: chrome lettering over a dark planet, orbit rings and black smoke.",
    images: [img("modern-back", "Back of a white shirt with blade-like ØWAVEOR lettering over a dark planet", "back")] },
  { name: "Christmas Classic", slug: "christmas-classic", category: "shirts", status: "published", collections: ["christmas"],
    description: "White Christmas shirt with a large back print: a Santa hat, icicles, snowflakes, pines and red stars.",
    images: [img("xmas-back", "Back of a white shirt with the Christmas ØWAVEOR print in black and red", "back"), img("xmas-print", "The Christmas print, close up", "detail")] },
  { name: "Classic Gym Shorts", slug: "classic-gym-shorts", category: "shorts", status: "published", collections: [],
    description: "Black shorts with a drawstring, curved side panels, silver piping and a four-point star on the leg.",
    images: [img("gym-front", "Front of the black gym shorts", "front"), img("gym-back", "Back of the black gym shorts", "back")] },
  { name: "Shirt 3", slug: "shirt-3", category: "shirts", status: "draft", collections: [],
    description: "Black shirt with angled silver seam lines.",
    images: [img("shirt3-sheet", "Black shirt with angled silver seam lines, front, back and details", "front")] },
];

const rise = { type: "rise" as const, strength: "subtle" as const };
const text = (html: string, over: Partial<Section> = {}) => newSection([newBlock("text", { props: { html } })], over);
const scene = (type: Parameters<typeof newBlock>[0], props = {}) => newSection([newBlock(type, { props })]);

function page(title: string, slug: string, sections: Section[], over: Partial<Page> = {}): Page {
  return { id: slug || "home", title, slug, parentId: null, hidden: false, home: false, kind: "page",
    header: { type: "title", image: "/seed/banner.webp", title }, description: "", sections, ...over };
}

const soon = (name: string, image: string) => [
  newSection([
    newBlock("image", { x: 3, w: 6, props: { src: image, alt: `ØWAVEOR ${name}`, ratio: "1/1" } }),
    newBlock("text", { y: 40, props: { html: `<h2 style="text-align:center">${name} are coming soon</h2>` } }),
  ], { background: "dark", animation: rise }),
  scene("emailSignup", { title: `Hear when ${name.toLowerCase()} land`, note: "One email when they go on sale." }),
];

const policy = (title: string, slug: string, body: string) =>
  page(title, slug, [text(`<p><strong>Draft. Fill in every [blank] and have this checked before you sell.</strong></p>${body}`)], { hidden: true });

const grid = (category: Category) => [newSection([newBlock("productGrid", { props: { category } })], { animation: rise })];

export function seedSite(): SiteData {
  return {
    siteName: "ØWAVEOR",
    theme: { preset: "eclipse", accent: "#c9ced8", font: "signature", custom: null },
    settings: {
      navigation: { mode: "top", color: "transparent" },
      brand: { logo: "/seed/banner.webp", favicon: "" },
      viewerTools: { search: true, backToTop: true },
      analytics: { measurementId: "" },
      announcement: { enabled: false, text: "", link: "" },
    },
    pages: [
      page("Home", "", [
        scene("hero"), scene("signature"), scene("runStars"), scene("whiteShirts"), scene("collectionRun"),
        newSection([newBlock("categoryTiles")], { animation: rise }),
        scene("gymShorts"), scene("christmas"), scene("emailSignup"),
      ], { home: true, header: { type: "title", image: "", title: "" }, description: "ØWAVEOR clothing: shirts and shorts drawn from deep space." }),
      page("Shorts", "shorts", grid("shorts")),
      page("Shirts", "shirts", grid("shirts")),
      page("Hoodies", "hoodies", soon("Hoodies", "/seed/cat-hoodies.webp"), { header: { type: "title", image: "", title: "Hoodies" } }),
      page("Pants", "pants", soon("Pants", "/seed/cat-pants.webp"), { header: { type: "title", image: "", title: "Pants" } }),
      page("Cart", "cart", []),
      page("Account", "account", []),
      page("Christmas", "christmas", [
        scene("christmas", { button: "Shop Christmas Classic", href: "/product/christmas-classic" }),
        newSection([newBlock("productGrid", { props: { category: "", collection: "christmas" } })]),
      ], { hidden: true, header: { type: "title", image: "", title: "" } }),
      policy("Shipping", "shipping", "<h2>Shipping</h2><p>Orders are sent from [country] within [number] working days.</p><p>Delivery usually takes [time] to [regions]. Charges are shown at checkout.</p><p>Questions: [contact email].</p>"),
      policy("Refunds", "refunds", "<h2>Returns and refunds</h2><p>You can return unworn items within [number] days of delivery.</p><p>Return shipping is paid by [who]. Refunds reach you within [number] working days of us receiving the item.</p><p>Write to [contact email] to start a return.</p>"),
      policy("Privacy", "privacy", "<h2>Privacy</h2><p>[Business name], [address], collects your name, email, delivery address and order details to fulfil your order.</p><p>Payments are handled by [payment provider]; we never store card details.</p><p>Ask for a copy or deletion of your data at [contact email].</p>"),
      policy("Terms", "terms", "<h2>Terms of sale</h2><p>These terms apply to orders from [business name], registered in [country].</p><p>Prices are shown in [currency]. An order is accepted when payment is confirmed.</p><p>Governing law: [jurisdiction]. Contact: [contact email].</p>"),
    ],
    footer: [newSection([
      newBlock("text", { w: 6, props: { html: "<p>Clothing drawn from deep space.</p>" } }),
      newBlock("text", { x: 6, w: 3, props: { html: '<h3>Shop</h3><p><a href="/shirts">Shirts</a></p><p><a href="/shorts">Shorts</a></p><p><a href="/christmas">Christmas</a></p><p><a href="/track">Track an order</a></p>' } }),
      newBlock("text", { x: 9, w: 3, props: { html: '<h3>Help</h3><p><a href="/shipping">Shipping</a></p><p><a href="/refunds">Refunds</a></p><p><a href="/privacy">Privacy</a></p><p><a href="/terms">Terms</a></p>' } }),
      newBlock("social", { y: 20 }),
    ])],
  };
}
