import Link from "next/link";
import { requireStaff } from "@/server/auth";
import { dashboard } from "@/server/admin";
import { OrderTable } from "@/components/admin/panel/OrderTable";
import { CardHead, Empty, Ico, PageHead, Tile, type IconName } from "@/components/admin/panel/icons";

export const metadata = { title: "Dashboard" };
const QUICK: [string, string, IconName, "violet" | "blue" | "green" | "amber"][] = [
  ["/admin/products/new", "Add a product", "plus", "violet"],
  ["/admin/site", "Edit your site", "site", "blue"],
  ["/admin/orders", "Handle orders", "truck", "green"],
  ["/admin/discounts", "Create a discount", "discounts", "amber"],
];

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ only?: string }> }) {
  await requireStaff();
  const [d, q] = await Promise.all([dashboard(), searchParams]);
  const top = Math.max(...d.week.map((x) => x.value), 1);
  return (
    <>
      <PageHead icon="dashboard" title="Dashboard" sub="How your store is doing today.">
        <a className="a-btn" href="/" target="_blank" rel="noopener"><Ico name="external" size={16} />View store</a>
        <Link className="a-btn primary" href="/admin/products/new"><Ico name="plus" size={16} />Add product</Link>
      </PageHead>
      {q.only === "owner" && <p className="a-warn">Only the owner can open that page.</p>}
      <div className="a-stats">
        <div className="a-card a-stat lead"><Tile name="money" /><span>Sales today</span><strong>{d.salesToday}</strong><small>{d.ordersToday} paid {d.ordersToday === 1 ? "order" : "orders"}</small></div>
        <Link className="a-card a-stat" href="/admin/orders"><Tile name="orders" tone="blue" /><span>Orders to handle</span><strong>{d.toHandle.length}</strong><small>Waiting to be packed or sent</small></Link>
        <Link className="a-card a-stat" href="/admin/products"><Tile name="products" tone="green" /><span>Products on sale</span><strong>{d.productCount}</strong><small>Visible in your store</small></Link>
        <Link className="a-card a-stat" href="/admin/products?show=low"><Tile name="alert" tone="amber" /><span>Sizes low on stock</span><strong>{d.lowCount}</strong><small>Time to restock</small></Link>
      </div>
      <div className="a-split">
        <section className="a-card">
          <CardHead icon="money" title="Sales, last 7 days"><strong className="a-end">{d.weekTotal}</strong></CardHead>
          <ul className="a-chart">
            {d.week.map((x, i) => (
              <li key={i} aria-label={`${x.day}: ${x.text}`} title={x.text}>
                <span>{x.value ? x.text : ""}</span>
                <div><i style={{ height: `${Math.max(3, (x.value / top) * 100)}%` }} data-empty={!x.value || undefined} /></div>
                <small>{x.day}</small>
              </li>
            ))}
          </ul>
        </section>
        <section className="a-card">
          <CardHead icon="arrow" title="Quick actions" tone="blue" />
          <div className="a-quick">
            {QUICK.map(([href, label, icon, tone]) => <Link key={href} href={href}><Tile name={icon} tone={tone} />{label}</Link>)}
          </div>
        </section>
      </div>
      <section className="a-card">
        <CardHead icon="truck" title="Orders to handle" tone="green"><Link className="a-end" href="/admin/orders?view=all">All orders</Link></CardHead>
        <OrderTable orders={d.toHandle} empty="Nothing waiting. New paid orders appear here." />
      </section>
      <div className="a-two">
        <section className="a-card">
          <CardHead icon="alert" title="Low stock" tone="amber" />
          {d.low.length ? <ul className="a-list">{d.low.map((l) => <li key={l.id + l.size}><Link href={`/admin/products/${l.id}`}>{l.name}, {l.size}</Link><span className="a-tag" data-state={l.stock ? "packed" : "attention"}>{l.stock ? `${l.stock} left` : "Sold out"}</span></li>)}</ul> : <Empty icon="check">Everything is well stocked.</Empty>}
        </section>
        <section className="a-card">
          <CardHead icon="check" title="Before you launch" tone="rose">{d.todo.length > 0 && <span className="a-tag a-end" data-state="attention">{d.todo.length} left</span>}</CardHead>
          {d.todo.length ? <ul className="a-todo">{d.todo.map((t) => <li key={t.text}><Link href={t.href}><i aria-hidden="true" />{t.text}<Ico name="arrow" size={16} /></Link></li>)}</ul> : <Empty icon="check">Nothing left to do.</Empty>}
        </section>
      </div>
    </>
  );
}
