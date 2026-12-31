import Link from "next/link";
import { requireStaff } from "@/server/auth";
import { listProducts } from "@/server/admin";
import { storeSettings } from "@/server/catalog";
import { currency } from "@/server/site";
import { ProductTable } from "@/components/admin/panel/ProductTable";
import { Ico, PageHead } from "@/components/admin/panel/icons";

export const metadata = { title: "Products" };
export default async function Products({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  await requireStaff();
  const [list, settings, { show = "" }] = await Promise.all([listProducts(), storeSettings(), searchParams]);
  return (
    <>
      <PageHead icon="products" title="Products" sub={`${list.length} in your catalogue`}><Link className="a-btn" href="/admin/inventory"><Ico name="inventory" size={16} />Inventory</Link><Link className="a-btn primary" href="/admin/products/new"><Ico name="plus" size={16} />Add product</Link></PageHead>
      {list.some((p) => p.demo) && <p className="a-warn">Products marked “Demo price” show a placeholder price. Live payments stay off until every price is real.</p>}
      <ProductTable list={list} categories={settings.categories} currency={currency()} show={String(show)} />
    </>
  );
}
