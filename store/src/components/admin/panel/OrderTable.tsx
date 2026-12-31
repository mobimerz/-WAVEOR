import Link from "next/link";
import { Day } from "./common";
import { Empty } from "./icons";

export interface OrderRow { id: string; number: string; name: string; email: string; status: string; label: string; total: string; date: string; items: number; attention: string; test: boolean; partly: boolean }

export function OrderTable({ orders, empty }: { orders: OrderRow[]; empty: string }) {
  if (!orders.length) return <Empty icon="orders">{empty}</Empty>;
  return (
    <div className="a-scroll">
      <table className="a-table">
        <thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th></tr></thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.id}>
              <td><Link href={`/admin/orders/${o.id}`}>{o.number}</Link>{o.test && <small> test</small>}</td>
              <td><Day iso={o.date} /></td>
              <td><span className="a-person"><i aria-hidden="true">{(o.name || o.email)[0]?.toUpperCase()}</i><span>{o.name}<small>{o.email}</small></span></span></td>
              <td>{o.items}</td>
              <td>{o.total}</td>
              <td><span className="a-tag" data-state={o.status}>{o.label}</span>{o.partly && <span className="a-tag">Partly refunded</span>}{o.attention && <span className="a-tag" data-state="attention">Needs attention</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
