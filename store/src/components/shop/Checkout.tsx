"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { COUNTRIES } from "@/lib/countries";
import { formatMoney } from "@/lib/money";
import { useCart } from "../cart";
import { CartLines } from "./CartLines";
import { Summary } from "./Summary";

type Values = Record<"email" | "name" | "line1" | "line2" | "city" | "region" | "postalCode" | "country" | "phone", string>;
const EMPTY: Values = { email: "", name: "", line1: "", line2: "", city: "", region: "", postalCode: "", country: "", phone: "" };
const KEY = "ow-checkout";

declare global { interface Window { Razorpay?: new (o: Record<string, unknown>) => { open: () => void; on: (e: string, f: () => void) => void } } }

const loadRazorpay = () => new Promise<boolean>((done) => {
  if (window.Razorpay) return done(true);
  const s = document.createElement("script");
  s.src = "https://checkout.razorpay.com/v1/checkout.js";
  s.onload = () => done(true);
  s.onerror = () => done(false);
  document.body.appendChild(s);
});

export function CheckoutForm({ email, cancelled, unavailable }: { email: string; cancelled: boolean; unavailable: string }) {
  const [values, setValues] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState(cancelled ? "Payment was cancelled. Your cart is still here." : "");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const router = useRouter();
  const { items, code, quote, setCountry } = useCart();

  // What has been typed survives a reload, a failed payment or a trip back.
  useEffect(() => {
    const saved = JSON.parse(sessionStorage.getItem(KEY) || "null") as Values | null;
    const next = { ...EMPTY, ...saved, email: saved?.email || email };
    setValues(next);
    if (next.country) setCountry(next.country);
    setReady(true);
  }, [email, setCountry]);

  const set = (name: keyof Values, value: string) => {
    const next = { ...values, [name]: value };
    setValues(next);
    sessionStorage.setItem(KEY, JSON.stringify(next));
    if (name === "country") setCountry(value);
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErrors({}); setMessage("");
    const { email, name, ...address } = values;
    const res = await fetch("/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items, code, email, name, address }) }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (!res?.ok || !data) {
      setBusy(false);
      setErrors(data?.fields ?? {});
      setMessage(data?.error ?? "You seem to be offline. Nothing was charged. Try again.");
      if (data?.fields) requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    const { start, number, token } = data;
    if (start.kind === "redirect") return void location.assign(start.url);
    if (!(await loadRazorpay())) { setBusy(false); return setMessage("The payment window did not load. Check your connection and try again."); }
    const window_ = new window.Razorpay!({
      key: start.keyId, order_id: start.orderId, amount: start.amount, currency: start.currency, name: "ØWAVEOR",
      prefill: { email, name, contact: values.phone },
      handler: async (answer: Record<string, string>) => {
        await fetch("/api/checkout/confirm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ number, token, data: answer }) });
        router.push(`/order/${number}?token=${token}`);
      },
      modal: { ondismiss: () => { setBusy(false); setMessage("Payment was cancelled. Your cart is still here."); } },
    });
    window_.on("payment.failed", () => setMessage("The payment did not go through. You can try again."));
    window_.open();
  }

  const field = (name: keyof Values, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => {
    const error = errors[name === "email" || name === "name" ? name : `address.${name}`];
    return (
      <label className="field">
        {label}
        <input {...props} name={name} value={values[name]} onChange={(e) => set(name, e.target.value)} aria-invalid={!!error} aria-describedby={error ? `e-${name}` : undefined} />
        {error && <span className="error" id={`e-${name}`}>{error}</span>}
      </label>
    );
  };

  if (quote && !items.length) return <div className="panel" style={{ textAlign: "center" }}><p>Your cart is empty.</p><Link className="btn" href="/shirts">Shop shirts</Link></div>;

  return (
    <div style={{ display: "grid", gap: 32, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))", alignItems: "start" }}>
      <form onSubmit={submit} noValidate>
        {/* Locked until the page is ready, so nothing typed early gets lost. */}
        <fieldset disabled={!ready} style={{ display: "grid", gap: 14, border: 0, padding: 0, margin: 0, minWidth: 0 }}>
        {field("email", "Email", { type: "email", autoComplete: "email" })}
        {field("name", "Full name", { autoComplete: "name" })}
        <label className="field">
          Country
          <select value={values.country} onChange={(e) => set("country", e.target.value)} aria-invalid={!!errors["address.country"]} autoComplete="country">
            <option value="">Choose a country</option>
            {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
          </select>
          {errors["address.country"] && <span className="error">{errors["address.country"]}</span>}
        </label>
        {field("line1", "Address", { autoComplete: "address-line1" })}
        {field("line2", "Apartment, suite (optional)", { autoComplete: "address-line2" })}
        <div className="two">{field("city", "City", { autoComplete: "address-level2" })}{field("region", "State or region", { autoComplete: "address-level1" })}</div>
        <div className="two">{field("postalCode", "Postal code", { autoComplete: "postal-code" })}{field("phone", "Phone", { type: "tel", autoComplete: "tel" })}</div>
        {message && <p className="error" role="alert">{message}</p>}
        {unavailable && <p className="error" role="alert">{unavailable}</p>}
        <button className="btn btn-wide" disabled={busy || !items.length || !!unavailable}>{busy ? "Opening payment…" : `Pay ${quote ? formatMoney(quote.total, quote.currency) : ""}`}</button>
        <p className="note">By paying you accept our <Link href="/terms">terms</Link> and <Link href="/privacy">privacy policy</Link>.</p>
        </fieldset>
      </form>
      <div style={{ display: "grid", gap: 16 }}>
        <div><CartLines /></div>
        <Summary />
      </div>
    </div>
  );
}
