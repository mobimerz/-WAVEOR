import Link from "next/link";
import { requireStaff } from "@/server/auth";
import { listProducts } from "@/server/admin";
import { Empty, Ico, PageHead } from "@/components/admin/panel/icons";

export const metadata = { title: "Products" };
export default async function Products() {
  await requireStaff();
  const list = await listProducts();
  return (
    <>
      <PageHead icon="products" title="Products" sub={`${list.length} in your catalogue`}><Link className="a-btn primary" href="/admin/products/new"><Ico name="plus" size={16} />Add product</Link></PageHead>
      {list.some((p) => p.demo) && <p className="a-warn">Products marked “Demo price” show a placeholder price. Live payments stay off until every price is real.</p>}
      <div className="a-card a-scroll">
        {list.length ? (
          <table className="a-table">
            <thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th></tr></thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id}>
                  <td><Link className="a-prodname" href={`/admin/products/${p.id}`}>{p.image ? <img src={p.image} alt="" /> : <i />}{p.name}</Link></td>
                  <td style={{ textTransform: "capitalize" }}>{p.category}</td>
                  <td>{p.price}{p.demo && <span className="a-tag" data-state="attention">Demo price</span>}</td>
                  <td>{p.stock}{p.low && <span className="a-tag" data-state="attention">Low</span>}</td>
                  <td><span className="a-tag" data-state={p.state === "On sale" ? "delivered" : p.state === "Scheduled" ? "paid" : "pending"}>{p.state}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <Empty icon="products">No products yet. Add your first one.</Empty>}
      </div>
    </>
  );
}
