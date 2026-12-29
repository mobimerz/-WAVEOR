"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { gsap, MOTION_OK, ScrollTrigger, SplitText, useGSAP, weakDevice } from "@/lib/motion";
import type { PublicProduct, Props } from "@/lib/types";
import { CosmicHero } from "./CosmicHero";
import { Star } from "./Star";
import { isWhiteGarment, Plate, ProductCard } from "./ProductCard";

export interface SceneProps { props: Props; catalog: PublicProduct[]; currency: string; inert?: boolean }

const bySlug = (catalog: PublicProduct[], slug: string) => catalog.find((p) => p.slug === slug);
const view = (p: PublicProduct, role: "front" | "back") => p.images.find((i) => i.role === role);
const details = (p: PublicProduct) => p.images.filter((i) => i.role === "detail");

function Missing({ inert }: { inert?: boolean }) {
  return inert ? <div className="placeholder">This section shows a product that is not on sale. Choose another product in its settings.</div> : null;
}

export function Hero({ props, inert }: SceneProps) {
  return <CosmicHero props={props} inert={inert} />;
}

const FLY = [[-44, -38, 26], [40, -42, 18], [-30, 34, 14], [46, 22, 30], [-48, 4, 20], [20, 40, 16], [-8, -46, 22], [32, -12, 12], [-22, -18, 10], [8, 30, 24], [44, 44, 14], [-42, 44, 18]];

