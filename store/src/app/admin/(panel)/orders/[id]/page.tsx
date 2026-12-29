import Link from "next/link";
import { notFound } from "next/navigation";
import { countryName } from "@/lib/countries";
import { formatMoney } from "@/lib/money";
import type { Address } from "@/lib/types";
import { requireStaff } from "@/server/auth";
import { getOrder, STATUS_LABEL } from "@/server/admin";
import { OrderActions } from "@/components/admin/panel/OrderActions";
import { Day } from "@/components/admin/panel/common";
import { CardHead, PageHead } from "@/components/admin/panel/icons";

export const metadata = { title: "Order" };
export default async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireStaff();
  const o = await getOrder((await params).id);
  if (!o) notFound();
  const money = (n: number) => formatMoney(n, o.currency!);
  const a = o.address as Address;
  return (
    <>
      <PageHead icon="orders" title={<>Order {o.number} <span className="a-tag" data-state={o.status}>{STATUS_LABEL[o.status]}</span></>} sub={<>{o.paidAt ? <>Paid on <Day iso={o.paidAt.toISOString()} /></> : "Not paid"}{o.testMode ? " · test order, no real money" : ""}</>}>
        <Link className="a-btn" href={`/admin/orders/${String(o._id)}/slip`}>Packing slip</Link>
      </PageHead>
      <div className="a-two">
        <div>
          <section className="a-card">
            <CardHead icon="products" title="Items" />
            <ul className="a-list">
              {o.items.map((i, n) => <li key={n}><span className="a-prodname">{i.image ? <img src={i.image} alt="" /> : <i />}<span>{i.qty} × {i.name}<small>{i.sizeLabel}</small></span></span><span>{money(i.unitPrice! * i.qty!)}</span></li>)}
              {o.discount! > 0 && <li><span>Discount {o.discountCode}</span><span>−{money(o.discount!)}</span></li>}
              <li><span>Shipping</span><span>{money(o.shipping!)}</span></li>
              {o.tax! > 0 && <li><span>Tax</span><span>{money(o.tax!)}</span></li>}
              <li><strong>Total</strong><strong>{money(o.total!)}</strong></li>
            </ul>
          </section>
          <section className="a-card">
            <CardHead icon="truck" title="Send to" tone="blue" />
            <p>{o.name}<br />{a.line1}<br />{a.line2 && <>{a.line2}<br /></>}{[a.city, a.region, a.postalCode].filter(Boolean).join(", ")}<br />{countryName(a.country)}</p>
            <p>{o.email}<br />{a.phone}</p>
          </section>
        </div>
        <OrderActions key={o.status} id={String(o._id)} status={o.status} paid={!!o.paidAt} tracking={o.tracking ?? ""} notes={o.notes ?? ""} attention={o.needsAttention ?? ""} total={money(o.total!)} owner={user.role === "owner"} />
      </div>
    </>
  );
}
