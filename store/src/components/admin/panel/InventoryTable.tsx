"use client";
import Link from "next/link";
import { useState } from "react";
import { useAction } from "./common";
import { Empty } from "./icons";

export interface StockRow { id: string; key: string; product: string; image: string; size: string; sku: string; stock: number; state: string; published: boolean }
const rowId = (r: StockRow) => `${r.id}:${r.key}`;

export function InventoryTable({ rows }: { rows: StockRow[] }) {
  const [text, setText] = useState("");
  const [state, setState] = useState("");
  const [edits, setEdits] = useState<Record<string, { stock?: string; sku?: string }>>({});
  const [skipped, setSkipped] = useState<string[]>([]);
  const { run, busy, note } = useAction();
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = rows.filter((r) => words.every((w) => `${r.product} ${r.size} ${r.sku}`.toLowerCase().includes(w)) && (!state || r.state === state));
  const count = (s?: string) => Math.max(0, Math.floor(Number(s) || 0));
  const changes = rows.flatMap((r) => {
    const e = edits[rowId(r)];
    if (!e) return [];
    const by = e.stock === undefined ? 0 : count(e.stock) - r.stock, sku = (e.sku ?? r.sku).trim();
    return by || sku !== r.sku ? [{ id: r.id, key: r.key, by, sku }] : [];
  });
  const edit = (r: StockRow, patch: { stock?: string; sku?: string }) => setEdits({ ...edits, [rowId(r)]: { ...edits[rowId(r)], ...patch } });

  async function save() {
    setSkipped([]);
    const out = await run<{ skipped: string[] }>("/api/admin/inventory", "PUT", { changes }, "Stock saved");
    if (!out) return;
    setSkipped(out.skipped);
    setEdits({});
  }

  return (
    <>
      <div className="a-row a-toolbar">
        <input className="a-input" type="search" aria-label="Search inventory" placeholder="Search product, size, colour or SKU" value={text} onChange={(e) => setText(e.target.value)} />
        <select className="a-input" aria-label="Stock level" value={state} onChange={(e) => setState(e.target.value)}><option value="">Any stock</option><option value="low">Low</option><option value="out">Sold out</option></select>
        <button type="button" className="a-btn primary" disabled={busy || !changes.length} onClick={() => void save()}>{changes.length ? `Save ${changes.length} ${changes.length === 1 ? "change" : "changes"}` : "No changes"}</button>
        {changes.length > 0 && <button type="button" className="a-btn plain" onClick={() => setEdits({})}>Undo all</button>}
      </div>
      {note}
      {skipped.length > 0 && <div className="a-warn"><strong>Not changed:</strong><ul>{skipped.map((s) => <li key={s}>{s}</li>)}</ul></div>}
      <div className="a-card a-scroll">
        {shown.length ? (
          <table className="a-table a-tight">
            <thead><tr><th>Product</th><th>Size</th><th>SKU</th><th>In stock</th><th>Level</th></tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr key={rowId(r)}>
                  <td><Link className="a-prodname" href={`/admin/products/${r.id}`}>{r.image ? <img src={r.image} alt="" loading="lazy" /> : <i />}<span>{r.product}{!r.published && <small>Draft</small>}</span></Link></td>
                  <td>{r.size}</td>
                  <td><input className="a-input a-sku" maxLength={60} aria-label={`SKU for ${r.product}, ${r.size}`} value={edits[rowId(r)]?.sku ?? r.sku} onChange={(e) => edit(r, { sku: e.target.value })} /></td>
                  <td><input className="a-input a-count" type="number" min={0} aria-label={`Stock for ${r.product}, ${r.size}`} value={edits[rowId(r)]?.stock ?? String(r.stock)} onChange={(e) => edit(r, { stock: e.target.value })} /></td>
                  <td><span className="a-tag" data-state={r.state === "ok" ? "delivered" : r.state === "low" ? "packed" : "attention"}>{r.state === "ok" ? "Good" : r.state === "low" ? "Low" : "Sold out"}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <Empty icon="inventory">{rows.length ? "Nothing matches that." : "Add a product with sizes first."}</Empty>}
      </div>
    </>
  );
}
