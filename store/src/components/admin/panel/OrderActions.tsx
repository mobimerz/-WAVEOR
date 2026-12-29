"use client";
import { useState } from "react";
import { useAction } from "./common";

const STEPS = [["paid", "New"], ["packed", "Packed"], ["shipped", "Shipped"], ["delivered", "Delivered"]] as const;

export function OrderActions(o: { id: string; status: string; paid: boolean; tracking: string; notes: string; attention: string; total: string; owner: boolean }) {
  const [tracking, setTracking] = useState(o.tracking);
  const [notes, setNotes] = useState(o.notes);
  const [restock, setRestock] = useState(true);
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
      {open && o.owner && (
        <fieldset className="a-field a-refund">
          <legend>Refund</legend>
          <label className="a-check"><input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} />Put the items back into stock</label>
          <div className="a-row"><button type="button" className="a-btn danger" disabled={busy}
            onClick={() => { if (confirm(`Refund ${o.total} to the customer? This cannot be undone.`)) void run(url, "POST", { restock }, "Refunded"); }}>Refund {o.total}</button></div>
        </fieldset>
      )}
      {note}
    </div>
  );
}
