import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { testPaymentsAllowed } from "@/lib/env";
import { formatMoney } from "@/lib/money";
import { db } from "@/server/db";
import { Order } from "@/server/models";
import { TestPayment } from "@/components/shop/Pieces";

export const metadata = { title: "Test payment", robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ order?: string; token?: string }> }) {
  if (!testPaymentsAllowed((await headers()).get("host"))) notFound();
  const { order: number = "", token = "" } = await searchParams;
  await db();
  const order = await Order.findOne({ number: String(number), token: String(token) });
  if (!order) notFound();
  return (
    <div className="wrap" style={{ paddingBlock: 48, maxWidth: 520 }}>
      <div className="panel" style={{ display: "grid", gap: 14, borderStyle: "dashed", borderColor: "var(--danger)" }}>
        <h1 style={{ fontSize: "1.8rem", margin: 0 }}>Test Payment</h1>
        <p style={{ margin: 0 }}><strong>This is a practice screen. No money moves.</strong> It exists only on your own computer.</p>
        <p style={{ margin: 0 }}>Order {order.number}: {formatMoney(order.total!, order.currency!)}</p>
        <TestPayment number={number} token={token} />
      </div>
    </div>
  );
}
