import { currentUser } from "@/server/auth";
import { activeProvider } from "@/server/payments";
import { CheckoutForm } from "@/components/shop/Checkout";

export const metadata = { title: "Checkout", robots: { index: false } };
export default async function Checkout({ searchParams }: { searchParams: Promise<{ cancelled?: string }> }) {
  const [user, q] = await Promise.all([currentUser(), searchParams]);
  return (
    <div className="wrap" style={{ paddingBlock: 40 }}>
      <h1>Checkout</h1>
      {!user && <p className="note">You can pay as a guest. <a href="/account">Sign in</a> to keep your order history.</p>}
      <CheckoutForm email={user?.email ?? ""} cancelled={!!q.cancelled} unavailable={activeProvider().configured ? "" : "Payments are not set up yet, so orders cannot be placed."} />
    </div>
  );
}
