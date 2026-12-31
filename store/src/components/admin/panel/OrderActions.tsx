"use client";
import { useState } from "react";
import { formatMoney, fromMinor } from "@/lib/money";
import { useAction } from "./common";
import { CardHead } from "./icons";

const STEPS = [["paid", "New"], ["packed", "Packed"], ["shipped", "Shipped"], ["delivered", "Delivered"]] as const;

export function OrderActions(o: { id: string; status: string; paid: boolean; tracking: string; notes: string; attention: string }) {
  const [tracking, setTracking] = useState(o.tracking);
  const [notes, setNotes] = useState(o.notes);
  const { run, busy, note } = useAction();
  const url = `/api/admin/orders/${o.id}`;
  const open = o.paid && o.status !== "refunded";
  return (
    <div className="a-card">
      {o.attention && (
        <div className="a-warn">
          <strong>Needs attention.</strong> {o.attention}
          <button type="button" className="a-btn" disabled={busy} onClick={() => void run(url, "PATCH", { clearAttention: true }, "Marked as sorted")}>Mark as sorted</button>
        </div>
      )}
      {open && (
        <fieldset className="a-field">
          <legend>Progress</legend>
          <div className="a-row">
            {STEPS.map(([status, label]) => <button key={status} type="button" className="a-btn" aria-pressed={o.status === status} disabled={busy}
              onClick={() => void run(url, "PATCH", { status, tracking, notes }, status === "shipped" ? "Marked as shipped. The customer has been emailed." : "Saved")}>{label}</button>)}
          </div>
          <small>Type the tracking number before choosing Shipped so it goes in the email.</small>
        </fieldset>
      )}
      <label className="a-field"><span>Tracking number</span><input value={tracking} onChange={(e) => setTracking(e.target.value)} /></label>
      <label className="a-field"><span>Private notes</span><textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} /><small>Customers never see these.</small></label>
      <div className="a-row"><button type="button" className="a-btn primary" disabled={busy} onClick={() => void run(url, "PATCH", { tracking, notes })}>Save tracking and notes</button></div>
      {note}
    </div>
  );
}

/** Money back, all of it or part. Only shown to the owner. */
export function RefundBox({ id, left, currency, lines }: { id: string; left: number; currency: string; lines: { index: number; name: string; free: number; unitPrice: number }[] }) {
  const [amount, setAmount] = useState(fromMinor(left, currency));
  const [why, setWhy] = useState("");
  const [back, setBack] = useState<Record<number, number>>(() => Object.fromEntries(lines.map((l) => [l.index, l.free])));
  const { run, busy, note } = useAction();
  const text = Number(amount) > 0 ? formatMoney(Math.round(Number(amount) * (left / Number(fromMinor(left, currency)))), currency) : "";
  return (
    <form className="a-card" onSubmit={(e) => {
      e.preventDefault();
      if (confirm(`Refund ${text} to the customer? This cannot be undone.`)) void run(`/api/admin/orders/${id}`, "POST", { amount, note: why, restock: lines.flatMap((l) => (back[l.index] ? [{ index: l.index, qty: back[l.index] }] : [])) }, "Refunded");
    }}>
      <CardHead icon="money" title="Refund" tone="rose" />
      <label className="a-field"><span>Amount ({currency})</span><input inputMode="decimal" required value={amount} onChange={(e) => setAmount(e.target.value)} /><small>Up to {formatMoney(left, currency)}. Type less for a partial refund.</small></label>
      {lines.length > 0 && (
        <fieldset className="a-field"><legend>Put back into stock</legend>
          {lines.map((l) => (
            <label key={l.index} className="a-back"><input type="number" min={0} max={l.free} aria-label={`${l.name} to put back`} value={back[l.index] ?? 0} onChange={(e) => setBack({ ...back, [l.index]: Math.min(l.free, Math.max(0, Math.floor(Number(e.target.value) || 0))) })} /><span>of {l.free} × {l.name}</span></label>
          ))}
        </fieldset>
      )}
      <label className="a-field"><span>Reason (optional)</span><input maxLength={300} value={why} onChange={(e) => setWhy(e.target.value)} /><small>Only staff see this.</small></label>
      <div className="a-row"><button className="a-btn danger" disabled={busy || !text}>Refund {text}</button></div>
      {note}
    </form>
  );
}

export function Timeline({ id, events }: { id: string; events: { at: string; by: string; text: string }[] }) {
  const [comment, setComment] = useState("");
  const { run, busy, note } = useAction();
  return (
    <section className="a-card">
      <CardHead icon="orders" title="Timeline" tone="violet" />
      <form className="a-row" onSubmit={async (e) => { e.preventDefault(); if (await run(`/api/admin/orders/${id}`, "PATCH", { comment }, "Added")) setComment(""); }}>
        <input className="a-input" aria-label="Comment for staff" placeholder="Leave a comment for staff" maxLength={1000} required value={comment} onChange={(e) => setComment(e.target.value)} />
        <button className="a-btn" disabled={busy}>Add</button>
      </form>
      {note}
      <ol className="a-timeline">
        {[...events].reverse().map((e, i) => <li key={i}><span>{e.text}</span><small>{e.by} · <time dateTime={e.at} suppressHydrationWarning>{new Date(e.at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</time></small></li>)}
      </ol>
    </section>
  );
}
