"use client";
import Link from "next/link";
import { useState } from "react";
import { useAction } from "./common";
import { Empty } from "./icons";

export interface ProductRow { id: string; name: string; category: string; image: string; price: string; amount: number; demo: boolean; stock: number; low: boolean; out: boolean; state: string; search: string }

const ACTIONS = [["publish", "Put on sale"], ["draft", "Take off sale"], ["category", "Move to category"], ["price", "Set price"], ["percent", "Change price by %"], ["stock", "Add stock to every size"], ["delete", "Delete"]] as const;
type Action = (typeof ACTIONS)[number][0];
const SORTS: Record<string, (a: ProductRow, b: ProductRow) => number> = {
  shop: () => 0, name: (a, b) => a.name.localeCompare(b.name), cheap: (a, b) => a.amount - b.amount, dear: (a, b) => b.amount - a.amount, stock: (a, b) => a.stock - b.stock,
};

export function ProductTable({ list, categories, currency, show }: { list: ProductRow[]; categories: string[]; currency: string; show: string }) {
  const [text, setText] = useState("");
  const [state, setState] = useState("");
  const [category, setCategory] = useState("");
  const [stock, setStock] = useState(show === "low" ? "low" : "");
  const [sort, setSort] = useState("shop");
  const [picked, setPicked] = useState<string[]>([]);
  const [action, setAction] = useState<Action>("publish");
  const [value, setValue] = useState("");
  const [skipped, setSkipped] = useState<string[]>([]);
  const { run, busy, note } = useAction();

  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const rows = list
    .filter((p) => words.every((w) => p.search.includes(w)) && (!state || p.state === state) && (!category || p.category === category) && (!stock || (stock === "out" ? p.out : p.low)))
    .sort(SORTS[sort]);
  // Only what is on screen can be changed, so a hidden tick never surprises anyone.
  const chosen = rows.filter((p) => picked.includes(p.id));
  const all = rows.length > 0 && chosen.length === rows.length;

  async function apply() {
    setSkipped([]);
    if (action === "delete" && !confirm(`Delete ${chosen.length} ${chosen.length === 1 ? "product" : "products"}? This cannot be undone. Past orders keep their details.`)) return;
    const out = await run<{ changed: number; skipped: string[] }>("/api/admin/products/bulk", "POST", { ids: chosen.map((p) => p.id), action, value: action === "category" ? value || categories[0] : value }, "Done");
    if (!out) return;
    setSkipped(out.skipped);
    if (!out.skipped.length) setPicked([]);
  }

  return (
    <>
      <div className="a-row a-toolbar">
        <input className="a-input" type="search" aria-label="Search products" placeholder="Search name, colour, SKU or collection" value={text} onChange={(e) => setText(e.target.value)} />
        <select className="a-input" aria-label="Status" value={state} onChange={(e) => setState(e.target.value)}><option value="">Any status</option><option>On sale</option><option>Scheduled</option><option>Draft</option></select>
        <select className="a-input" aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}><option value="">All categories</option>{categories.map((c) => <option key={c} value={c}>{c}</option>)}</select>
        <select className="a-input" aria-label="Stock" value={stock} onChange={(e) => setStock(e.target.value)}><option value="">Any stock</option><option value="low">Low on stock</option><option value="out">Sold out</option></select>
        <select className="a-input" aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)}><option value="shop">Store order</option><option value="name">Name</option><option value="cheap">Lowest price</option><option value="dear">Highest price</option><option value="stock">Least stock</option></select>
      </div>
      {chosen.length > 0 && (
        <form className="a-row a-card a-bulk" onSubmit={(e) => { e.preventDefault(); void apply(); }}>
          <strong>{chosen.length} selected</strong>
          <select className="a-input" aria-label="What to do" value={action} onChange={(e) => { setAction(e.target.value as Action); setValue(""); }}>{ACTIONS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
          {action === "category" && <select className="a-input" aria-label="New category" value={value || categories[0]} onChange={(e) => setValue(e.target.value)}>{categories.map((c) => <option key={c} value={c}>{c}</option>)}</select>}
          {action === "price" && <input className="a-input" aria-label={`New price in ${currency}`} placeholder={`Price in ${currency}`} inputMode="decimal" required value={value} onChange={(e) => setValue(e.target.value)} />}
          {action === "percent" && <input className="a-input" aria-label="Percent" placeholder="10 raises, -10 lowers" required value={value} onChange={(e) => setValue(e.target.value)} />}
          {action === "stock" && <input className="a-input" aria-label="How many to add" placeholder="20 adds, -5 removes" required value={value} onChange={(e) => setValue(e.target.value)} />}
          <button className={`a-btn ${action === "delete" ? "danger" : "primary"}`} disabled={busy}>Apply</button>
          <button type="button" className="a-btn plain" onClick={() => setPicked([])}>Clear</button>
        </form>
      )}
      {note}
      {skipped.length > 0 && <div className="a-warn"><strong>Not changed:</strong><ul>{skipped.map((s) => <li key={s}>{s}</li>)}</ul></div>}
      <div className="a-card a-scroll">
        {rows.length ? (
          <table className="a-table">
            <thead><tr>
              <th className="a-pick"><input type="checkbox" aria-label="Select all shown" checked={all} onChange={() => setPicked(all ? [] : rows.map((p) => p.id))} /></th>
              <th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th>
            </tr></thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <td className="a-pick"><input type="checkbox" aria-label={`Select ${p.name}`} checked={picked.includes(p.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, p.id] : picked.filter((id) => id !== p.id))} /></td>
                  <td><Link className="a-prodname" href={`/admin/products/${p.id}`}>{p.image ? <img src={p.image} alt="" loading="lazy" /> : <i />}{p.name}</Link></td>
                  <td style={{ textTransform: "capitalize" }}>{p.category}</td>
                  <td>{p.price}{p.demo && <span className="a-tag" data-state="attention">Demo price</span>}</td>
                  <td>{p.stock}{p.out ? <span className="a-tag" data-state="attention">Sold out</span> : p.low && <span className="a-tag" data-state="packed">Low</span>}</td>
                  <td><span className="a-tag" data-state={p.state === "On sale" ? "delivered" : p.state === "Scheduled" ? "paid" : "pending"}>{p.state}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <Empty icon="products">{list.length ? "No product matches those filters." : "No products yet. Add your first one."}</Empty>}
      </div>
    </>
  );
}
