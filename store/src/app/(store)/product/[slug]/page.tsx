import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { env } from "@/lib/env";
import { fromMinor } from "@/lib/money";
import { getProducts } from "@/server/catalog";
import { currency } from "@/server/site";
import { ProductView } from "@/components/shop/ProductView";

type Props = { params: Promise<{ slug: string }> };
const find = async (params: Props["params"]) => {
  const { slug } = await params;
  const all = await getProducts();
  return { all, product: all.find((p) => p.slug === slug) };
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { product } = await find(params);
  if (!product) return { title: "Product not found" };
  return { title: product.seoTitle || product.name, description: product.seoDescription || product.description, alternates: { canonical: `/product/${product.slug}` }, openGraph: { title: product.name, images: product.images[0] ? [product.images[0].url] : [] } };
}

export default async function ProductPage({ params }: Props) {
  const { all, product } = await find(params);
  if (!product) notFound();
  const related = [...all.filter((p) => p.id !== product.id && p.category === product.category), ...all.filter((p) => p.category !== product.category)].slice(0, 4);
  const jsonLd = {
    "@context": "https://schema.org", "@type": "Product", name: product.name, description: product.description,
    image: product.images.map((i) => new URL(i.url, env.siteUrl).href),
    offers: { "@type": "Offer", price: fromMinor(product.price, currency()), priceCurrency: currency(), availability: `https://schema.org/${product.sizes.some((s) => s.stock > 0) ? "InStock" : "OutOfStock"}` },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <ProductView key={product.id} product={product} related={related} currency={currency()} />
    </>
  );
}
