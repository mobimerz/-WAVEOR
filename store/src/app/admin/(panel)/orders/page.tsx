import Link from "next/link";
import { requireStaff } from "@/server/auth";
import { listOrders, ORDER_VIEWS } from "@/server/admin";
import { OrderTable } from "@/components/admin/panel/OrderTable";
import { Ico, PageHead } from "@/components/admin/panel/icons";

export const metadata = { title: "Orders" };
export default async function Orders({ searchParams }: { searchParams: Promise<{ view?: string; q?: string }> }) {
  const user = await requireStaff();
  const { view = "handle", q = "" } = await searchParams;
  const orders = await listOrders(view, q);
  return (
    <>
      <PageHead icon="orders" title="Orders" sub="Pack, send and track every order.">{user.role === "owner" && <a className="a-btn" href="/api/admin/orders/export" download><Ico name="download" size={16} />Download spreadsheet (CSV)</a>}</PageHead>
      <div className="a-row a-filters">
        {Object.entries(ORDER_VIEWS).map(([key, [label]]) => <Link key={key} className="a-btn" aria-current={!q && view === key ? "page" : undefined} href={`/admin/orders?view=${key}`}>{label}</Link>)}
      </div>
      <form className="a-row a-search" action="/admin/orders">
        <input className="a-input" name="q" defaultValue={q} placeholder="Order number, name or email" aria-label="Search orders" />
        <button className="a-btn"><Ico name="search" size={16} />Search</button>
      </form>
      <div className="a-card"><OrderTable orders={orders} empty={q ? "No order matches that search." : "No orders here yet."} /></div>
    </>
  );
}
