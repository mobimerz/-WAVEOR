"use client";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { formatMoney } from "@/lib/money";
import { sizeName } from "@/lib/types";
import { useCart } from "../cart";
import { Star } from "../Star";

export function CartLines() {
  const { items, quote, update, remove, removed, undo } = useCart();
  const undoBar = removed && (
    <p className="panel row" role="status" style={{ padding: 12, marginTop: 12 }}><span>Item removed.</span><button type="button" className="link" onClick={undo}>Undo</button></p>
  );
  if (!items.length) return (
    <>
      {undoBar}
      <div style={{ textAlign: "center", padding: "48px 0", display: "grid", gap: 14, justifyItems: "center" }}>
        <Star size={36} />
        <p>Your cart is empty.</p>
        <Link className="btn" href="/shirts">Shop shirts</Link>
      </div>
    </>
  );
  if (!quote) return <div style={{ padding: 48 }} role="status" aria-label="Loading your cart"><div className="spinner" /></div>;
  return (
    <>
      {undoBar}
      {quote.problems.map((p) => <p key={p} className="error" role="alert" style={{ paddingTop: 10 }}>{p}</p>)}
      <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
        <AnimatePresence initial={false}>
          {quote.lines.map((line, i) => (
            <motion.li key={`${line.productId}-${line.sizeKey}`} className="line-item" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, x: 40 }}>
              <img src={line.image} alt="" />
              <div style={{ display: "grid", gap: 8, minWidth: 0 }}>
                <div className="row" style={{ alignItems: "flex-start" }}>
                  <Link href={`/product/${line.slug}`}><strong>{line.name}</strong></Link>
                  <span>{formatMoney(line.lineTotal, quote.currency)}</span>
                </div>
                <label className="row" style={{ justifyContent: "flex-start" }}>
                  <span className="note">{line.sizes.some((s) => s.color) ? "Option" : "Size"}</span>
                  <select className="input" style={{ width: "auto", minHeight: 40, padding: "4px 8px" }} value={line.sizeKey} onChange={(e) => update(i, { sizeKey: e.target.value })}>
                    {line.sizes.map((s) => <option key={s.key} value={s.key} disabled={s.stock <= 0 && s.key !== line.sizeKey}>{sizeName(s)}{s.stock <= 0 ? " (sold out)" : ""}</option>)}
                  </select>
                </label>
                <div className="row">
                  <div className="qty">
                    <button type="button" aria-label={`One fewer ${line.name}`} onClick={() => (line.qty > 1 ? update(i, { qty: line.qty - 1 }) : remove(i))}>−</button>
                    <span>{line.qty}</span>
                    <button type="button" aria-label={`One more ${line.name}`} disabled={line.qty >= Math.min(20, line.available)} onClick={() => update(i, { qty: line.qty + 1 })}>+</button>
                  </div>
                  <button type="button" className="link" onClick={() => remove(i)}>Remove</button>
                </div>
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </>
  );
}
