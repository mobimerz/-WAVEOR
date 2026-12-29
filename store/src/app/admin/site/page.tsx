import { env } from "@/lib/env";
import { requireStaff } from "@/server/auth";
import { getProducts, getSite } from "@/server/catalog";
import { currency } from "@/server/site";
import { LoadEditor } from "@/components/admin/editor/Load";

export const metadata = { title: "Edit site" };
export const dynamic = "force-dynamic";
export default async function EditSite() {
  await requireStaff();
  const [draft, published, catalog] = await Promise.all([getSite("draft"), getSite("published"), getProducts()]);
  return <LoadEditor data={draft.data} revision={draft.revision} published={published.data} catalog={catalog} currency={currency()} siteUrl={env.siteUrl} />;
}
