"use client";
/** One renderer per block type, used by the store and by the editor canvas. */
import Link from "next/link";
import { useState } from "react";
import type { Block, PublicProduct, Section } from "@/lib/types";
import { Star } from "./Star";
import { ProductCard, Plate } from "./ProductCard";
import { BuyBox, Price } from "./BuyBox";
import { EmailSignup } from "./EmailSignup";
import { Christmas, CollectionRun, GymShorts, Hero, RunStars, Signature, WhiteShirts } from "./scenes";

export interface RenderContext {
  catalog: PublicProduct[];
  currency: string;
  social: Record<string, string>;
  sections: Section[];
  /** True on the editor canvas: nothing navigates, submits or animates. */
  inert?: boolean;
}

export const youtubeId = (url: string) => /(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/.exec(url)?.[1] ?? null;
const googleDoc = (url: string) => /^https:\/\/(docs|drive)\.google\.com\//.test(url)
  ? url.replace(/\/(edit|view)(\?.*)?(#.*)?$/, (url.includes("/forms/") ? "/viewform?embedded=true" : "/preview")) : null;

const Empty = ({ children, inert }: { children: React.ReactNode; inert?: boolean }) => (inert ? <div className="placeholder">{children}</div> : null);
const headings = (sections: Section[]) =>
  sections.flatMap((s) => s.blocks.filter((b) => b.type === "text").flatMap((b) =>
    [...String(b.props.html).matchAll(/<h([23])[^>]*>(.*?)<\/h\1>/g)].map((m) => ({ level: Number(m[1]), text: m[2].replace(/<[^>]+>/g, "") }))));
const anchor = (t: string) => t.toLowerCase().replace(/[^a-z0-9ø]+/g, "-");
const withAnchors = (html: string) => html.replace(/<h([23])([^>]*)>(.*?)<\/h\1>/g, (_, l, a, t) => `<h${l}${a} id="${anchor(t.replace(/<[^>]+>/g, ""))}">${t}</h${l}>`);

function Carousel({ images }: { images: { src: string; alt: string }[] }) {
  const [n, setN] = useState(0);
  const at = n % images.length;
  return (
    <div aria-roledescription="carousel">
      <div className="media" style={{ aspectRatio: "16/10", background: "#000" }}><img src={images[at].src} alt={images[at].alt} style={{ objectFit: "contain" }} /></div>
      <div className="row" style={{ justifyContent: "center" }}>
        <button type="button" className="icon-btn" aria-label="Previous image" onClick={() => setN(at + images.length - 1)}>‹</button>
        <span className="note">{at + 1} of {images.length}</span>
        <button type="button" className="icon-btn" aria-label="Next image" onClick={() => setN(at + 1)}>›</button>
      </div>
    </div>
  );
}

/** Embedded code runs in a sandbox with no access to the store, its cookies or the visitor. */
function Embed({ code, url }: { code: string; url: string }) {
  if (code) return <iframe className="embed-frame" title="Embedded content" sandbox="allow-scripts allow-popups allow-forms" srcDoc={code} loading="lazy" />;
  return <iframe className="embed-frame" title="Embedded page" sandbox="allow-scripts allow-popups allow-forms allow-same-origin" src={url} loading="lazy" referrerPolicy="no-referrer" />;
}

export function BlockView({ block, ctx }: { block: Block; ctx: RenderContext }) {
  const p = block.props;
  const { inert, catalog, currency } = ctx;
  const scene = { props: p, catalog, currency, inert };
  const product = catalog.find((x) => x.slug === p.product);

  switch (block.type) {
    case "text": return <div className="prose" dangerouslySetInnerHTML={{ __html: withAnchors(String(p.html ?? "")) }} />;
    case "image": {
      if (!p.src) return <Empty inert={inert}>Click to add an image</Empty>;
      const img = <span className="media" style={{ display: "block", aspectRatio: p.ratio === "auto" ? undefined : p.ratio }}><img src={p.src} alt={p.alt} loading="lazy" style={{ objectPosition: p.focus }} /></span>;
      return p.href && !inert ? <a href={p.href}>{img}</a> : img;
    }
    case "button": return <div style={{ textAlign: "center" }}><Link className={p.style === "line" ? "btn btn-line" : "btn"} href={inert ? "#" : p.href || "/"}>{p.label}</Link></div>;
    case "divider": return <div className="rule" role="separator"><Star /></div>;
    case "spacer": return <div style={{ height: Number(p.size) || 48 }} aria-hidden="true" />;
    case "social": {
      const links: { label: string; href: string }[] = p.links?.length ? p.links : Object.entries(ctx.social).filter(([, v]) => v).map(([label, href]) => ({ label, href }));
      return links.length ? <div className="row" style={{ justifyContent: "center" }}>{links.map((l) => <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer" style={{ textTransform: "capitalize" }}>{l.label}</a>)}</div> : <Empty inert={inert}>Add your social links in this block’s settings</Empty>;
    }
    case "placeholder": return <Empty inert={inert}>Placeholder. Replace it with an image or text.</Empty>;
    case "embed": return p.code || p.url ? <Embed code={p.code} url={p.url} /> : <Empty inert={inert}>Add a web address or embed code</Empty>;
    case "youtube": {
      const id = youtubeId(String(p.url));
      return id ? <iframe className="video" title="YouTube video" src={`https://www.youtube-nocookie.com/embed/${id}`} allow="encrypted-media; picture-in-picture" allowFullScreen loading="lazy" sandbox="allow-scripts allow-same-origin allow-popups allow-presentation" /> : <Empty inert={inert}>Paste a YouTube link</Empty>;
    }
    case "calendar": return /^https:\/\/calendar\.google\.com\//.test(p.url) ? <Embed code="" url={p.url} /> : <Empty inert={inert}>Paste a Google Calendar embed link</Empty>;
    case "map": return p.query ? <Embed code="" url={`https://maps.google.com/maps?q=${encodeURIComponent(p.query)}&output=embed`} /> : <Empty inert={inert}>Type an address or place</Empty>;
    case "gdoc": { const src = googleDoc(String(p.url)); return src ? <Embed code="" url={src} /> : <Empty inert={inert}>Paste a share link from Docs, Slides, Sheets or Forms</Empty>; }
    case "collapsible": return <details className="panel" open={inert || undefined}><summary style={{ cursor: "pointer", fontWeight: 650 }}>{p.title}</summary><div className="prose" style={{ paddingTop: 12 }} dangerouslySetInnerHTML={{ __html: String(p.html ?? "") }} /></details>;
    case "toc": {
      const list = headings(ctx.sections);
      return list.length ? <nav aria-label="On this page"><ul>{list.map((h, i) => <li key={i} style={{ marginLeft: (h.level - 2) * 16 }}><a href={`#${anchor(h.text)}`}>{h.text}</a></li>)}</ul></nav> : <Empty inert={inert}>Headings on this page appear here</Empty>;
    }
    case "carousel": return p.images?.length ? <Carousel images={p.images} /> : <Empty inert={inert}>Add images to the carousel</Empty>;
    case "hero": return <Hero {...scene} />;
    case "signature": return <Signature {...scene} />;
    case "runStars": return <RunStars {...scene} />;
    case "whiteShirts": return <WhiteShirts {...scene} />;
    case "collectionRun": return <CollectionRun {...scene} />;
    case "gymShorts": return <GymShorts {...scene} />;
    case "christmas": return <Christmas {...scene} />;
    case "categoryTiles": return (
      <div className="tiles">
        {(p.items as { label: string; image: string; href: string }[]).map((t) => (
          <Link key={t.label} className="tile" href={inert ? "#" : t.href} data-expand>
            <span className="tile-art"><img src={t.image} alt="" loading="lazy" /></span>
            <strong>{t.label}</strong>
          </Link>
        ))}
      </div>
    );
    case "emailSignup": return <EmailSignup title={p.title} note={p.note} button={p.button} inert={inert} />;
    case "announcement": return <div className="panel" style={{ textAlign: "center" }}>{p.href && !inert ? <a href={p.href}>{p.text}</a> : p.text}</div>;
    case "productGrid": {
      const list = catalog.filter((x) => (!p.category || x.category === p.category) && (!p.collection || x.collections.includes(p.collection)));
      return (
        <>
          {p.title ? <h2>{p.title}</h2> : null}
          {list.length ? <div className="grid-products">{list.map((x) => <ProductCard key={x.id} product={x} currency={currency} />)}</div>
            : <div className="placeholder">Nothing is on sale here yet.</div>}
        </>
      );
    }
    case "singleProduct": return product ? <div style={{ maxWidth: 420, marginInline: "auto" }}><ProductCard product={product} currency={currency} /></div> : <Empty inert={inert}>Choose a product</Empty>;
    case "buyBox": return product ? (
      <div style={{ display: "grid", gap: 12 }}>
        <Link href={`/product/${product.slug}`} style={{ maxWidth: 360 }}><Plate product={product} id={`box-${block.id}`} /></Link>
        <h3 style={{ margin: 0 }}>{product.name}</h3><Price product={product} currency={currency} />
        <BuyBox product={product} currency={currency} imageId={`box-${block.id}`} inert={inert} />
      </div>
    ) : <Empty inert={inert}>Choose a product</Empty>;
    default: return null;
  }
}
