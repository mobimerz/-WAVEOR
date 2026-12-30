import Link from "next/link";
import { env } from "@/lib/env";
import { formatMoney } from "@/lib/money";
import { currentUser, isStaff } from "@/server/auth";
import { db } from "@/server/db";
import { Order } from "@/server/models";
import { AuthForms, SignOut } from "@/components/shop/Pieces";
import { SystemExtras } from "@/components/shop/SystemExtras";

export const metadata = { title: "Account", robots: { index: false } };
export default async function Account() {
  const user = await currentUser();
  if (!user) return <><div className="wrap" style={{ paddingBlock: 48 }}><AuthForms google={!!(env.google.id && env.google.secret)} /></div><SystemExtras slug="account" /></>;
  await db();
  const orders = await Order.find({ userId: user.id, paidAt: { not: null } }, { sort: [["createdAt", "DESC"]], limit: 50 });
  return (
    <>
      <div className="wrap" style={{ paddingBlock: 48, display: "grid", gap: 16, maxWidth: 720 }}>
        <div className="row"><h1 style={{ margin: 0 }}>Hello, {user.name}</h1><SignOut /></div>
        <p className="note">{user.email}{isStaff(user) && <> · <Link href="/admin">Manage the site</Link></>}</p>
        <h2 style={{ fontSize: "1.5rem" }}>Your orders</h2>
        {orders.length === 0 ? <div className="placeholder">No orders yet. <Link href="/shirts">See the shirts</Link></div> : orders.map((o) => (
          <Link key={o.number} href={`/order/${o.number}`} className="panel row" style={{ textDecoration: "none" }}>
            <span><strong>{o.number}</strong><br /><span className="note">{o.createdAt.toLocaleDateString("en-GB", { dateStyle: "medium" })} · {o.status}</span></span>
            <span>{formatMoney(o.total!, o.currency!)}</span>
          </Link>
        ))}
      </div>
      <SystemExtras slug="account" />
    </>
  );
}
