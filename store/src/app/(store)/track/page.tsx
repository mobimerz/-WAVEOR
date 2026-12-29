import { TrackForm } from "@/components/shop/Pieces";

export const metadata = { title: "Track an order" };
export default function Track() {
  return <div className="wrap" style={{ paddingBlock: 48 }}><h1>Track an order</h1><TrackForm /></div>;
}
