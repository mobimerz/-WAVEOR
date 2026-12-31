import Link from "next/link";
import { notFound } from "next/navigation";
import { countryName } from "@/lib/countries";
import { requireStaff } from "@/server/auth";
import { getCustomer } from "@/server/admin";
import { CustomerNotes } from "@/components/admin/panel/Customers";
import { OrderTable } from "@/components/admin/panel/OrderTable";
import { CardHead, PageHead, Tile } from "@/components/admin/panel/icons";

export const metadata = { title: "Customer" };
export default async function CustomerPage({ searchParams }: { searchParams: Promise<{ email?: string | string[] }> }) {
  await requireStaff();
  const c = await getCustomer(String((await searchParams).email ?? "").toLowerCase());
  if (!c) notFound();
  const a = c.address;
  return (
    <>
      <PageHead icon="customers" title={c.name} sub={<>{c.email} · {c.account ? "has an account" : "guest"}{c.subscribed ? " · on your email list" : ""}</>}>
        <Link className="a-btn" href="/admin/customers">All customers</Link><a className="a-btn primary" href={`mailto:${c.email}`}>Email</a>
      </PageHead>
      <div className="a-stats">
        <div className="a-card a-stat"><Tile name="money" tone="green" /><span>Spent</span><strong>{c.spent}</strong><small>After refunds</small></div>
        <div className="a-card a-stat"><Tile name="orders" tone="blue" /><span>Paid orders</span><strong>{c.paidOrders}</strong><small>{c.orders.length} started in all</small></div>
        <div className="a-card a-stat"><Tile name="reports" /><span>Average order</span><strong>{c.average}</strong><small>After refunds</small></div>
      </div>
      <section className="a-card"><CardHead icon="orders" title="Orders" tone="blue" /><OrderTable orders={c.orders} empty="No orders yet." /></section>
      <div className="a-two">
        <CustomerNotes key={c.email} email={c.email} start={{ notes: c.notes, tags: c.tags }} />
        <section className="a-card">
          <CardHead icon="truck" title="Last address" tone="green" />
          {a ? <p>{a.line1}<br />{a.line2 && <>{a.line2}<br /></>}{[a.city, a.region, a.postalCode].filter(Boolean).join(", ")}<br />{countryName(a.country)}<br />{a.phone}</p> : <p className="a-hint">No order has been placed yet.</p>}
        </section>
      </div>
    </>
  );
}
