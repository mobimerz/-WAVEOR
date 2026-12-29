import { requireStaff } from "@/server/auth";
import { waitingOrders } from "@/server/admin";
import { Nav } from "@/components/admin/panel/common";

export const dynamic = "force-dynamic";
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaff();
  return (
    <div className="a-app">
      <Nav email={user.email} role={user.role} waiting={await waitingOrders()} />
      <main className="a-main">{children}</main>
    </div>
  );
}
