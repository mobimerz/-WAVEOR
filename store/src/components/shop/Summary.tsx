"use client";
import { useState } from "react";
import { formatMoney } from "@/lib/money";
import { useCart } from "../cart";

export function Summary({ children }: { children?: React.ReactNode }) {
  const { quote, code, setCode } = useCart();
  const [typed, setTyped] = useState("");
  if (!quote || !quote.lines.length) return null;
  const money = (n: number) => formatMoney(n, quote.currency);
  return (
    <aside className="panel" style={{ display: "grid", gap: 10, alignContent: "start" }} aria-label="Order summary">
      <form className="row" style={{ flexWrap: "nowrap" }} onSubmit={(e) => { e.preventDefault(); setCode(typed); }}>
        <input className="input" aria-label="Discount code" placeholder="Discount code" value={typed} onChange={(e) => setTyped(e.target.value)} />
        <button className="btn btn-line">Apply</button>
      </form>
      {quote.discountError && <p className="error" role="alert">{quote.discountError}</p>}
      {quote.discountCode && <p className="row note" role="status"><span>Code {quote.discountCode} applied</span><button type="button" className="link" onClick={() => { setTyped(""); setCode(""); }}>Remove</button></p>}
      {code && !quote.discountCode && !quote.discountError && <p className="note">Checking code…</p>}
      <div className="row"><span>Subtotal</span><span>{money(quote.subtotal)}</span></div>
      {quote.discount > 0 && <div className="row"><span>Discount</span><span>−{money(quote.discount)}</span></div>}
      <div className="row"><span>{quote.shippingName ?? "Shipping"}</span><span>{quote.shipping ? money(quote.shipping) : "Free"}</span></div>
      {quote.tax > 0 && <div className="row"><span>Tax</span><span>{money(quote.tax)}</span></div>}
      <div className="row" style={{ fontSize: "1.2rem", borderTop: "1px solid var(--line)", paddingTop: 10 }}><strong>Total</strong><strong data-testid="total">{money(quote.total)}</strong></div>
      {quote.demo && <p className="note">Prices shown are demo prices.</p>}
      {children}
    </aside>
  );
}
