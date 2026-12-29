import { redirect } from "next/navigation";
import { currentUser, isStaff } from "@/server/auth";
import { ensureSeed } from "@/server/seed";
import { AuthForms, SignOut } from "@/components/shop/Pieces";

export const metadata = { title: "Sign in" };
export default async function AdminSignIn() {
  await ensureSeed();
  const user = await currentUser();
  if (isStaff(user)) redirect("/admin");
  return (
    <main style={{ minHeight: "100svh", display: "grid", placeContent: "center", padding: 24, gap: 16 }}>
      <p style={{ textAlign: "center", fontFamily: "var(--display)", fontStyle: "italic", fontWeight: 800, fontSize: "1.6rem", margin: 0 }}>ØWAVEOR</p>
      {user ? (
        <div style={{ textAlign: "center", display: "grid", gap: 12, justifyItems: "center" }}>
          <p>{user.email} cannot manage this site.</p>
          <SignOut to="/admin/sign-in" />
        </div>
      ) : <AuthForms google={false} admin />}
    </main>
  );
}
