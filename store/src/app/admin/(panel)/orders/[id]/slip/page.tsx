import Link from "next/link";
import { notFound } from "next/navigation";
import { countryName } from "@/lib/countries";
import type { Address } from "@/lib/types";
import { requireStaff } from "@/server/auth";
import { getSite } from "@/server/catalog";
import { getOrder } from "@/server/admin";
import { PrintButton } from "@/components/admin/panel/Print";

export const metadata = { title: "Packing slip" };
export default async function Slip({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const [o, site] = await Promise.all([getOrder((await params).id), getSite()]);
  if (!o) notFound();
  const a = o.address as Address;
  return (
    <>
      <div className="a-row no-print"><Link className="a-btn" href={`/admin/orders/${o.id}`}>Back to order</Link><PrintButton /></div>
      <article className="a-card a-slip">
        <h1>{site.data.siteName}</h1>
        <p>Packing slip · Order {o.number}{o.testMode ? " · TEST ORDER" : ""}</p>
        <h2>Send to</h2>
        <p>{o.name}<br />{a.line1}<br />{a.line2 && <>{a.line2}<br /></>}{[a.city, a.region, a.postalCode].filter(Boolean).join(", ")}<br />{countryName(a.country)}<br />{a.phone}</p>
        <table className="a-table">
          <thead><tr><th>Item</th><th>Size</th><th>Quantity</th></tr></thead>
          <tbody>{o.items.map((i, n) => <tr key={n}><td>{i.name}{i.sku && <small>{i.sku}</small>}</td><td>{i.sizeLabel}</td><td>{i.qty}</td></tr>)}</tbody>
        </table>
      </article>
    </>
  );
}
