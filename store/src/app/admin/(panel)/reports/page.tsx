import Link from "next/link";
import { formatMoney } from "@/lib/money";
import { requireOwner } from "@/server/auth";
import { report, reportRange } from "@/server/admin";
import { currency } from "@/server/site";
import { SalesChart } from "@/components/admin/panel/SalesChart";
import { CardHead, Empty, Ico, PageHead, type IconName } from "@/components/admin/panel/icons";

export const metadata = { title: "Reports" };
const PRESETS: [string, number][] = [["7 days", 7], ["30 days", 30], ["90 days", 90], ["12 months", 365]];

function Change({ value }: { value: number | null }) {
  if (value === null) return <small>Nothing to compare with before</small>;
  return <small>{value === 0 ? "Same as" : `${value > 0 ? "▲" : "▼"} ${Math.abs(value)}% on`} the period before</small>;
}

function Ranking({ icon, title, tone, rows, what }: { icon: IconName; title: string; tone: "violet" | "blue" | "green" | "amber" | "rose"; rows: { name: string; qty: number; text: string }[]; what: [string, string] }) {
  return (
    <section className="a-card a-scroll">
      <CardHead icon={icon} title={title} tone={tone} />
      {rows.length ? (
        <table className="a-table a-tight">
          <thead><tr><th>Name</th><th className="a-num">{what[0]}</th><th className="a-num">{what[1]}</th></tr></thead>
          <tbody>{rows.slice(0, 10).map((r) => <tr key={r.name}><td>{r.name}</td><td className="a-num">{r.qty}</td><td className="a-num">{r.text}</td></tr>)}</tbody>
        </table>
      ) : <Empty icon={icon}>Nothing in these dates.</Empty>}
    </section>
  );
}

export default async function Reports({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  await requireOwner();
  const q = await searchParams;
  const r = await report(q.from, q.to);
  const today = reportRange().to;
  const back = (days: number) => new Date(Date.parse(today) - (days - 1) * 86_400_000).toISOString().slice(0, 10);
  const max = Math.max(...r.series.map((s) => s.value), 0);
  const t = r.totals;
  return (
    <>
      <PageHead icon="reports" title="Reports" sub={`${r.from} to ${r.to}. Days run midnight to midnight UTC.`}><a className="a-btn" href={`/api/admin/export/sales?from=${r.from}&to=${r.to}`} download><Ico name="download" size={16} />Download (CSV)</a></PageHead>
      <div className="a-row a-filters">
        {PRESETS.map(([label, days]) => <Link key={days} className="a-btn" aria-current={r.to === today && r.days === days ? "page" : undefined} href={`/admin/reports?from=${back(days)}&to=${today}`}>{label}</Link>)}
        <form className="a-row" action="/admin/reports" key={r.from + r.to}>
          <input className="a-input a-date" type="date" name="from" aria-label="From" defaultValue={r.from} max={today} /><input className="a-input a-date" type="date" name="to" aria-label="To" defaultValue={r.to} max={today} />
          <button className="a-btn">Show</button>
        </form>
      </div>
      <div className="a-stats">
        <div className="a-card a-stat lead"><span>Net sales</span><strong>{t.net}</strong><Change value={t.netChange} /></div>
        <div className="a-card a-stat"><span>Paid orders</span><strong>{t.orders}</strong><Change value={t.ordersChange} /></div>
        <div className="a-card a-stat"><span>Average order</span><strong>{t.average}</strong><Change value={t.averageChange} /></div>
        <div className="a-card a-stat"><span>Refunds</span><strong>{t.refunds}</strong><small>From {t.gross} taken, {t.items} items</small></div>
      </div>
      <section className="a-card">
        <CardHead icon="money" title={`Net sales by ${r.monthly ? "month" : "day"}`} />
        {max ? <SalesChart series={r.series} top={formatMoney(max, currency())} half={formatMoney(Math.round(max / 2), currency())} /> : <Empty icon="reports">No paid orders in these dates.</Empty>}
        <p className="a-hint">Net sales include shipping and tax, minus refunds. They count on the day the order was paid.</p>
      </section>
      <div className="a-two">
        <Ranking icon="products" title="Best sellers" tone="violet" rows={r.products} what={["Sold", "Sales"]} />
        <Ranking icon="inventory" title="Sizes" tone="blue" rows={r.sizes} what={["Sold", "Sales"]} />
        <Ranking icon="site" title="Categories" tone="green" rows={r.categories} what={["Sold", "Sales"]} />
        <Ranking icon="truck" title="Countries" tone="amber" rows={r.countries} what={["Orders", "Net sales"]} />
        <Ranking icon="discounts" title="Discount codes" tone="rose" rows={r.discounts} what={["Used", "Given away"]} />
      </div>
      <p className="a-hint">Item sales are before discounts, shipping and tax. Fully refunded orders are left out.</p>
    </>
  );
}
