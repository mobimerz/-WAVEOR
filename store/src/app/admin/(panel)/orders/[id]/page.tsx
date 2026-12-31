import Link from "next/link";
import { notFound } from "next/navigation";
import { countryName } from "@/lib/countries";
import { formatMoney } from "@/lib/money";
import { requireStaff } from "@/server/auth";
import { getOrder, STATUS_LABEL } from "@/server/admin";
import { OrderActions, RefundBox, Timeline } from "@/components/admin/panel/OrderActions";
import { Day } from "@/components/admin/panel/common";
import { CardHead, PageHead } from "@/components/admin/panel/icons";

export const metadata = { title: "Order" };
export default async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireStaff();
  const o = await getOrder((await params).id);
  if (!o) notFound();
  const money = (n: number) => formatMoney(n, o.currency!);
  const a = o.address;
  const lines = o.items.map((i, index) => ({
    index, name: `${i.name}, ${i.sizeLabel}`, unitPrice: i.unitPrice,
    free: o.unfilled.includes(`${i.productId}:${i.sizeKey}`) ? 0 : i.qty - o.refunds.flatMap((r) => r.items).filter((r) => r.index === index).reduce((n, r) => n + r.qty, 0),
  })).filter((l) => l.free > 0);
  const events = [{ at: o.createdAt.toISOString(), by: "Store", text: "Order placed" }, ...o.events];
  return (
    <>
      <PageHead icon="orders" title={<>Order {o.number} <span className="a-tag" data-state={o.status}>{STATUS_LABEL[o.status]}</span>{o.refunded > 0 && o.status !== "refunded" && <span className="a-tag">Partly refunded</span>}</>} sub={<>{o.paidAt ? <>Paid on <Day iso={o.paidAt.toISOString()} /></> : "Not paid"}{o.testMode ? " · test order, no real money" : ""}</>}>
        <Link className="a-btn" href={`/admin/orders/${o.id}/slip`}>Packing slip</Link>
      </PageHead>
      <div className="a-two">
        <div>
          <section className="a-card">
            <CardHead icon="products" title="Items" />
            <ul className="a-list">
              {o.items.map((i, n) => <li key={n}><span className="a-prodname">{i.image ? <img src={i.image} alt="" /> : <i />}<span>{i.qty} × {i.name}<small>{i.sizeLabel}{i.sku && ` · ${i.sku}`}</small></span></span><span>{money(i.unitPrice! * i.qty!)}</span></li>)}
              {o.discount! > 0 && <li><span>Discount {o.discountCode}</span><span>−{money(o.discount!)}</span></li>}
              <li><span>Shipping</span><span>{money(o.shipping!)}</span></li>
              {o.tax! > 0 && <li><span>Tax</span><span>{money(o.tax!)}</span></li>}
              <li><strong>Total</strong><strong>{money(o.total)}</strong></li>
              {o.refunded > 0 && <li><span>Refunded</span><span>−{money(o.refunded)}</span></li>}
              {o.refunded > 0 && <li><strong>Kept</strong><strong>{money(o.total - o.refunded)}</strong></li>}
            </ul>
          </section>
          <section className="a-card">
            <CardHead icon="truck" title="Send to" tone="blue" />
            <p>{o.name}<br />{a.line1}<br />{a.line2 && <>{a.line2}<br /></>}{[a.city, a.region, a.postalCode].filter(Boolean).join(", ")}<br />{countryName(a.country)}</p>
            <p><Link href={`/admin/customers/view?email=${encodeURIComponent(o.email)}`}>{o.email}</Link><br />{a.phone}</p>
          </section>
          <Timeline id={o.id} events={events} />
        </div>
        <div>
          <OrderActions key={o.status} id={o.id} status={o.status} paid={!!o.paidAt} tracking={o.tracking} notes={o.notes} attention={o.needsAttention} />
          {user.role === "owner" && o.paidAt && o.status !== "refunded" && <RefundBox key={o.refunded} id={o.id} left={o.total - o.refunded} currency={o.currency} lines={lines} />}
        </div>
      </div>
    </>
  );
}
