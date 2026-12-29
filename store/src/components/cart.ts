"use client";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { CartItem, Quote } from "@/lib/types";

interface CartState {
  items: CartItem[];
  code: string;
  country: string;
  open: boolean;
  removed: { item: CartItem; index: number } | null;
  quote: Quote | null;
  setOpen: (open: boolean) => void;
  add: (item: CartItem) => void;
  update: (index: number, patch: Partial<CartItem>) => void;
  remove: (index: number) => void;
  undo: () => void;
  replace: (items: CartItem[]) => void;
  setCode: (code: string) => void;
  setCountry: (country: string) => void;
  refresh: () => Promise<void>;
}

/** Joins lines that are the same product in the same size. */
export function mergeItems(items: CartItem[]) {
  const out: CartItem[] = [];
  for (const item of items) {
    const same = out.find((i) => i.productId === item.productId && i.sizeKey === item.sizeKey);
    if (same) same.qty = Math.min(20, same.qty + item.qty);
    else out.push({ ...item });
  }
  return out;
}

let ticket = 0;
/** Nothing is written until the saved cart has been read, so a fresh page can never wipe it. */
const hydrated = () => typeof window !== "undefined" && useCart.persist.hasHydrated();
const storage = createJSONStorage(() => ({
  getItem: (name: string) => localStorage.getItem(name),
  setItem: (name: string, value: string) => { if (hydrated()) localStorage.setItem(name, value); },
  removeItem: (name: string) => localStorage.removeItem(name),
}));
export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      items: [], code: "", country: "", open: false, removed: null, quote: null,
      setOpen: (open) => set({ open }),
      add: (item) => { set({ items: mergeItems([...get().items, item]), removed: null }); void get().refresh(); },
      update: (index, patch) => { set({ items: mergeItems(get().items.map((i, n) => (n === index ? { ...i, ...patch } : i))) }); void get().refresh(); },
      remove: (index) => { const item = get().items[index]; set({ items: get().items.filter((_, n) => n !== index), removed: { item, index } }); void get().refresh(); },
      undo: () => {
        const r = get().removed;
        if (!r) return;
        const items = [...get().items];
        items.splice(r.index, 0, r.item);
        set({ items, removed: null });
        void get().refresh();
      },
      replace: (items) => { set({ items }); void get().refresh(); },
      setCode: (code) => { set({ code: code.trim().toUpperCase() }); void get().refresh(); },
      setCountry: (country) => { set({ country }); void get().refresh(); },
      refresh: async () => {
        if (!hydrated()) return;
        const mine = ++ticket;
        const { items, code, country } = get();
        const res = await fetch("/api/cart/quote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items, code, country }) }).catch(() => null);
        if (!res?.ok || mine !== ticket) return;
        const quote = (await res.json()) as Quote;
        // Drop anything that is no longer on sale.
        const known = quote.lines.map(({ productId, sizeKey, qty }) => ({ productId, sizeKey, qty }));
        set({ quote, ...(known.length !== items.length ? { items: known } : {}) });
      },
    }),
    { name: "owaveor-cart", partialize: (s) => ({ items: s.items, code: s.code, country: s.country }), skipHydration: true, storage },
  ),
);

/** The garment follows an orbit path into the cart. */
export async function flyToCart(from: HTMLImageElement | null) {
  const target = document.querySelector<HTMLElement>("[data-cart-button]");
  if (!from || !target || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const { gsap } = await import("@/lib/motion");
  const a = from.getBoundingClientRect();
  const b = target.getBoundingClientRect();
  const ghost = from.cloneNode() as HTMLImageElement;
  ghost.className = "flyer";
  ghost.removeAttribute("id");
  Object.assign(ghost.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px`, transform: "none" });
  document.body.appendChild(ghost);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);
  await new Promise<void>((done) => {
    gsap.timeline({ onComplete: () => { ghost.remove(); done(); } })
      .to(ghost, { x: dx, duration: 0.6, ease: "power1.in" }, 0)
      .to(ghost, { y: dy, duration: 0.6, ease: "back.in(1.8)" }, 0)
      .to(ghost, { scale: 0.06, rotation: 40, opacity: 0.4, duration: 0.6, ease: "power2.in" }, 0);
    setTimeout(() => { ghost.remove(); done(); }, 900);
  });
  gsap.fromTo(target, { scale: 1.3 }, { scale: 1, duration: 0.35, ease: "back.out(3)" });
}
