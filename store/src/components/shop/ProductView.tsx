"use client";
import { useEffect, useRef, useState } from "react";
import { gsap, MOTION_OK, useGSAP } from "@/lib/motion";
import type { PublicProduct } from "@/lib/types";
import { BuyBox, Price } from "../BuyBox";
import { isWhiteGarment, ProductCard } from "../ProductCard";

export function ProductView({ product, related, currency }: { product: PublicProduct; related: PublicProduct[]; currency: string }) {
  const [at, setAt] = useState(0);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const image = product.images[at] ?? product.images[0];
  const front = product.images.findIndex((i) => i.role === "front");
  const back = product.images.findIndex((i) => i.role === "back");
  const light = isWhiteGarment(product);
  const first = useRef(true);

  // The picture arrives from where it sat in the grid.
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add(MOTION_OK, () => {
      const el = root.current!.querySelector<HTMLElement>(".plate")!;
      const from = JSON.parse(sessionStorage.getItem("ow-flip") || "null") as { slug: string; x: number; y: number; w: number } | null;
      sessionStorage.removeItem("ow-flip");
      if (!from || from.slug !== product.slug) return;
      const to = el.getBoundingClientRect();
      gsap.from(el, { x: from.x - to.left, y: from.y - to.top, scale: from.w / to.width, transformOrigin: "0 0", duration: 0.55, ease: "power3.inOut" });
    });
  }, { scope: root, dependencies: [product.id] });

  useGSAP(() => {
    if (first.current) { first.current = false; return; }
    const mm = gsap.matchMedia();
    mm.add(MOTION_OK, () => { gsap.fromTo(root.current!.querySelector("#main-photo"), { rotationY: 90 }, { rotationY: 0, duration: 0.4, ease: "power2.out", transformPerspective: 1200 }); });
  }, { scope: root, dependencies: [at] });

  const move = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
  };

  return (
    <div ref={root}>
      <div className="wrap" style={{ display: "grid", gap: "clamp(20px,4vw,56px)", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))", alignItems: "start", paddingBlock: 32 }}>
        <div style={{ display: "grid", gap: 10 }}>
          <button type="button" aria-label={zoom ? "Zoom out" : "Zoom in on the print"} aria-pressed={!!zoom}
            style={{ padding: 0, border: 0, background: "none", cursor: zoom ? "zoom-out" : "zoom-in" }}
            onClick={(e) => (zoom ? setZoom(null) : setZoom(e.detail ? (() => { const r = e.currentTarget.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 }; })() : { x: 50, y: 40 }))}
            onPointerMove={zoom ? move : undefined}>
            <span className={`plate ${light ? "light" : "dark"}`}>
              {image && <img id="main-photo" src={image.url} alt={image.alt} fetchPriority="high" style={zoom ? { transform: "scale(2.4)", transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined} />}
            </span>
          </button>
          <div className="row" style={{ justifyContent: "flex-start" }}>
            {front >= 0 && back >= 0 && <button type="button" className="btn btn-line" onClick={() => { setZoom(null); setAt(at === back ? front : back); }}>{at === back ? "Show front" : "Show back"}</button>}
            {product.images.length > 1 && product.images.map((im, i) => (
              <button key={im.url} type="button" aria-label={`Photo ${i + 1}: ${im.alt}`} aria-pressed={i === at} onClick={() => { setZoom(null); setAt(i); }}
                style={{ width: 64, height: 76, padding: 0, background: light ? "#fff" : "#000", border: `1px solid ${i === at ? "var(--text)" : "var(--line)"}` }}>
                <img src={im.url} alt="" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
              </button>
            ))}
          </div>
        </div>
        <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
          <h1 style={{ fontSize: "clamp(1.8rem,4vw,3.2rem)", margin: 0 }}>{product.name}</h1>
          <p style={{ fontSize: "1.3rem", margin: 0 }}><Price product={product} currency={currency} /></p>
          <p style={{ margin: 0, maxWidth: "52ch" }}>{product.description}</p>
          <BuyBox product={product} currency={currency} imageId="main-photo" sticky onColor={(c) => { const i = product.images.findIndex((im) => im.color === c); if (i >= 0) { setZoom(null); setAt(i); } }} />
        </div>
      </div>
      {related.length > 0 && (
        <section className="wrap" style={{ paddingBlock: 48 }}>
          <h2>More from ØWAVEOR</h2>
          <div className="grid-products">{related.map((p) => <ProductCard key={p.id} product={p} currency={currency} />)}</div>
        </section>
      )}
    </div>
  );
}

/** Remembers where a product picture was, for the move from grid to page. */
export function FlipMemory() {
  useEffect(() => {
    const click = (e: MouseEvent) => {
      const card = (e.target as HTMLElement).closest<HTMLElement>("[data-flip]");
      const plate = card?.querySelector(".plate")?.getBoundingClientRect();
      if (card && plate) sessionStorage.setItem("ow-flip", JSON.stringify({ slug: card.dataset.flip, x: plate.left, y: plate.top, w: plate.width }));
    };
    document.addEventListener("click", click, true);
    return () => document.removeEventListener("click", click, true);
  }, []);
  return null;
}
