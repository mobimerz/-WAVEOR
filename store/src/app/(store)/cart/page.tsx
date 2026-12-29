import { CartPage } from "@/components/shop/Pieces";
import { SystemExtras } from "@/components/shop/SystemExtras";

export const metadata = { title: "Cart", robots: { index: false } };
export default function Cart() {
  return (
    <>
      <div className="wrap" style={{ paddingBlock: 40 }}><h1>Cart</h1><CartPage /></div>
      <SystemExtras slug="cart" />
    </>
  );
}
