import "server-only";
import type { Address, CartItem, ProductImage, SiteData, SizeStock } from "@/lib/types";
import { Table, type Base } from "./table";

export interface ProductDoc extends Base {
  name: string; slug: string; category: string; description: string;
  price: number; compareAt: number | null; demoPrice: boolean;
  images: ProductImage[]; sizes: SizeStock[]; collections: string[];
  status: string; releaseAt: Date | null; sort: number;
}
export const Product = new Table<ProductDoc, "name" | "slug" | "category" | "demoPrice" | "status" | "releaseAt" | "sort">(
  "store_products",
  { name: "text", slug: "id", category: "id", demoPrice: "bool", status: "id", releaseAt: "date", sort: "int" },
  () => ({ description: "", compareAt: null, demoPrice: false, images: [], sizes: [], collections: [], status: "draft", releaseAt: null, sort: 0 }),
  { unique: ["slug"], index: ["status"] },
);

export interface SiteDoc extends Base { key: string; revision: number; data: SiteData; updatedBy: string | null }
export const Site = new Table<SiteDoc, "key" | "revision">("store_site", { key: "id", revision: "int" }, () => ({ revision: 1, updatedBy: null }), { unique: ["key"] });

export interface VersionDoc extends Base { data: SiteData; label: string; by: string }
export const Version = new Table<VersionDoc, "label" | "by">("store_versions", { label: "text", by: "text" }, () => ({}), { index: [] });

export interface OrderItem { productId: string; name: string; slug: string; image: string; sizeKey: string; sizeLabel: string; qty: number; unitPrice: number }
export interface OrderDoc extends Base {
  number: string; token: string; userId: string | null; email: string; name: string; address: Address; items: OrderItem[];
  subtotal: number; discount: number; shipping: number; tax: number; total: number; currency: string; discountCode: string | null;
  status: string; needsAttention: string; paidAt: Date | null; provider: string; providerRef: string | null; paymentId: string | null;
  testMode: boolean; tracking: string;
  /** "productId:sizeKey" for items that had already sold out, so a refund does not put them back into stock. */
  unfilled: string[];
  refundStartedAt: Date | null; notes: string;
}
export const Order = new Table<OrderDoc, "number" | "token" | "userId" | "email" | "name" | "total" | "status" | "needsAttention" | "paidAt" | "provider" | "providerRef" | "refundStartedAt">(
  "store_orders",
  { number: "id", token: "id", userId: "id", email: "text", name: "text", total: "int", status: "id", needsAttention: "text", paidAt: "date", provider: "id", providerRef: "id", refundStartedAt: "date" },
  () => ({ userId: null, discountCode: null, status: "pending", needsAttention: "", paidAt: null, providerRef: null, paymentId: null, tracking: "", unfilled: [], refundStartedAt: null, notes: "" }),
  { unique: ["number"], index: ["userId", "status", "paidAt", "providerRef"] },
);

export interface CartDoc extends Base { userId: string; items: CartItem[] }
export const Cart = new Table<CartDoc, "userId">("store_carts", { userId: "id" }, () => ({ items: [] }), { unique: ["userId"] });

export interface DiscountDoc extends Base { code: string; type: string; value: number; minSubtotal: number; usageLimit: number | null; used: number; expiresAt: Date | null; active: boolean }
export const Discount = new Table<DiscountDoc, "code" | "active" | "expiresAt">(
  "store_discounts", { code: "id", active: "bool", expiresAt: "date" },
  () => ({ minSubtotal: 0, usageLimit: null, used: 0, expiresAt: null, active: true }), { unique: ["code"] },
);

export interface ShippingRate { name: string; countries: string[]; amount: number; freeOver: number | null }
export interface StoreSettingsDoc extends Base { key: string; shippingRates: ShippingRate[]; taxPercent: number; lowStock: number; contactEmail: string; businessCountry: string; social: Record<string, string> }
export const StoreSettings = new Table<StoreSettingsDoc, "key">(
  "store_settings", { key: "id" },
  () => ({ shippingRates: [], taxPercent: 0, lowStock: 3, contactEmail: "", businessCountry: "", social: {} }), { unique: ["key"] },
);

/** Email addresses may be longer than a unique key allows, so the key is a fingerprint of the address. */
export interface SubscriberDoc extends Base { hash: string; email: string; source: string }
export const Subscriber = new Table<SubscriberDoc, "hash" | "email">("store_subscribers", { hash: "id", email: "text" }, () => ({ source: "" }), { unique: ["hash"] });

export interface EmailDoc extends Base { to: string; subject: string; text: string; sent: boolean }
export const Email = new Table<EmailDoc, "to" | "subject" | "sent">("store_emails", { to: "text", subject: "text", sent: "bool" }, () => ({ sent: false }));

export interface MediaDoc extends Base { url: string; name: string }
export const Media = new Table<MediaDoc, "url" | "name">("store_media", { url: "text", name: "text" }, () => ({ name: "" }));

export interface WebhookDoc extends Base { eventId: string }
export const WebhookEvent = new Table<WebhookDoc, "eventId">("store_webhooks", { eventId: "id" }, () => ({}), { unique: ["eventId"] });

export const tables = [Product, Site, Version, Order, Cart, Discount, StoreSettings, Subscriber, Email, Media, WebhookEvent];
