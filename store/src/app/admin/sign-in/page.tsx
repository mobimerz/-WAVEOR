import { redirect } from "next/navigation";
import { currentUser, isStaff } from "@/server/auth";
import { ensureSeed } from "@/server/seed";
import { AuthForms, SignOut } from "@/components/shop/Pieces";

export const metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";
export default async function AdminSignIn() {
  await ensureSeed();
  const user = await currentUser();
  if (isStaff(user)) redirect("/admin");
  return (
    <main className="a-login">
      <div className="a-logincard">
        <img src="/seed/emblem.webp" alt="" />
        <p>ØWAVEOR <small>Store manager</small></p>
        {user ? (
          <div style={{ textAlign: "center", display: "grid", gap: 12, justifyItems: "center" }}>
            <p>{user.email} cannot manage this site.</p>
            <SignOut to="/admin/sign-in" />
          </div>
        ) : <AuthForms google={false} admin />}
      </div>
    </main>
  );
}
