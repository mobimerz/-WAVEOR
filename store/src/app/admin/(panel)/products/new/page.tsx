import { requireStaff } from "@/server/auth";
import { currency } from "@/server/site";
import { usesBlob } from "@/server/media";
import { ProductForm } from "@/components/admin/panel/ProductForm";
import { PageHead } from "@/components/admin/panel/icons";

export const metadata = { title: "Add product" };
export default async function NewProduct() {
  await requireStaff();
  return (
    <>
      <PageHead icon="plus" title="Add product" sub="Photos, price and sizes, all on one screen." />
      <ProductForm blob={usesBlob()} currency={currency()} start={{ name: "", category: "shirts", description: "", price: "", compareAt: "", images: [], sizes: [], collections: "", status: "draft", releaseAt: null }} />
    </>
  );
}
