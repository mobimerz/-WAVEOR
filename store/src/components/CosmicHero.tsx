"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { gsap, MOTION_OK, useGSAP } from "@/lib/motion";
import type { Props } from "@/lib/types";

/** Two tilted orbits, drawn in the logo's own coordinates (1400 × 788). The logo itself never moves. */
const ORBITS = [
  { name: "violet", cx: 640, cy: 424, rx: 816, ry: 376, tilt: -13 },
  { name: "cobalt", cx: 738, cy: 410, rx: 872, ry: 186, tilt: -17 },
] as const;

/** Light and shade along each metal band, left to right. */
const METAL = {
  violet: ["#e9dcff", "#8b25ff", "#2a0b57", "#b46bff", "#f5f5ff", "#6a19c9", "#1d0a3d", "#8b25ff", "#c8cbd4"],
  cobalt: ["#c8cbd4", "#276bff", "#08184a", "#5a95ff", "#f5f5ff", "#1b4fc9", "#061338", "#276bff", "#e2ecff"],
};

type Orbit = (typeof ORBITS)[number];

/**
 * One half of one orbit, built up like a solid band: glow, shaded underside, metal body, top highlight,
 * lit core and fine outer filaments. The far half is drawn behind the logo and the near half in front.
 */
function Band({ o, half }: { o: Orbit; half: "far" | "near" }) {
  const arc = (dx = 0, dy = 0) => half === "far"
    ? `M ${o.cx - o.rx - dx} ${o.cy} A ${o.rx + dx} ${o.ry + dy} 0 0 1 ${o.cx + o.rx + dx} ${o.cy}`
    : `M ${o.cx + o.rx + dx} ${o.cy} A ${o.rx + dx} ${o.ry + dy} 0 0 1 ${o.cx - o.rx - dx} ${o.cy}`;
  const d = arc();
  const metal = `metal-${o.name}-${half}`;
  return (
    <g className={`orbit ${o.name}`} style={{ transformOrigin: `${o.cx}px ${o.cy}px` }}>
      <linearGradient id={metal} gradientUnits="userSpaceOnUse" x1={o.cx - o.rx} y1={o.cy} x2={o.cx + o.rx} y2={o.cy}>
        {METAL[o.name].map((colour, i, all) => <stop key={i} offset={i / (all.length - 1)} stopColor={colour} />)}
      </linearGradient>
      <g transform={`rotate(${o.tilt} ${o.cx} ${o.cy})`} fill="none" strokeLinecap="butt">
        <path className="glow" d={d} />
        <path className="halo" d={d} />
        <path className="filament" d={arc(34, 22)} />
        <path className="filament inner" d={arc(-30, -18)} />
        <path className="filament outer" d={arc(66, 40)} />
        <path className="under" d={d} transform="translate(0 9)" />
        <path className="body" d={d} stroke={`url(#${metal})`} />
        <path className="rim" d={d} transform="translate(0 -9)" />
        <path className="energy" d={d} />
        <path className="core" d={d} />
        <path className="comet" d={d} pathLength={100} />
        <path className="spark" d={d} pathLength={100} />
      </g>
    </g>
  );
}

function Orbits({ half, only }: { half: "far" | "near"; only?: Orbit["name"] }) {
  return (
    <svg className={`orbit-layer ${half}${only ? ` ${only}-only` : ""}`} viewBox="0 0 1400 788" aria-hidden="true">
      {ORBITS.filter((o) => !only || o.name === only).map((o) => <Band key={o.name} o={o} half={half} />)}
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

  const own = props.backdrop && props.backdrop !== "/seed/sky.webp";
  const sky = { "--sky": `url("${props.backdrop || "/seed/sky.webp"}")`, "--sky-tall": `url("${own ? props.backdrop : "/seed/sky-tall.webp"}")` } as React.CSSProperties;

  return (
    <div ref={root} className="scene hero cosmic" style={sky}>
      <div className="hero-sky" aria-hidden="true" />
      {!own && (
        <div className="hero-clouds" aria-hidden="true">
          <i className="cloud violet one" /><i className="cloud violet two" /><i className="cloud blue one" /><i className="cloud blue two" />
        </div>
      )}
      <div className="hero-stage">
        {/* Centred on the logo, so it sits behind it at every screen size. */}
        {/* The violet orbit passes behind the moon; the blue one crosses in front of it. */}
        <Orbits half="far" only="violet" />
        {!own && <img className="hero-moon" src="/seed/moon.webp" alt="" width={1200} height={1200} />}
        <Orbits half="far" only="cobalt" />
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
