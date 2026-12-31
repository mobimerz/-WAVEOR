import { requireStaff } from "@/server/auth";
import { ChangePassword } from "@/components/admin/panel/Account";
import { CardHead, PageHead } from "@/components/admin/panel/icons";

export const metadata = { title: "Your account" };
export default async function Account() {
  const user = await requireStaff();
  return (
    <>
      <PageHead icon="lock" title="Your account" sub={user.email} />
      <div className="a-two">
        <ChangePassword />
        <section className="a-card">
          <CardHead icon="team" title="Your access" tone="green" />
          <p><strong>{user.role === "owner" ? "Owner" : "Editor"}</strong></p>
          <p className="a-hint">{user.role === "owner" ? "You can do everything, including refunds, discounts, reports and settings." : "You can edit the site, products and stock, and move orders along. Refunds, discounts, reports and settings are for the owner."}</p>
        </section>
      </div>
    </>
  );
}
