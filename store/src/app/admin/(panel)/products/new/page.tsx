import { requireStaff } from "@/server/auth";
import { currency } from "@/server/site";
import { storeSettings } from "@/server/catalog";
import { usesBlob } from "@/server/media";
import { ProductForm } from "@/components/admin/panel/ProductForm";
import { PageHead } from "@/components/admin/panel/icons";

export const metadata = { title: "Add product" };
export default async function NewProduct() {
  await requireStaff();
  const { categories } = await storeSettings();
  return (
    <>
      <PageHead icon="plus" title="Add product" sub="Photos, price and sizes, all on one screen." />
      <ProductForm blob={usesBlob()} currency={currency()} categories={categories} start={{ name: "", category: categories.includes("shirts") ? "shirts" : categories[0], description: "", price: "", compareAt: "", images: [], sizes: [], collections: "", status: "draft", releaseAt: null, seoTitle: "", seoDescription: "" }} />
    </>
  );
}
