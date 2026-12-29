import Link from "next/link";
import { requireStaff } from "@/server/auth";
import { listCustomers } from "@/server/admin";
import { Day } from "@/components/admin/panel/common";
import { CardHead, Empty, PageHead } from "@/components/admin/panel/icons";

export const metadata = { title: "Customers" };
export default async function Customers() {
  await requireStaff();
  const { customers, subscribers } = await listCustomers();
  return (
    <>
      <PageHead icon="customers" title="Customers" sub={`${customers.length} people, ${subscribers.length} on your email list`} />
      <div className="a-card a-scroll">
        {customers.length ? (
          <table className="a-table">
            <thead><tr><th>Customer</th><th>Account</th><th>Paid orders</th><th>Spent</th><th>Last order</th></tr></thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c.email}>
                  <td><span className="a-person"><i aria-hidden="true">{(c.name || c.email)[0]?.toUpperCase()}</i><span><Link href={`/admin/orders?q=${encodeURIComponent(c.email)}`}>{c.name || c.email}</Link><small>{c.email}</small></span></span></td>
                  <td>{c.account ? "Yes" : "Guest"}</td>
                  <td>{c.orders}</td>
                  <td>{c.spent}</td>
                  <td><Day iso={c.last} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <Empty icon="customers">No customers yet.</Empty>}
      </div>
      <section className="a-card">
        <CardHead icon="mail" title={`Email sign-ups (${subscribers.length})`} tone="blue" />
        {subscribers.length ? <ul className="a-list">{subscribers.map((s) => <li key={s}>{s}</li>)}</ul> : <Empty icon="mail">Nobody has signed up yet.</Empty>}
      </section>
    </>
  );
}
