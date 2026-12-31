"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { sizeName, type PublicProduct } from "@/lib/types";
import { formatMoney } from "@/lib/money";
import { flyToCart, useCart } from "./cart";

export function Price({ product, currency }: { product: PublicProduct; currency: string }) {
  return (
    <span>
      {product.compareAt && product.compareAt > product.price ? <s className="strike">{formatMoney(product.compareAt, currency)}</s> : null}
      {formatMoney(product.price, currency)}
    </span>
  );
}

export function BuyBox({ product, currency, imageId, inert = false, sticky = false, onColor }: { product: PublicProduct; currency: string; imageId?: string; inert?: boolean; sticky?: boolean; onColor?: (color: string) => void }) {
  const [sizeKey, setSize] = useState("");
  const colors = [...new Set(product.sizes.map((s) => s.color ?? ""))].filter(Boolean);
  const [color, setColor] = useState(() => product.sizes.find((s) => s.stock > 0)?.color ?? colors[0] ?? "");
  const [qty, setQty] = useState(1);
  const [message, setMessage] = useState("");
  const [guide, setGuide] = useState(false);
  const router = useRouter();
  const add = useCart((s) => s.add);
  const setOpen = useCart((s) => s.setOpen);
  const size = product.sizes.find((s) => s.key === sizeKey);
  const soldOut = product.sizes.every((s) => s.stock <= 0);

  async function put(buyNow: boolean) {
    if (inert) return;
    if (!size) {
      setMessage("Choose a size first");
      document.getElementById(`sizes-${product.id}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    const already = useCart.getState().items.find((i) => i.productId === product.id && i.sizeKey === sizeKey)?.qty ?? 0;
    if (already + qty > size.stock) return setMessage(size.stock === already ? "All we have in this size is already in your cart." : `Only ${size.stock} left in this size.`);
    setMessage("Added to your cart");
    add({ productId: product.id, sizeKey, qty });
    if (buyNow) return router.push("/checkout");
    await flyToCart(imageId ? (document.getElementById(imageId) as HTMLImageElement | null) : null);
    setOpen(true);
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div id={`sizes-${product.id}`} role="group" aria-label="Choose your size" style={{ display: "grid", gap: 10 }}>
        {colors.length > 0 && (
          <div role="group" aria-label="Choose your colour">
            <p className="note" style={{ marginBottom: 6 }}>Colour</p>
            <div className="sizes">
              {colors.map((c) => (
                <button key={c} type="button" className="size" style={{ width: "auto", paddingInline: 16 }} aria-pressed={c === color}
                  onClick={() => {
                    // Keeps the chosen size when the new colour has it too.
                    const same = product.sizes.find((s) => s.color === c && s.stock > 0 && s.group === size?.group && s.label === size?.label);
                    setColor(c); setSize(same?.key ?? ""); setMessage(""); onColor?.(c);
                  }}>{c}</button>
              ))}
            </div>
          </div>
        )}
        {(["Kids", "Adults"] as const).map((group) => {
          const list = product.sizes.filter((s) => s.group === group && (s.color ?? "") === color);
          return list.length ? (
            <div key={group}>
              <p className="note" style={{ marginBottom: 6 }}>{group}</p>
              <div className="sizes">
                {list.map((s) => (
                  <button key={s.key} type="button" className="size" aria-pressed={s.key === sizeKey} disabled={s.stock <= 0}
                    aria-label={`${group} ${s.label}${s.stock <= 0 ? ", sold out" : ""}`}
                    onClick={() => { setSize(s.key); setMessage(""); }}>{s.label}</button>
                ))}
              </div>
            </div>
          ) : null;
        })}
      </div>
      <div className="row">
        <span className="note">{size ? `${sizeName(size)} selected${size.stock <= 3 ? `, ${size.stock} left` : ""}` : "No size selected"}</span>
        <button type="button" className="link" aria-expanded={guide} onClick={() => setGuide(!guide)}>Size guide</button>
      </div>
      {guide && (
        <div className="panel note">
          <p>Kids sizes run S to XL and Adults sizes XS to XL.</p>
          <p style={{ margin: 0 }}>Measurements have not been added yet. <a href="/shipping">See delivery and returns</a> before you order.</p>
        </div>
      )}
      <div className="row" style={{ justifyContent: "flex-start" }}>
        <span className="note">Quantity</span>
        <div className="qty">
          <button type="button" aria-label="One fewer" onClick={() => setQty(Math.max(1, qty - 1))}>−</button>
          <span aria-live="polite">{qty}</span>
          <button type="button" aria-label="One more" onClick={() => setQty(Math.min(20, qty + 1))}>+</button>
        </div>
      </div>
      <button type="button" className="btn btn-wide" disabled={soldOut} onClick={() => void put(false)}>{soldOut ? "Sold out" : "Add to Cart"}</button>
      {!soldOut && <button type="button" className="btn btn-line btn-wide" onClick={() => void put(true)}>Buy Now</button>}
      <p role="status" className={message === "Added to your cart" ? "note" : "error"}>{message}</p>
      {sticky && !soldOut && (
        <div className="buy-bar">
          <span style={{ marginRight: "auto" }}><strong>{product.name}</strong><br /><Price product={product} currency={currency} /></span>
          <button type="button" className="btn" onClick={() => void put(false)}>{size ? "Add to Cart" : "Choose size"}</button>
        </div>
      )}
    </div>
  );
}
