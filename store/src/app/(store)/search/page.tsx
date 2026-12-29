import { getProducts } from "@/server/catalog";
import { currency } from "@/server/site";
import { ProductCard } from "@/components/ProductCard";

export const metadata = { title: "Search", robots: { index: false } };
export default async function Search({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const [{ q = "" }, all] = await Promise.all([searchParams, getProducts()]);
  const words = q.toLowerCase().replace(/ø/g, "o").split(/\s+/).filter(Boolean);
  const hits = words.length ? all.filter((p) => { const text = `${p.name} ${p.description} ${p.category}`.toLowerCase().replace(/ø/g, "o"); return words.every((w) => text.includes(w)); }) : all;
  return (
    <div className="wrap" style={{ paddingBlock: 40, display: "grid", gap: 24 }}>
      <h1 style={{ margin: 0 }}>Search</h1>
      <form className="row" style={{ flexWrap: "nowrap", maxWidth: 520 }} role="search">
        <input className="input" type="search" name="q" defaultValue={q} aria-label="Search products" placeholder="Search shirts and shorts" />
        <button className="btn">Search</button>
      </form>
      {words.length > 0 && <p className="note" role="status">{hits.length} {hits.length === 1 ? "result" : "results"} for “{q}”</p>}
      {hits.length ? <div className="grid-products">{hits.map((p) => <ProductCard key={p.id} product={p} currency={currency()} />)}</div> : <div className="placeholder">Nothing matched. Try “shirt” or “shorts”.</div>}
    </div>
  );
}
