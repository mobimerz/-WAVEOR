import Link from "next/link";
import { notFound } from "next/navigation";
import { fromMinor } from "@/lib/money";
import { requireStaff } from "@/server/auth";
import { getProduct } from "@/server/admin";
import { currency } from "@/server/site";
import { storeSettings } from "@/server/catalog";
import { usesBlob } from "@/server/media";
import { ProductForm } from "@/components/admin/panel/ProductForm";
import { Ico, PageHead } from "@/components/admin/panel/icons";

export const metadata = { title: "Edit product" };
export default async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const p = await getProduct((await params).id);
  if (!p) notFound();
  const code = currency();
  const { categories } = await storeSettings();
  return (
    <>
      <PageHead icon="products" title={p.name} sub={p.status === "published" ? "On sale" : "Draft: shoppers cannot see it"}>{p.status === "published" && <Link className="a-btn" href={`/product/${p.slug}`} target="_blank"><Ico name="external" size={16} />View in store</Link>}</PageHead>
      <ProductForm key={p.id} blob={usesBlob()} currency={code} categories={categories.includes(p.category) ? categories : [...categories, p.category]} start={{
        id: p.id, updatedAt: p.updatedAt.toISOString(), demoPrice: !!p.demoPrice,
        name: p.name, category: p.category, description: p.description ?? "", price: fromMinor(p.price, code),
        compareAt: p.compareAt != null ? fromMinor(p.compareAt, code) : "",
        images: p.images.map((i) => ({ url: i.url!, alt: i.alt ?? "", role: i.role ?? "detail", color: i.color ?? "" })),
        sizes: p.sizes.map((s) => ({ size: s.key.split("~")[0], color: s.color ?? "", stock: s.stock, sku: s.sku ?? "" })),
        collections: (p.collections ?? []).join(", "), status: p.status === "published" ? "published" : "draft",
        releaseAt: p.releaseAt?.toISOString() ?? null, seoTitle: p.seoTitle, seoDescription: p.seoDescription,
      }} />
    </>
  );
}
