import { requireStaff } from "@/server/auth";
import { listCustomers } from "@/server/admin";
import { CustomerTable } from "@/components/admin/panel/Customers";
import { Day } from "@/components/admin/panel/common";
import { CardHead, Empty, Ico, PageHead } from "@/components/admin/panel/icons";

export const metadata = { title: "Customers" };
export default async function Customers() {
  const user = await requireStaff();
  const { customers, subscribers } = await listCustomers();
  const owner = user.role === "owner";
  return (
    <>
      <PageHead icon="customers" title="Customers" sub={`${customers.length} people, ${subscribers.length} on your email list`}>{owner && <a className="a-btn" href="/api/admin/export/customers" download><Ico name="download" size={16} />Download customers (CSV)</a>}</PageHead>
      <CustomerTable rows={customers} />
      <section className="a-card">
        <CardHead icon="mail" title={`Email sign-ups (${subscribers.length})`} tone="blue">{owner && subscribers.length > 0 && <a className="a-btn a-end" href="/api/admin/export/subscribers" download><Ico name="download" size={16} />Download</a>}</CardHead>
        {subscribers.length ? <ul className="a-list">{subscribers.slice(0, 100).map((s) => <li key={s.email}><span>{s.email}</span><Day iso={s.at} /></li>)}</ul> : <Empty icon="mail">Nobody has signed up yet.</Empty>}
      </section>
    </>
  );
}