export function Signature({ props, catalog, inert }: SceneProps) {
  const root = useRef<HTMLDivElement>(null);
  const product = bySlug(catalog, props.product);
  const back = product ? view(product, "back") : undefined;
  useGSAP(() => {
    if (inert || !root.current) return;
    const mm = gsap.matchMedia();
    mm.add(MOTION_OK, () => {
      const q = gsap.utils.selector(root);
      const words = new SplitText(q(".sentence"), { type: "words", aria: "auto" });
      const box = root.current!.getBoundingClientRect();
      const tl = gsap.timeline({ scrollTrigger: { trigger: root.current, start: "top top", end: "+=140%", pin: true, scrub: 0.6, anticipatePin: 1, invalidateOnRefresh: true } });
      // The shirt turns most of the way, changes to its back, and finishes the turn: it is never seen
      // edge-on. Both the angle and which side shows are worked out from one number, so scrolling back,
      // resizing the window or reloading part-way can never leave the shirt hidden.
      const [shirt] = q(".flipper");
      const [front, rear] = q(".flipper > img");
      const turn = { at: 0 };
      const draw = () => {
        if (!rear) return;
        const t = turn.at;
        const half = t < 0.5;
        gsap.set(shirt, { rotationY: half ? 72 * (2 * t) ** 2 : -72 * (2 - 2 * t) ** 2 });
        front.style.opacity = half ? "1" : "0";
        rear.style.opacity = half ? "0" : "1";
      };
      tl.fromTo(turn, { at: 0 }, { at: 1, duration: 1, ease: "none" }, 0.15);
      tl.eventCallback("onUpdate", draw);
      ScrollTrigger.addEventListener("refresh", draw);
      draw();
      tl.fromTo(q(".fly-star"), { x: 0, y: 0, scale: 0, opacity: 0 }, {
          x: (i) => (FLY[i % FLY.length][0] / 100) * box.width, y: (i) => (FLY[i % FLY.length][1] / 100) * Math.min(box.height, innerHeight),
          scale: 1, opacity: 0.85, rotation: 90, duration: 1, stagger: 0.02, ease: "power2.out",
        }, 0.3)
        .from(words.words, { opacity: 0.08, stagger: 0.06, duration: 0.2 }, 0.35);
      return () => { ScrollTrigger.removeEventListener("refresh", draw); words.revert(); front.style.opacity = ""; if (rear) rear.style.opacity = ""; };
    });
  }, { scope: root, dependencies: [product?.id, inert] });

  if (!product) return <Missing inert={inert} />;
  const front = view(product, "front") ?? product.images[0];
  return (
    <div ref={root} className="scene">
      {FLY.map((f, i) => <Star key={i} className="fly-star" size={f[2]} style={{ opacity: 0 }} />)}
      <div className="wrap scene-inner">
        <div className="split">
          <div>
            <h2>{props.title}</h2>
            <p className="sentence" style={{ fontSize: "clamp(1.15rem,2.4vw,1.6rem)", maxWidth: "26ch" }}>{props.sentence}</p>
            <Link className="btn" href={`/product/${product.slug}`}>{props.button}</Link>
          </div>
          <div className="flip-stage">
            <div className="flipper">
              <img src={cutOut(front.url)} alt={front.alt} />
              {back && <img className="back" src={cutOut(back.url)} alt={back.alt} />}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** The built-in shirt photos have cut-out versions, so the shirt turns with no box around it. */
const cutOut = (url: string) => url.replace(/^(\/seed\/craft-(?:front|back))\.webp$/, "$1-spin.webp");

/** Paths that follow the silver piping on the supplied front photo (650 by 800). */
const PIPING = ["M160 452C222 486 258 566 250 738", "M556 452C494 486 458 566 466 738", "M236 76C170 118 120 196 96 318", "M478 76C546 118 598 196 622 318"];

export function RunStars({ props, catalog, inert }: SceneProps) {
  const root = useRef<HTMLDivElement>(null);
  const product = bySlug(catalog, props.product);
  useGSAP(() => {
    if (inert) return;
    const mm = gsap.matchMedia();
    mm.add(MOTION_OK, () => {
      const q = gsap.utils.selector(root);
      const paths = q("path.piping") as unknown as SVGPathElement[];
      paths.forEach((p) => { const len = p.getTotalLength(); gsap.set(p, { strokeDasharray: `${len * 0.28} ${len * 2}`, strokeDashoffset: len * 0.3, opacity: 0 }); });
      const tl = gsap.timeline({ scrollTrigger: { trigger: q(".run-figure")[0], start: "top 70%", toggleActions: "play none none reverse" } });
      paths.forEach((p, i) => tl.to(p, { keyframes: [{ opacity: 1, duration: 0.1 }, { strokeDashoffset: -p.getTotalLength(), duration: 1.1, ease: "power1.inOut" }, { opacity: 0, duration: 0.2 }] }, i * 0.14));
      gsap.fromTo(q(".details img"), { clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0% 0)", duration: 0.7, ease: "power3.out", stagger: 0.22, scrollTrigger: { trigger: q(".details")[0], start: "top 85%" } });
    });
  }, { scope: root, dependencies: [product?.id, inert] });

  if (!product) return <Missing inert={inert} />;
  const front = view(product, "front") ?? product.images[0];
  const back = view(product, "back");
  return (
    <div ref={root} className="scene">
      <div className="wrap scene-inner">
        <div className="split">
          <div style={{ display: "grid", gap: 20 }}>
            <h2 style={{ margin: 0 }}>{props.title}</h2>
            <p style={{ maxWidth: "36ch", margin: 0 }}>{product.description}</p>
            <div><Link className="btn" href={`/product/${product.slug}`}>{props.button}</Link></div>
            {back && <img src={back.url} alt={back.alt} loading="lazy" style={{ maxWidth: 240, width: "70%" }} />}
          </div>
          <div style={{ display: "grid", gap: 8 }}>
            <div className="run-figure">
              <img src={front.url} alt={front.alt} loading="lazy" width={650} height={800} />
              {front.url === "/seed/run-front.webp" && (
                <svg viewBox="0 0 650 800" aria-hidden="true">{PIPING.map((d) => <path key={d} className="piping" d={d} />)}</svg>
              )}
            </div>
            <div className="details">{details(product).slice(0, 3).map((d) => <img key={d.url} src={d.url} alt={d.alt} loading="lazy" />)}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function WhiteShirts({ props, catalog, currency, inert }: SceneProps) {
  const root = useRef<HTMLDivElement>(null);
  const list = (props.products as string[]).map((s) => bySlug(catalog, s)).filter((p): p is PublicProduct => !!p);
  useGSAP(() => {
    if (inert) return;
    const mm = gsap.matchMedia();
    mm.add(MOTION_OK, () => {
      const q = gsap.utils.selector(root);
      gsap.fromTo(root.current, { backgroundColor: "#000000" }, { backgroundColor: "#dfe2e7", ease: "none", scrollTrigger: { trigger: root.current, start: "top 90%", end: "top 45%", scrub: true } });
      gsap.to(q(".orbit"), { rotation: (i) => (i % 2 ? -70 : 70), svgOrigin: "500 300", ease: "none", scrollTrigger: { trigger: root.current, start: "top bottom", end: "bottom top", scrub: true } });
      gsap.from(q(".card"), { y: 60, opacity: 0, stagger: 0.15, duration: 0.8, ease: "power3.out", scrollTrigger: { trigger: q(".white-grid")[0], start: "top 75%" } });
    });
  }, { scope: root, dependencies: [list.length, inert] });

  if (!list.length) return <Missing inert={inert} />;
  return (
    <div ref={root} className="scene white-scene">
      <div className="wrap scene-inner">
        <h2 style={{ justifySelf: "start", margin: 0, position: "relative" }}>{props.title}</h2>
        <div className="white-grid">
          <svg className="orbits" viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            {[[470, 130, -14], [430, 190, 8], [380, 90, 24]].map(([rx, ry, r]) => <g key={rx} className="orbit"><ellipse cx="500" cy="300" rx={rx} ry={ry} transform={`rotate(${r} 500 300)`} fill="none" stroke="#1d2026" /></g>)}
          </svg>
          {list.map((p) => <ProductCard key={p.id} product={p} currency={currency} />)}
        </div>
      </div>
    </div>
  );
}

export function CollectionRun({ props, catalog, currency, inert }: SceneProps) {
  const root = useRef<HTMLDivElement>(null);
  const list = props.collection ? catalog.filter((p) => p.collections.includes(props.collection)) : catalog;
  useGSAP(() => {
    if (inert) return;
    const mm = gsap.matchMedia();
    // Phones and tablets too: scrolling down carries the row sideways.
    mm.add(MOTION_OK, () => {
      const track = root.current!.querySelector<HTMLElement>(".run-track")!;
      const distance = () => Math.max(0, track.scrollWidth - document.documentElement.clientWidth);
      track.classList.add("pinned");
      gsap.to(track, { x: () => -distance(), ease: "none", scrollTrigger: { trigger: root.current, start: "top top", end: () => `+=${distance()}`, pin: true, scrub: 0.5, invalidateOnRefresh: true } });
      // Keyboard users: bring the focused card into view.
      const focus = (e: FocusEvent) => {
        const card = (e.target as HTMLElement).closest(".card") as HTMLElement | null;
        if (card) scrollBy({ top: card.getBoundingClientRect().left - innerWidth / 3 });
      };
      track.addEventListener("focusin", focus);
      return () => { track.classList.remove("pinned"); track.removeEventListener("focusin", focus); };
    });
  }, { scope: root, dependencies: [list.length, inert] });

  if (!list.length) return <Missing inert={inert} />;
  return (
    <div ref={root} className="scene">
      <div className="scene-inner">
        <h2 className="wrap" style={{ margin: "0 auto" }}>{props.title}</h2>
        <div style={{ overflow: "hidden" }}>
          <div className="run-track" data-lenis-prevent-touch>{list.map((p) => <ProductCard key={p.id} product={p} currency={currency} />)}</div>
        </div>
      </div>
    </div>
  );
}

export function GymShorts({ props, catalog, inert }: SceneProps) {
  const root = useRef<HTMLDivElement>(null);
  const product = bySlug(catalog, props.product);
  useGSAP(() => {
    if (inert) return;
    const mm = gsap.matchMedia();
    mm.add(MOTION_OK, () => {
      const q = gsap.utils.selector(root);
      const tl = gsap.timeline({ scrollTrigger: { trigger: q(".floor")[0], start: "top 75%", end: "bottom 35%", scrub: 0.5 } });
      tl.fromTo(q(".smoke"), { opacity: 0.9, xPercent: (i) => (i ? -20 : 20) }, { opacity: 0, xPercent: (i) => (i ? 70 : -70), duration: 0.5, ease: "power1.inOut" }, 0);
      if (q(".over").length) tl.fromTo(q(".over"), { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", duration: 0.45, ease: "none" }, 0.5);
    });
  }, { scope: root, dependencies: [product?.id, inert] });

  if (!product) return <Missing inert={inert} />;
  const front = view(product, "front") ?? product.images[0];
  const back = view(product, "back");
  return (
    <div ref={root} className="scene">
      <div className="wrap scene-inner" style={{ justifyItems: "center", textAlign: "center" }}>
        <h2 style={{ margin: 0 }}>{props.title}</h2>
        <div className="floor" style={{ width: "100%" }}>
          <img src={front.url} alt={front.alt} loading="lazy" width={1400} height={933} />
          {back && <img className="over" src={back.url === "/seed/gym-back.webp" ? "/seed/gym-back-scene.webp" : back.url} alt={back.alt} loading="lazy" style={{ clipPath: "inset(0 100% 0 0)", background: "#000" }} />}
          <span className="smoke" style={{ left: 0 }} /><span className="smoke" style={{ right: 0 }} />
        </div>
        <Link className="btn" href={`/product/${product.slug}`}>{props.button}</Link>
      </div>
    </div>
  );
}

function Snow() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const g = canvas.getContext("2d")!;
    const flakes = Array.from({ length: weakDevice() ? 30 : 80 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.8 + 0.4, v: Math.random() * 0.04 + 0.02 }));
    let frame = 0, last = performance.now(), on = false;
    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const w = (canvas.width = canvas.clientWidth), h = (canvas.height = canvas.clientHeight);
      g.fillStyle = "rgba(255,255,255,.7)";
      for (const f of flakes) {
        f.y = (f.y + f.v * dt) % 1;
        g.beginPath(); g.arc(f.x * w + Math.sin(now / 1800 + f.x * 20) * 6, f.y * h, f.r, 0, 7); g.fill();
      }
      if (on) frame = requestAnimationFrame(draw);
    };
    const io = new IntersectionObserver(([e]) => { on = e.isIntersecting; cancelAnimationFrame(frame); if (on) { last = performance.now(); frame = requestAnimationFrame(draw); } });
    io.observe(canvas);
    return () => { on = false; cancelAnimationFrame(frame); io.disconnect(); };
  }, []);
  return <canvas ref={ref} className="snow" aria-hidden="true" />;
}

export function Christmas({ props, catalog, inert }: SceneProps) {
  const product = bySlug(catalog, props.product);
  if (!product) return <Missing inert={inert} />;
  return (
    <div className="scene xmas">
      {!inert && <Snow />}
      <div className="wrap scene-inner">
        <div className="split">
          <div>
            <h2>{props.title}</h2>
            <p style={{ maxWidth: "36ch" }}>{product.description}</p>
            <Link className="btn" href={props.href || "/christmas"}>{props.button}</Link>
          </div>
          <Link href={`/product/${product.slug}`} className="white-plate">{isWhiteGarment(product) ? <Plate product={product} /> : <img src={product.images[0]?.url} alt={product.images[0]?.alt} loading="lazy" />}</Link>
        </div>
      </div>
    </div>
  );
}
