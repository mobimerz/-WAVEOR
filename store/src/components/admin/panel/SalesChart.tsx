"use client";
import { useState } from "react";

interface Point { key: string; label: string; value: number; text: string; orders: number }

/** One bar per day or month. Pointing at or tabbing to a bar shows its numbers. */
export function SalesChart({ series, top, half }: { series: Point[]; top: string; half: string }) {
  const [at, setAt] = useState<number | null>(null);
  const max = Math.max(...series.map((s) => s.value), 1);
  const every = Math.max(1, Math.ceil(series.length / 7));
  const on = at === null ? null : series[at];
  return (
    <div className="a-bars" onPointerLeave={() => setAt(null)}>
      <div className="a-axis" aria-hidden="true"><span>{top}</span><span>{half}</span><span>0</span></div>
      <div className="a-plot" role="group" aria-label="Net sales over time">
        {series.map((s, i) => (
          <button key={s.key} type="button" aria-label={`${s.label}: ${s.text}, ${s.orders} ${s.orders === 1 ? "order" : "orders"}`} data-on={at === i || undefined}
            onPointerEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)}>
            {s.value > 0 && <i style={{ height: `${Math.max(1, (s.value / max) * 100)}%` }} />}
          </button>
        ))}
        {on && at !== null && <div className="a-tip" style={{ left: `clamp(70px, ${((at + 0.5) / series.length) * 100}%, calc(100% - 70px))` }}><strong>{on.text}</strong><span>{on.label} · {on.orders} {on.orders === 1 ? "order" : "orders"}</span></div>}
      </div>
      <div className="a-ticks" aria-hidden="true">{series.map((s, i) => (i % every === 0 ? <span key={s.key} style={{ left: `${((i + 0.5) / series.length) * 100}%` }}>{s.label}</span> : null))}</div>
    </div>
  );
}
