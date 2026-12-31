import { requireStaff } from "@/server/auth";
import { listInventory } from "@/server/admin";
import { InventoryTable } from "@/components/admin/panel/InventoryTable";
import { PageHead } from "@/components/admin/panel/icons";

export const metadata = { title: "Inventory" };
export default async function Inventory() {
  await requireStaff();
  const rows = await listInventory();
  return (
    <>
      <PageHead icon="inventory" title="Inventory" sub={`${rows.reduce((n, r) => n + r.stock, 0)} items in ${rows.length} sizes. Change as many as you like, then save once.`} />
      <InventoryTable rows={rows} />
    </>
  );
}
