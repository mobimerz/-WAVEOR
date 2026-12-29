"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { gsap, ScrollTrigger } from "@/lib/motion";
import { formatMoney } from "@/lib/money";
import type { SiteSettings } from "@/lib/types";
import { authClient } from "@/lib/auth-client";
import { mergeItems, useCart } from "../cart";
import { Star, STAR } from "../Star";
import { CartLines } from "./CartLines";

export interface NavItem { title: string; href: string; external: boolean; children: NavItem[] }

function NavLink({ item, pathname, onClick }: { item: NavItem; pathname: string; onClick?: () => void }) {
  if (item.external) return <a href={item.href} target="_blank" rel="noopener noreferrer">{item.title}</a>;
  return <Link href={item.href} aria-current={pathname === item.href ? "page" : undefined} onClick={onClick}>{item.title}</Link>;
}

function Header({ siteName, nav, settings }: { siteName: string; nav: NavItem[]; settings: SiteSettings }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const count = useCart((s) => s.items.reduce((n, i) => n + i.qty, 0));
  const openCart = useCart((s) => s.setOpen);
  useEffect(() => setOpen(false), [pathname]);
  const flat = nav.flatMap((n) => [n, ...n.children]);
  const over = pathname === "/" && settings.navigation.color === "transparent" && !settings.announcement.enabled;
  const main = flat.filter((i) => i.href !== "/cart");

  // The built-in logo is shown as the original emblem and wordmark artwork. A logo or name the owner
  // chooses replaces them.
  const emblem = settings.brand.logo === "/seed/banner.webp" ? "/seed/emblem.webp" : settings.brand.logo;

  return (
    <header className={`site-header${over ? " over" : ""}`}>
      <div className="wrap">
        <div className="capsule">
          <div className="bar">
            <Link href="/" className="brand" aria-label={`${siteName} home`}>
              {emblem ? <img className="emblem" src={emblem} alt="" width={44} height={48} /> : null}
              {siteName === "ØWAVEOR" ? <img className="wordmark" src="/seed/wordmark.webp" alt={siteName} width={172} height={20} /> : <span>{siteName}</span>}
            </Link>
            <nav className="desktop-nav" aria-label="Main">{main.map((i) => <NavLink key={i.href + i.title} item={i} pathname={pathname} />)}</nav>
            <div className="controls">
              {settings.viewerTools.search && (
                <Link className="icon-btn search-btn" href="/search" aria-label="Search">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
                </Link>
              )}
              <button type="button" className="icon-btn cart-btn" data-cart-button onClick={() => openCart(true)} aria-label={`Cart, ${count} items`}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true"><path d="M5 8h14l-1 12H6L5 8Zm4 0V6a3 3 0 0 1 6 0v2" /></svg>
                <span className="cart-word">Cart</span>
                <span className="count"><AnimatePresence mode="popLayout" initial={false}><motion.span key={count} initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -10, opacity: 0 }} style={{ display: "inline-block" }}>{count}</motion.span></AnimatePresence></span>
              </button>
              <button type="button" className="icon-btn menu-btn" aria-expanded={open} aria-label={open ? "Close menu" : "Menu"} onClick={() => setOpen(!open)}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d={open ? "M6 6l12 12M18 6 6 18" : "M4 7h16M4 12h16M4 17h16"} /></svg>
              </button>
            </div>
          </div>
        </div>
        {open && <nav className="mobile-nav" aria-label="Main">{flat.map((i) => <NavLink key={i.href + i.title} item={i} pathname={pathname} onClick={() => setOpen(false)} />)}</nav>}
      </div>
    </header>
  );
}

