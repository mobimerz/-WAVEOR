import Link from "next/link";
import type { PublicProduct } from "@/lib/types";
import { Price } from "./BuyBox";

export const isWhiteGarment = (p: PublicProduct) => /^white\b/i.test(p.description) || /white (oversized |christmas )?shirt/i.test(p.description);

export function Plate({ product, eager, id }: { product: PublicProduct; eager?: boolean; id?: string }) {
  const image = product.images[0];
  return (
    <span className={`plate ${isWhiteGarment(product) ? "light" : "dark"}`}>
      {image ? <img id={id} src={image.url} alt={image.alt} loading={eager ? "eager" : "lazy"} decoding="async" /> : <span className="note">Photo coming</span>}
    </span>
  );
}

export function ProductCard({ product, currency }: { product: PublicProduct; currency: string }) {
  const soldOut = product.sizes.every((s) => s.stock <= 0);
  return (
    <Link href={`/product/${product.slug}`} className="card" data-flip={product.slug}>
      <Plate product={product} />
      <span className="meta"><strong>{product.name}</strong>{soldOut ? <span className="note">Sold out</span> : <Price product={product} currency={currency} />}</span>
    </Link>
  );
}
