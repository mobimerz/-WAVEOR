"use client";
import { useState } from "react";
import { COUNTRIES, countryName } from "@/lib/countries";
import { useAction } from "./common";
import { CardHead } from "./icons";

export interface SettingsDraft {
  shippingRates: { name: string; countries: string[]; amount: string; freeOver: string }[];
  taxPercent: number; lowStock: number; contactEmail: string; businessCountry: string; categories: string[];
  social: Record<"instagram" | "youtube" | "tiktok" | "facebook" | "x", string>;
}
const NAMES = { instagram: "Instagram", youtube: "YouTube", tiktok: "TikTok", facebook: "Facebook", x: "X" };

export function SettingsForm({ start, currency }: { start: SettingsDraft; currency: string }) {
  const [s, setS] = useState(start);
  const [category, setCategory] = useState("");
  const addCategory = () => { const name = category.trim().toLowerCase(); if (name && !s.categories.includes(name)) setS({ ...s, categories: [...s.categories, name] }); setCategory(""); };
  const { run, busy, note } = useAction();
  const rate = (i: number, patch: Partial<SettingsDraft["shippingRates"][number]>) => setS({ ...s, shippingRates: s.shippingRates.map((r, n) => (n === i ? { ...r, ...patch } : r)) });
  return (
    <form onSubmit={(e) => { e.preventDefault(); void run("/api/admin/settings", "PUT", s); }}>
      <div className="a-card">
        <CardHead icon="truck" title="Shipping" tone="blue" />
        {s.shippingRates.map((r, i) => (
          <div key={i} className="a-item a-form">
            <div className="a-grid3">
              <label className="a-field"><span>Name</span><input value={r.name} onChange={(e) => rate(i, { name: e.target.value })} /></label>
              <label className="a-field"><span>Cost ({currency})</span><input inputMode="decimal" value={r.amount} onChange={(e) => rate(i, { amount: e.target.value })} /></label>
              <label className="a-field"><span>Free for orders over (optional)</span><input inputMode="decimal" value={r.freeOver} onChange={(e) => rate(i, { freeOver: e.target.value })} /></label>
            </div>
            <div className="a-row">
              <span className="a-hint">Applies to:</span>
              {r.countries.map((c) => <button key={c} type="button" className="a-btn" aria-label={`Remove ${countryName(c)}`} onClick={() => rate(i, { countries: r.countries.filter((x) => x !== c) })}>{countryName(c)} ×</button>)}
              <select className="a-input a-add-country" aria-label={`Add a country to ${r.name}`} value="" onChange={(e) => e.target.value && rate(i, { countries: [...r.countries, e.target.value] })}>
                <option value="">Add a country…</option>
                {!r.countries.includes("*") && <option value="*">Everywhere else</option>}
                {COUNTRIES.filter((c) => !r.countries.includes(c.code)).map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
              </select>
              <button type="button" className="a-btn plain a-error" disabled={s.shippingRates.length === 1} onClick={() => setS({ ...s, shippingRates: s.shippingRates.filter((_, n) => n !== i) })}>Remove rate</button>
            </div>
          </div>
        ))}
        <div className="a-row"><button type="button" className="a-btn" onClick={() => setS({ ...s, shippingRates: [...s.shippingRates, { name: "", countries: [], amount: "0", freeOver: "" }] })}>Add a shipping rate</button></div>
        <p className="a-hint">Countries that no rate covers cannot check out.</p>
      </div>
      <div className="a-card">
        <CardHead icon="settings" title="Tax, stock and business" tone="violet" />
        <div className="a-grid3">
          <label className="a-field"><span>Tax added at checkout (%)</span><input type="number" min={0} max={100} step="0.01" value={s.taxPercent} onChange={(e) => setS({ ...s, taxPercent: Number(e.target.value) })} /><small>Ask an accountant which rate applies to you.</small></label>
          <label className="a-field"><span>Warn when a size has this many or fewer</span><input type="number" min={0} value={s.lowStock} onChange={(e) => setS({ ...s, lowStock: Math.floor(Number(e.target.value)) })} /></label>
          <label className="a-field"><span>Contact email</span><input type="email" value={s.contactEmail} onChange={(e) => setS({ ...s, contactEmail: e.target.value })} /></label>
          <label className="a-field"><span>Business country</span>
            <select value={s.businessCountry} onChange={(e) => setS({ ...s, businessCountry: e.target.value })}><option value="">Choose…</option>{COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select>
          </label>
        </div>
      </div>
      <div className="a-card">
        <CardHead icon="products" title="Product categories" tone="green" />
        <div className="a-row">
          {s.categories.map((c) => <button key={c} type="button" className="a-btn" aria-label={`Remove category ${c}`} disabled={s.categories.length === 1} onClick={() => setS({ ...s, categories: s.categories.filter((x) => x !== c) })}>{c} ×</button>)}
        </div>
        <div className="a-row">
          <input className="a-input" aria-label="New category" placeholder="New category, such as caps" maxLength={40} value={category} onChange={(e) => setCategory(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCategory(); } }} />
          <button type="button" className="a-btn" onClick={addCategory}>Add category</button>
        </div>
        <p className="a-hint">Save settings when you are done. To show a new category in your store, open Edit Site, add a page and place a product grid on it.</p>
      </div>
      <div className="a-card">
        <CardHead icon="link" title="Social links" tone="rose" />
        <div className="a-grid3">
          {(Object.keys(NAMES) as (keyof typeof NAMES)[]).map((k) => <label key={k} className="a-field"><span>{NAMES[k]}</span><input type="url" placeholder="https://" value={s.social[k]} onChange={(e) => setS({ ...s, social: { ...s.social, [k]: e.target.value } })} /></label>)}
        </div>
      </div>
      <div className="a-row"><button className="a-btn primary" disabled={busy}>Save settings</button></div>
      {note}
    </form>
  );
}

export function Staff({ people, me }: { people: { email: string; role: string }[]; me: string }) {
  const [email, setEmail] = useState("");
  const { run, busy, note } = useAction();
  return (
    <div className="a-card">
      <CardHead icon="team" title="Staff" tone="green" />
      <ul className="a-list">
        {people.map((p) => (
          <li key={p.email}><span>{p.email}<small>{p.role === "owner" ? "Owner: everything" : "Editor: site, products and order progress"}</small></span>
            {p.role === "editor" && p.email !== me && <button type="button" className="a-btn" disabled={busy} onClick={() => void run("/api/admin/share", "POST", { email: p.email, role: "none" }, "Removed")}>Remove</button>}
          </li>
        ))}
      </ul>
      <form className="a-row" onSubmit={async (e) => { e.preventDefault(); if (await run("/api/admin/share", "POST", { email, role: "editor" }, "Added as an editor")) setEmail(""); }}>
        <input className="a-input" type="email" aria-label="Email of the person to add" placeholder="Their email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <button className="a-btn primary" disabled={busy}>Add editor</button>
      </form>
      <p className="a-hint">They first create an account on the store’s Account page.</p>
      {note}
    </div>
  );
}