function Drawer() {
  const { open, setOpen, quote } = useCart();
  const pathname = usePathname();
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => setOpen(false), [pathname, setOpen]);
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      if (e.key !== "Tab" || !panel.current) return;
      const list = [...panel.current.querySelectorAll<HTMLElement>("a[href],button:not(:disabled),select,input")];
      const first = list[0], last = list[list.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) { e.preventDefault(); last?.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
    };
    addEventListener("keydown", key);
    return () => { removeEventListener("keydown", key); before?.focus(); };
  }, [open, setOpen]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.button key="scrim" className="scrim" aria-label="Close cart" tabIndex={-1} onClick={() => setOpen(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
          <motion.div key="panel" ref={panel} tabIndex={-1} className="drawer" role="dialog" aria-modal="true" aria-label="Your cart" data-lenis-prevent
            initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "tween", duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}>
            <div className="drawer-head row"><h2 style={{ fontSize: "1.3rem", margin: 0 }}>Your cart</h2><button type="button" className="link" onClick={() => setOpen(false)}>Close</button></div>
            <div className="drawer-body"><CartLines /></div>
            {quote && quote.lines.length > 0 && (
              <div className="drawer-foot">
                <div className="row"><span>Subtotal</span><strong>{formatMoney(quote.subtotal, quote.currency)}</strong></div>
                <Link className="btn btn-wide" href="/checkout">Checkout</Link>
                <Link className="btn btn-line btn-wide" href="/cart">View cart</Link>
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

/** Plays once per visit, under 1.8 seconds, and any click or key skips it. */
function Intro({ logo }: { logo: string }) {
  const [show, setShow] = useState(false);
  const root = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();
  useEffect(() => {
    if (pathname !== "/" || sessionStorage.getItem("ow-intro") || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    sessionStorage.setItem("ow-intro", "1");
    setShow(true);
  }, [pathname]);
  useEffect(() => {
    if (!show || !root.current) return;
    const q = gsap.utils.selector(root);
    const path = q("ellipse")[0] as unknown as SVGEllipseElement;
    const len = path.getTotalLength();
    const tl = gsap.timeline({ onComplete: () => setShow(false) })
      .fromTo(path, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: 0.7, ease: "power2.inOut" }, 0)
      .fromTo(q(".spark"), { scale: 0, rotation: -90, transformOrigin: "50% 50%" }, { scale: 1, rotation: 0, duration: 0.45, ease: "back.out(2)" }, 0)
      .fromTo(q("img"), { opacity: 0, clipPath: "inset(0 100% 0 0)" }, { opacity: 1, clipPath: "inset(0 0% 0 0)", duration: 0.6, ease: "power2.inOut" }, 0.55)
      .to(q("svg"), { opacity: 0, duration: 0.3 }, 0.9)
      .to(root.current, { opacity: 0, duration: 0.35 }, 1.35);
    const skip = () => setShow(false);
    addEventListener("keydown", skip);
    return () => { tl.kill(); removeEventListener("keydown", skip); };
  }, [show]);
  if (!show) return null;
  return (
    <button ref={root} type="button" className="intro" onClick={() => setShow(false)} aria-label="Skip the opening">
      <svg width="min(560px, 90vw)" viewBox="0 0 400 240" aria-hidden="true">
        <ellipse cx="200" cy="120" rx="170" ry="62" fill="none" stroke="#c9ced8" strokeWidth="1.2" transform="rotate(-14 200 120)" />
        <path className="spark" d={STAR} fill="#f4f5f7" transform="translate(176 96) scale(.48)" />
      </svg>
      <img src={logo} alt="" />
    </button>
  );
}

/** Smooth scrolling on larger screens with a mouse. Touch devices keep their own. */
function Smooth() {
  const pathname = usePathname();
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce), (pointer: coarse)").matches) return;
    let stop = () => {};
    void import("lenis").then(({ default: Lenis }) => {
      const lenis = new Lenis({ lerp: 0.14, anchors: true });
      lenis.on("scroll", ScrollTrigger.update);
      const tick = (t: number) => lenis.raf(t * 1000);
      gsap.ticker.add(tick);
      stop = () => { gsap.ticker.remove(tick); lenis.destroy(); };
    });
    return () => stop();
  }, [pathname]);
  useEffect(() => { const t = setTimeout(() => ScrollTrigger.refresh(), 400); return () => clearTimeout(t); }, [pathname]);
  return null;
}

