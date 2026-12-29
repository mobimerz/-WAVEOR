"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { gsap, MOTION_OK, useGSAP } from "@/lib/motion";
import type { Props } from "@/lib/types";

/** Two tilted orbits, drawn in the logo's own coordinates (1400 × 788). The logo itself never moves. */
const ORBITS = [
  { name: "violet", cx: 640, cy: 424, rx: 752, ry: 372, tilt: -13 },
  { name: "cobalt", cx: 738, cy: 410, rx: 790, ry: 176, tilt: -17 },
] as const;

/** Each orbit is split in two, so the far half passes behind the logo and the near half in front. */
function Orbits({ half }: { half: "far" | "near" }) {
  return (
    <svg className={`orbit-layer ${half}`} viewBox="0 0 1400 788" aria-hidden="true">
      {ORBITS.map((o) => {
        const d = half === "far"
          ? `M ${o.cx - o.rx} ${o.cy} A ${o.rx} ${o.ry} 0 0 1 ${o.cx + o.rx} ${o.cy}`
          : `M ${o.cx + o.rx} ${o.cy} A ${o.rx} ${o.ry} 0 0 1 ${o.cx - o.rx} ${o.cy}`;
        return (
          <g key={o.name} className={`orbit ${o.name}`} style={{ transformOrigin: `${o.cx}px ${o.cy}px` }}>
            <g transform={`rotate(${o.tilt} ${o.cx} ${o.cy})`} fill="none" strokeLinecap="round">
              <path className="glow" d={d} />
              <path className="halo" d={d} />
              <path className="line" d={d} />
              <path className="core" d={d} />
              <path className="comet" d={d} pathLength={100} />
              <path className="spark" d={d} pathLength={100} />
            </g>
          </g>
        );
      })}
    </svg>
  );
}

export function CosmicHero({ props, inert }: { props: Props; inert?: boolean }) {
  const root = useRef<HTMLDivElement>(null);

  // The sky and rings drift a little with the pointer and the scroll. The logo stays put.
  useGSAP(() => {
    if (inert) return;
    const mm = gsap.matchMedia();
    mm.add(MOTION_OK, () => {
      gsap.to(".hero-sky", { yPercent: 9, ease: "none", scrollTrigger: { trigger: root.current, start: "top top", end: "bottom top", scrub: true } });
    });
  }, { scope: root });

  useEffect(() => {
    const el = root.current;
    if (!el || inert || !matchMedia("(prefers-reduced-motion: no-preference) and (pointer: fine)").matches) return;
    const layers = [[".hero-sky", -14], [".orbit-layer", 10], [".emblem-ring", 6]] as const;
    const movers = layers.flatMap(([selector, depth]) => gsap.utils.toArray<Element>(selector, el).map((node) => ({
      x: gsap.quickTo(node, "x", { duration: 0.9, ease: "power2.out" }), y: gsap.quickTo(node, "y", { duration: 0.9, ease: "power2.out" }), depth,
    })));
    const move = (e: PointerEvent) => {
      const px = e.clientX / innerWidth - 0.5, py = e.clientY / innerHeight - 0.5;
      movers.forEach((m) => { m.x(px * m.depth); m.y(py * m.depth); });
    };
    // Animation only runs while the hero is on screen.
    const seen = new IntersectionObserver(([entry]) => el.toggleAttribute("data-resting", !entry.isIntersecting));
    seen.observe(el);
    el.addEventListener("pointermove", move);
    return () => { el.removeEventListener("pointermove", move); seen.disconnect(); };
  }, [inert]);

  const own = props.backdrop && props.backdrop !== "/seed/cosmos.webp";
  const sky = { "--sky": `url("${props.backdrop || "/seed/cosmos.webp"}")`, "--sky-tall": `url("${own ? props.backdrop : "/seed/cosmos-tall.webp"}")` } as React.CSSProperties;

  return (
    <div ref={root} className="scene hero cosmic" style={sky}>
      <div className="hero-sky" aria-hidden="true" />
      <div className="hero-stage">
        {/* Centred on the logo, so it sits behind it at every screen size. */}
        {!own && <img className="hero-moon" src="/seed/moon.webp" alt="" width={1200} height={1200} />}
        <Orbits half="far" />
        <svg className="emblem-ring" viewBox="0 0 1400 788" aria-hidden="true">
          <defs>
            <linearGradient id="chrome-ring" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#f5f5ff" /><stop offset=".3" stopColor="#6d7180" /><stop offset=".55" stopColor="#c8cbd4" /><stop offset=".8" stopColor="#2e303a" /><stop offset="1" stopColor="#f5f5ff" />
            </linearGradient>
          </defs>
          <circle className="outer" cx="694" cy="392" r="318" />
          <circle className="inner" cx="694" cy="392" r="296" />
        </svg>
        <h1><img className="hero-logo" src={props.logo} alt="ØWAVEOR Clothing Co." fetchPriority="high" width={1400} height={788} /></h1>
        <Orbits half="near" />
      </div>
      <div className="hero-copy">
        <p className="hero-line">{props.line}</p>
        <span className="hero-star" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0c.7 7.4 3.9 11 12 12-8.1 1-11.3 4.6-12 12-.7-7.4-3.9-11-12-12C8.1 11 11.3 7.4 12 0Z" /></svg>
        </span>
        {props.button ? <Link className="btn" href={props.href || "/shirts"}>{props.button}</Link> : null}
      </div>
    </div>
  );
}
