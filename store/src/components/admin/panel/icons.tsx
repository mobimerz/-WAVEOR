const PATHS = {
  dashboard: "M4 4h7v7H4zM13 4h7v4h-7zM13 11h7v9h-7zM4 14h7v6H4z",
  site: "M4 5h16v14H4zM4 9h16M9 9v10",
  products: "M9 4 4 6.5 2.5 11 6 12v8h12v-8l3.500-1L20 6.500 15 4a3 3 0 0 1-6 0z",
  orders: "M12 3 4 7v10l8 4 8-4V7zM4 7l8 4 8-4M12 11v10",
  customers: "M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 20a6.500 6.500 0 0 1 13 0M16 4.500a3.500 3.500 0 0 1 0 6.500M18 14.500a6 6 0 0 1 3.500 5.500",
  discounts: "M3 12V4h8l10 10-8 8zM7.500 8.500h.010",
  inventory: "M4 4h16v5H4zM5 9v11h14V9M10 13h4",
  reports: "M4 20V4M4 20h16M8 16v-5M12 16V7M16 16v-8",
  lock: "M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3",
  settings: "M4 6h10M18 6h2M4 12h2M10 12h10M4 18h12M20 18h0M16 4v4M8 10v4M18 16v4",
  money: "M3 6h18v12H3zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 9v.010M18 15v.010",
  alert: "M12 4 2.500 20h19zM12 10v4M12 17v.010",
  check: "M5 12.500 10 17.500 19 7",
  plus: "M12 5v14M5 12h14",
  external: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6",
  download: "M12 4v11M7 11l5 5 5-5M5 20h14",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16 16l4.500 4.500",
  mail: "M3 6h18v12H3zM3 7l9 6.500L21 7",
  image: "M4 5h16v14H4zM8.500 10.500a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3zM4 17l5-5 4 4 3-3 4 4",
  truck: "M3 6h11v10H3zM14 9h4l3 3.500V16h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  team: "M12 3l8 3v6c0 5-3.500 7.500-8 9-4.500-1.500-8-4-8-9V6zM9 12l2 2 4-4",
  link: "M10 14a4 4 0 0 0 6 .500l3-3a4 4 0 0 0-5.500-5.500L12 7.500M14 10a4 4 0 0 0-6-.500l-3 3A4 4 0 0 0 10.500 18l1.500-1.500",
  arrow: "M5 12h14M13 6l6 6-6 6",
} as const;
export type IconName = keyof typeof PATHS;

export function Ico({ name, size = 20 }: { name: IconName; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>;
}

/** An icon on a soft coloured tile. */
export function Tile({ name, tone = "violet" }: { name: IconName; tone?: "violet" | "blue" | "green" | "amber" | "rose" }) {
  return <span className="a-tile" data-tone={tone}><Ico name={name} size={22} /></span>;
}

export function PageHead({ icon, title, sub, children }: { icon: IconName; title: React.ReactNode; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="a-head">
      <div className="a-title"><Tile name={icon} /><div><h1>{title}</h1>{sub && <p className="a-hint">{sub}</p>}</div></div>
      {children && <div className="a-row">{children}</div>}
    </div>
  );
}

export function CardHead({ icon, title, tone, children }: { icon: IconName; title: React.ReactNode; tone?: "violet" | "blue" | "green" | "amber" | "rose"; children?: React.ReactNode }) {
  return <div className="a-cardhead"><Tile name={icon} tone={tone} /><h2>{title}</h2>{children}</div>;
}

export function Empty({ icon, children }: { icon: IconName; children: React.ReactNode }) {
  return <div className="a-empty"><Tile name={icon} /><p>{children}</p></div>;
}