/** Category tiles open out into their page; the arriving page settles in. */
function Transitions() {
  const router = useRouter();
  useEffect(() => {
    const click = (e: MouseEvent) => {
      const tile = (e.target as HTMLElement).closest<HTMLAnchorElement>("a[data-expand]");
      if (!tile || e.metaKey || e.ctrlKey || e.button !== 0 || tile.getAttribute("href") === "#" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      e.preventDefault();
      const art = tile.querySelector<HTMLElement>(".tile-art")!;
      const box = art.getBoundingClientRect();
      const ghost = art.cloneNode(true) as HTMLElement;
      Object.assign(ghost.style, { position: "fixed", left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`, zIndex: "80", margin: "0" });
      document.body.appendChild(ghost);
      const scale = Math.max(innerWidth / box.width, innerHeight / box.height) * 1.1;
      gsap.to(ghost, {
        x: innerWidth / 2 - (box.left + box.width / 2), y: innerHeight / 2 - (box.top + box.height / 2), scale, duration: 0.45, ease: "power3.inOut",
        onComplete: () => { router.push(tile.getAttribute("href")!); gsap.to(ghost, { opacity: 0, duration: 0.35, delay: 0.25, onComplete: () => ghost.remove() }); },
      });
      setTimeout(() => ghost.remove(), 2500);
    };
    document.addEventListener("click", click, true);
    return () => document.removeEventListener("click", click, true);
  }, [router]);
  return null;
}

/** Loads the saved cart, and keeps a signed-in customer's cart on the server. */
function CartSync() {
  const items = useCart((s) => s.items);
  const { data } = authClient.useSession();
  const userId = data?.user.id;
  const merged = useRef<string | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => { void Promise.resolve(useCart.persist.rehydrate()).then(() => { setReady(true); void useCart.getState().refresh(); }); }, []);
  useEffect(() => {
    if (!ready || !userId) { if (!userId) merged.current = null; return; }
    const mode = merged.current === userId || sessionStorage.getItem("ow-merged") === userId ? "save" : "merge";
    merged.current = userId;
    void fetch("/api/cart/merge", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items, mode }) })
      .then(async (r) => {
        if (!r.ok || mode !== "merge") return;
        sessionStorage.setItem("ow-merged", userId);
        useCart.getState().replace(mergeItems((await r.json()).items));
      });
  }, [ready, userId, items]);
  return null;
}

export function Shell({ siteName, nav, settings, children }: { siteName: string; nav: NavItem[]; settings: SiteSettings; children: React.ReactNode }) {
  const [top, setTop] = useState(false);
  const banner = settings.announcement;
  useEffect(() => {
    const on = () => setTop(scrollY > innerHeight * 1.5);
    addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, []);
  return (
    <MotionConfig reducedMotion="user">
      <a href="#main" className="btn sr-only-focus" style={{ position: "fixed", top: 8, left: 8, zIndex: 120 }}>Skip to content</a>
      {banner.enabled && banner.text && (
        <div style={{ background: "var(--text)", color: "var(--bg)", textAlign: "center", padding: "8px 16px", fontWeight: 650 }}>
          {banner.link ? <a href={banner.link}>{banner.text}</a> : banner.text}
        </div>
      )}
      <Header siteName={siteName} nav={nav} settings={settings} />
      {children}
      {settings.viewerTools.backToTop && top && (
        <button type="button" className="btn btn-line" aria-label="Back to top" onClick={() => scrollTo({ top: 0, behavior: "smooth" })}
          style={{ position: "fixed", right: 16, bottom: 84, zIndex: 30, width: 48, padding: 0, background: "var(--bg)" }}><Star /></button>
      )}
      <Drawer />
      <Intro logo={settings.brand.logo} />
      <Smooth />
      <Transitions />
      <CartSync />
    </MotionConfig>
  );
}
