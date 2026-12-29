import Link from "next/link";
import { Star } from "@/components/Star";

export default function NotFound() {
  return (
    <div style={{ minHeight: "70vh", display: "grid", placeContent: "center", justifyItems: "center", textAlign: "center", gap: 16, padding: 24 }}>
      <Star size={56} />
      <h1 style={{ margin: 0 }}>Lost in space</h1>
      <p>There is no page at this address.</p>
      <Link className="btn" href="/">Back to the store</Link>
    </div>
  );
}
