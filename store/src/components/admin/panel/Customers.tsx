"use client";
import Link from "next/link";
import { useState } from "react";
import { Day, useAction } from "./common";
import { CardHead, Empty } from "./icons";

interface Row { email: string; name: string; orders: number; spent: string; last: string; account: boolean }
const PAGE = 100;

export function CustomerTable({ rows }: { rows: Row[] }) {
  const [text, setText] = useState("");
  const [kind, setKind] = useState("");
  const [many, setMany] = useState(PAGE);
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = rows.filter((c) => words.every((w) => `${c.name} ${c.email}`.toLowerCase().includes(w)) && (!kind || (kind === "repeat" ? c.orders > 1 : kind === "none" ? !c.orders : c.orders > 0)));
  return (
    <>
      <div className="a-row a-toolbar">
        <input className="a-input" type="search" aria-label="Search customers" placeholder="Search name or email" value={text} onChange={(e) => setText(e.target.value)} />
        <select className="a-input" aria-label="Kind of customer" value={kind} onChange={(e) => setKind(e.target.value)}><option value="">Everyone</option><option value="bought">Has ordered</option><option value="repeat">Ordered more than once</option><option value="none">Never ordered</option></select>
      </div>
      <div className="a-card a-scroll">
        {shown.length ? (
          <table className="a-table">
            <thead><tr><th>Customer</th><th>Account</th><th>Paid orders</th><th>Spent</th><th>Last order</th></tr></thead>
            <tbody>
              {shown.slice(0, many).map((c) => (
                <tr key={c.email}>
                  <td><span className="a-person"><i aria-hidden="true">{(c.name || c.email)[0]?.toUpperCase()}</i><span><Link href={`/admin/customers/view?email=${encodeURIComponent(c.email)}`}>{c.name || c.email}</Link><small>{c.email}</small></span></span></td>
                  <td>{c.account ? "Yes" : "Guest"}</td><td>{c.orders}</td><td>{c.spent}</td><td><Day iso={c.last} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <Empty icon="customers">{rows.length ? "Nobody matches that." : "No customers yet."}</Empty>}
        {shown.length > many && <div className="a-row"><button type="button" className="a-btn" onClick={() => setMany(many + PAGE)}>Show more</button></div>}
      </div>
    </>
  );
}

export function CustomerNotes({ email, start }: { email: string; start: { notes: string; tags: string } }) {
  const [v, setV] = useState(start);
  const { run, busy, note } = useAction();
  return (
    <form className="a-card" onSubmit={(e) => { e.preventDefault(); void run("/api/admin/customers", "PUT", { email, ...v }); }}>
      <CardHead icon="customers" title="Notes" tone="amber" />
      <label className="a-field"><span>Private notes</span><textarea rows={4} maxLength={4000} value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} /><small>Customers never see these.</small></label>
      <label className="a-field"><span>Tags</span><input maxLength={300} value={v.tags} onChange={(e) => setV({ ...v, tags: e.target.value })} /><small>Separate with commas, for example: vip, wholesale</small></label>
      <div className="a-row"><button className="a-btn primary" disabled={busy}>Save notes</button></div>
      {note}
    </form>
  );
}
