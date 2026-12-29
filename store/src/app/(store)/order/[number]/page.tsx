import Link from "next/link";
import { notFound } from "next/navigation";
import { formatMoney } from "@/lib/money";
import { countryName } from "@/lib/countries";
import type { Address } from "@/lib/types";
import { currentUser, isStaff } from "@/server/auth";
import { db } from "@/server/db";
import { Order } from "@/server/models";
import { OrderWatcher } from "@/components/shop/Pieces";
import { Star } from "@/components/Star";

export const metadata = { title: "Your order", robots: { index: false } };
const TEXT: Record<string, [string, string]> = {
  pending: ["Waiting for your payment", "This page updates itself as soon as the payment is confirmed."],
  paid: ["Thank you, your order is confirmed", "We have emailed you the details."],
  packed: ["Your order is packed", "It will be on its way soon."],
  shipped: ["Your order is on its way", ""],
  delivered: ["Delivered", "Enjoy it."],
  refunded: ["Refunded", "The money goes back the way you paid."],
  cancelled: ["Payment cancelled", "Nothing was charged. Your cart is still there."],
  failed: ["The payment did not go through", "Nothing was charged. Your cart is still there."],
};

export default async function OrderPage({ params, searchParams }: { params: Promise<{ number: string }>; searchParams: Promise<{ token?: string; session_id?: string }> }) {
  const [{ number }, q, user] = await Promise.all([params, searchParams, currentUser()]);
  await db();
  const order = await Order.findOne({ number }).lean();
  // Only the holder of the private link, the account that ordered, or staff may see it.
  if (!order || !(q.token === order.token || (user && order.userId === user.id) || isStaff(user))) notFound();
  const money = (n: number) => formatMoney(n, order.currency!);
  const address = order.address as Address;
  const [title, note] = TEXT[order.status] ?? TEXT.pending;
  const unpaid = order.status === "failed" || order.status === "cancelled";
  return (
    <div className="wrap" style={{ paddingBlock: 48, maxWidth: 720, display: "grid", gap: 16 }}>
      <Star size={40} />
      <h1 style={{ fontSize: "clamp(1.8rem,4vw,3rem)", margin: 0 }}>{title}</h1>
      <p style={{ margin: 0 }}>{note} {order.tracking ? <>Tracking: <strong>{order.tracking}</strong></> : null}</p>
      <p className="note" style={{ margin: 0 }}>Order {order.number} · <span data-testid="status">{order.status}</span>{order.testMode ? " · test order" : ""}</p>
      {unpaid && <div><Link className="btn" href="/checkout">Try again</Link></div>}
      <div className="panel" style={{ display: "grid", gap: 8 }}>
        {order.items.map((i, n) => <div key={n} className="row"><span>{i.qty} × {i.name}, {i.sizeLabel}</span><span>{money(i.unitPrice! * i.qty!)}</span></div>)}
        {order.discount! > 0 && <div className="row note"><span>Discount</span><span>−{money(order.discount!)}</span></div>}
        <div className="row note"><span>Shipping</span><span>{order.shipping ? money(order.shipping) : "Free"}</span></div>
        {order.tax! > 0 && <div className="row note"><span>Tax</span><span>{money(order.tax!)}</span></div>}
        <div className="row"><strong>Total</strong><strong>{money(order.total!)}</strong></div>
      </div>
      <p className="note">Sending to {order.name}, {[address.line1, address.line2, address.city, address.region, address.postalCode, countryName(address.country)].filter(Boolean).join(", ")}</p>
      <OrderWatcher paid={!!order.paidAt} waiting={order.status === "pending"} number={order.number} token={order.token} sessionId={q.session_id ?? ""} />
    </div>
  );
}
