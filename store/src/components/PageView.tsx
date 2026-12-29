"use client";
import { useRef } from "react";
import { gsap, MOTION_OK, useGSAP } from "@/lib/motion";
import { SCENES } from "@/lib/blocks";
import type { Block, Section } from "@/lib/types";
import { BlockView, type RenderContext } from "./blocks";

/** Blocks whose rows overlap sit side by side; inside one column they stack. */
export function bands(blocks: Block[]) {
  const out: { end: number; cells: { x: number; w: number; blocks: Block[] }[] }[] = [];
  for (const b of [...blocks].sort((a, c) => a.y - c.y || a.x - c.x)) {
    let band = out[out.length - 1];
    if (!band || b.y >= band.end) out.push((band = { end: 0, cells: [] }));
    band.end = Math.max(band.end, b.y + b.h);
    const cell = band.cells.find((c) => c.x === b.x && c.w === b.w);
    if (cell) cell.blocks.push(b);
    else band.cells.push({ x: b.x, w: b.w, blocks: [b] });
  }
  return out.map((band) => band.cells.sort((a, c) => a.x - c.x));
}

export const isScene = (s: Section) => s.blocks.length === 1 && SCENES.includes(s.blocks[0].type);

export function SectionView({ section, ctx }: { section: Section; ctx: RenderContext }) {
  const scene = isScene(section);
  const { type, strength } = section.animation;
  return (
    <section className={`section${scene ? "" : " pad"}`} data-bg={section.background} data-anim={type === "none" ? undefined : type} data-strength={strength}
      style={section.background === "image" && section.bgImage ? { backgroundImage: `linear-gradient(#0008,#0008), url("${section.bgImage}")` } : undefined}>
      {scene ? <BlockView block={section.blocks[0]} ctx={ctx} /> : (
        <div className="wrap" data-anim-target>
          {bands(section.blocks).map((cells, i) => (
            <div className="band" key={i}>
              {cells.map((cell) => (
                <div className="cell" key={`${cell.x}-${cell.w}`} style={{ gridColumn: `${cell.x + 1} / span ${Math.min(cell.w, 12 - cell.x)}` }}>
                  {cell.blocks.map((b) => <BlockView key={b.id} block={b} ctx={ctx} />)}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

const FROM = {
  fade: (k: number) => ({ opacity: 0, duration: 0.6 * k }),
  rise: (k: number) => ({ opacity: 0, y: 32 * k, duration: 0.7 }),
  reveal: (k: number) => ({ clipPath: "inset(0 0 100% 0)", duration: 0.6 * k }),
  orbit: (k: number) => ({ opacity: 0, rotation: -4 * k, x: -40 * k, transformOrigin: "100% 100%", duration: 0.8 }),
};

/** Section entrances, as chosen in the editor's Animation menu. Content is visible if this never runs. */
export function useSectionAnimations(root: React.RefObject<HTMLElement | null>, deps: unknown[]) {
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add(MOTION_OK, () => {
      root.current?.querySelectorAll<HTMLElement>("section[data-anim]").forEach((section) => {
        const type = section.dataset.anim as keyof typeof FROM;
        const target = section.querySelector("[data-anim-target]") ?? section.firstElementChild;
        // Skip what is already on screen, so nothing flashes on load.
        if (!target || !FROM[type] || section.getBoundingClientRect().top < innerHeight * 0.85) return;
        gsap.from(target, { ...FROM[type](section.dataset.strength === "bold" ? 1.8 : 1), ease: "power3.out", scrollTrigger: { trigger: section, start: "top 85%", once: true } });
      });
    });
  }, { scope: root, dependencies: deps });
}

export function PageView({ sections, ctx }: { sections: Section[]; ctx: Omit<RenderContext, "sections"> }) {
  const root = useRef<HTMLDivElement>(null);
  const full = { ...ctx, sections };
  useSectionAnimations(root, [sections]);
  return <div ref={root}>{sections.map((s) => <SectionView key={s.id} section={s} ctx={full} />)}</div>;
}
