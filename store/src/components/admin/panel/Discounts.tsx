"use client";
import { useState } from "react";
import { useAction } from "./common";
import { CardHead } from "./icons";

const EMPTY = { code: "", type: "percent", value: "", minSubtotal: "", usageLimit: "", expires: "" };

export function NewDiscount({ currency }: { currency: string }) {
  const [d, setD] = useState(EMPTY);
  const { run, busy, note } = useAction();
  const field = (key: keyof typeof EMPTY) => ({ value: d[key], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setD({ ...d, [key]: e.target.value }) });
  return (
    <form className="a-card" onSubmit={async (e) => { e.preventDefault(); if (await run("/api/admin/discounts", "POST", d, "Code created")) setD(EMPTY); }}>
      <CardHead icon="plus" title="New code" />
      <div className="a-grid3">
        <label className="a-field"><span>Code</span><input {...field("code")} required /></label>
        <label className="a-field"><span>Kind</span><select {...field("type")}><option value="percent">Percent off</option><option value="fixed">Amount off ({currency})</option></select></label>
        <label className="a-field"><span>{d.type === "percent" ? "Percent" : "Amount"}</span><input inputMode="decimal" {...field("value")} required /></label>
        <label className="a-field"><span>Minimum order (optional)</span><input inputMode="decimal" {...field("minSubtotal")} /></label>
        <label className="a-field"><span>Total uses (optional)</span><input inputMode="numeric" {...field("usageLimit")} /></label>
        <label className="a-field"><span>Last day (optional)</span><input type="date" {...field("expires")} /></label>
      </div>
      <div className="a-row"><button className="a-btn primary" disabled={busy}>Create code</button></div>
      {note}
    </form>
  );
}

export function DiscountActions({ id, code, active }: { id: string; code: string; active: boolean }) {
  const { run, busy, note } = useAction();
  return (
    <div className="a-row">
      <button type="button" className="a-btn" disabled={busy} onClick={() => void run(`/api/admin/discounts/${id}`, "PATCH", { active: !active })}>{active ? "Turn off" : "Turn on"}</button>
      <button type="button" className="a-btn plain a-error" disabled={busy} onClick={() => { if (confirm(`Delete the code ${code}?`)) void run(`/api/admin/discounts/${id}`, "DELETE"); }}>Delete</button>
      {note}
    </div>
  );
}
