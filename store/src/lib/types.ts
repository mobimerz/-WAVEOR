/** The owner can add more in Settings. These four are the starting set. */
export type Category = string;
export const CATEGORIES: Category[] = ["shorts", "shirts", "hoodies", "pants"];

export interface ProductImage { url: string; alt: string; role: "front" | "back" | "detail"; color?: string }
/** One thing you can buy: a size, or a size in a colour. The key is "adults-M", or "adults-M~black" with a colour. */
export interface SizeStock { key: string; group: "Kids" | "Adults"; label: string; stock: number; color?: string; sku?: string }
export const sizeName = (s: Pick<SizeStock, "group" | "label" | "color">) => `${s.color ? `${s.color}, ` : ""}${s.group} ${s.label}`;

export const ALL_SIZES: Omit<SizeStock, "stock">[] = [
  ...["S", "M", "L", "XL"].map((l) => ({ key: `kids-${l}`, group: "Kids" as const, label: l })),
  ...["XS", "S", "M", "L", "XL"].map((l) => ({ key: `adults-${l}`, group: "Adults" as const, label: l })),
];

/** What shoppers (and the editor canvas) are allowed to know about a product. */
export interface PublicProduct {
  id: string;
  name: string;
  slug: string;
  category: Category;
  description: string;
  price: number;
  compareAt: number | null;
  images: ProductImage[];
  sizes: SizeStock[];
  collections: string[];
  seoTitle: string;
  seoDescription: string;
}

export type BlockType =
  | "text" | "image" | "button" | "divider" | "spacer" | "social" | "placeholder" | "embed"
  | "youtube" | "calendar" | "map" | "gdoc" | "collapsible" | "toc" | "carousel"
  | "hero" | "signature" | "runStars" | "whiteShirts" | "collectionRun" | "categoryTiles"
  | "gymShorts" | "christmas" | "emailSignup" | "announcement" | "productGrid" | "singleProduct" | "buyBox";

// Props are validated per block type by the block registry.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Props = Record<string, any>;
export interface Block { id: string; type: BlockType; x: number; y: number; w: number; h: number; props: Props }

export type AnimationType = "none" | "fade" | "rise" | "reveal" | "orbit";
export interface Section {
  id: string;
  background: "default" | "dark" | "silver" | "image";
  bgImage?: string;
  animation: { type: AnimationType; strength: "subtle" | "bold" };
  blocks: Block[];
}

export type HeaderType = "cover" | "large" | "banner" | "title";
export interface Page {
  id: string;
  title: string;
  slug: string;
  parentId: string | null;
  hidden: boolean;
  home: boolean;
  kind: "page" | "link" | "section" | "embed";
  url?: string;
  header: { type: HeaderType; image: string; title: string };
  description: string;
  sections: Section[];
}

export type ThemePreset = "eclipse" | "chrome" | "christmas" | "custom";
export interface ThemeColors { bg: string; panel: string; text: string; muted: string; accent: string; line: string }
export interface Theme {
  preset: ThemePreset;
  accent: string;
  font: "signature" | "engraved" | "plain";
  custom: ThemeColors | null;
}

export interface SiteSettings {
  navigation: { mode: "top" | "side"; color: "transparent" | "solid" };
  brand: { logo: string; favicon: string };
  viewerTools: { search: boolean; backToTop: boolean };
  analytics: { measurementId: string };
  announcement: { enabled: boolean; text: string; link: string };
}

export interface SiteData {
  siteName: string;
  pages: Page[];
  footer: Section[];
  theme: Theme;
  settings: SiteSettings;
}

export interface CartItem { productId: string; sizeKey: string; qty: number }
export interface CartLine extends CartItem {
  name: string; slug: string; image: string; sizeLabel: string;
  unitPrice: number; lineTotal: number; available: number; sizes: SizeStock[];
}
export interface Quote {
  lines: CartLine[];
  subtotal: number; discount: number; shipping: number; tax: number; total: number;
  currency: string; discountCode: string | null; discountError: string | null;
  shippingName: string | null; problems: string[]; demo: boolean;
}

export type OrderStatus = "pending" | "paid" | "packed" | "shipped" | "delivered" | "refunded" | "cancelled" | "failed";
export interface Address { line1: string; line2: string; city: string; region: string; postalCode: string; country: string; phone: string }
