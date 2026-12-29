"use client";
import { useEffect, useRef, useState } from "react";
import GridLayout, { useContainerWidth, verticalCompactor, type Layout } from "react-grid-layout";
import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";
import { BLOCKS, newSection } from "@/lib/blocks";
import { themeCss } from "@/lib/themes";
import type { Block, Section } from "@/lib/types";
import { BlockView, type RenderContext } from "../../blocks";
import { isScene } from "../../PageView";
import { PageHeader } from "../../shop/Page";
import { currentPage, findSection, FOOTER, patchBlock, useEditor } from "./store";
import { RichText } from "./RichText";
import { Icon, IconButton, Menu } from "./ui";

const ROW = 8;

/** Reports how tall the content is, so the grid cell always fits it. */
function Measured({ onRows, children }: { onRows: (rows: number) => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const report = useRef(onRows);
  report.current = onRows;
  useEffect(() => {
    const el = ref.current!;
    const watch = new ResizeObserver(() => report.current(Math.max(3, Math.ceil((el.offsetHeight + 16) / ROW))));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return <div ref={ref} style={{ display: "flow-root" }}>{children}</div>;
}

function BlockShell({ section, block, ctx }: { section: Section; block: Block; ctx: RenderContext }) {
  const selected = useEditor((s) => s.selected?.block === block.id);
  const select = useEditor((s) => s.select);
  const change = useEditor((s) => s.change);
  const say = useEditor((s) => s.say);
  const remove = () => {
    change((d) => {
      const found = findSection(d, section.id);
      if (!found) return;
      found.section.blocks = found.section.blocks.filter((b) => b.id !== block.id);
      if (!found.section.blocks.length) found.list.splice(found.index, 1);
    });
    select(null);
    say("Block deleted");
  };
  return (
    <div className={`a-block${selected ? " selected" : ""}`} onPointerDownCapture={() => select({ section: section.id, block: block.id })}>
      <div className="a-blockbar">
        <span className="a-drag" title="Drag to move"><Icon name="drag" /> {BLOCKS[block.type].label}</span>
        <IconButton icon="copy" label="Duplicate block" className="a-icon no-drag" onClick={() => change((d) => {
          const found = findSection(d, section.id);
          if (found) found.section.blocks.push({ ...structuredClone(block), id: Math.random().toString(36).slice(2, 10), y: block.y + block.h });
        })} />
        <IconButton icon="trash" label="Delete block" className="a-icon no-drag" onClick={remove} />
      </div>
      {block.type === "text"
        ? <div className="no-drag"><RichText html={String(block.props.html ?? "")} active={selected} onChange={(html) => patchBlock(section.id, block.id, { html })} /></div>
        : <div className="a-inert"><BlockView block={block} ctx={ctx} /></div>}
    </div>
  );
}

function Grid({ section, ctx }: { section: Section; ctx: RenderContext }) {
  const { width, containerRef, mounted } = useContainerWidth({ initialWidth: 1000 });
  const change = useEditor((s) => s.change);
  const [rows, setRows] = useState<Record<string, number>>({});
  const layout: Layout = section.blocks.map((b) => ({ i: b.id, x: b.x, y: b.y, w: b.w, h: rows[b.id] ?? b.h, minW: 2 }));

  // Only a finished drag or resize is saved: measuring alone must not count as an edit.
  const keep = (next: Layout) => change((d) => {
    const found = findSection(d, section.id);
    found?.section.blocks.forEach((b) => {
      const item = next.find((l) => l.i === b.id);
      if (item) Object.assign(b, { x: item.x, y: item.y, w: item.w, h: item.h });
    });
  });

  return (
    <div ref={containerRef} className="wrap a-grid">
      {mounted && (
        <GridLayout width={width} layout={layout} compactor={verticalCompactor}
          gridConfig={{ cols: 12, rowHeight: ROW, margin: [16, 0], containerPadding: [0, 0] }}
          dragConfig={{ handle: ".a-drag", cancel: ".no-drag" }}
          resizeConfig={{ handles: ["e", "w"] }}
          onDragStop={(next) => keep(next)} onResizeStop={(next) => keep(next)}>
          {section.blocks.map((b) => (
            <div key={b.id}>
              <Measured onRows={(n) => setRows((r) => (r[b.id] === n ? r : { ...r, [b.id]: n }))}><BlockShell section={section} block={b} ctx={ctx} /></Measured>
            </div>
          ))}
        </GridLayout>
      )}
    </div>
  );
}

function SectionShell({ section, ctx, first, last }: { section: Section; ctx: RenderContext; first: boolean; last: boolean }) {
  const selected = useEditor((s) => s.selected?.section === section.id);
  const select = useEditor((s) => s.select);
  const change = useEditor((s) => s.change);
  const say = useEditor((s) => s.say);
  const scene = isScene(section);
  const edit = (fn: (s: Section) => void) => change((d) => { const f = findSection(d, section.id); if (f) fn(f.section); });
  const move = (by: number) => change((d) => {
    const f = findSection(d, section.id);
    if (!f || !f.list[f.index + by]) return;
    [f.list[f.index], f.list[f.index + by]] = [f.list[f.index + by], f.list[f.index]];
  });
  const { type, strength } = section.animation;

  return (
    <section className={`section a-section${selected ? " selected" : ""}${scene ? "" : " pad"}`} data-bg={section.background}
      style={section.background === "image" && section.bgImage ? { backgroundImage: `linear-gradient(#0008,#0008), url("${section.bgImage}")` } : undefined}
      onPointerDown={(e) => { if (!(e.target as HTMLElement).closest(".a-block, .a-sectionbar, .a-menu")) select({ section: section.id, block: scene ? section.blocks[0].id : undefined }); }}>
      <div className="a-sectionbar" role="toolbar" aria-label="Section">
        <Menu label="Section background" trigger={<Icon name="paint" />} items={[
          { label: "Background: theme", onClick: () => edit((s) => { s.background = "default"; }) },
          { label: "Background: dark", onClick: () => edit((s) => { s.background = "dark"; }) },
          { label: "Background: silver", onClick: () => edit((s) => { s.background = "silver"; }) },
          { label: "Background: picture…", onClick: () => { edit((s) => { s.background = "image"; }); select({ section: section.id }); } },
        ]} />
        <Menu label={`Animation: ${type === "none" ? "none" : `${type}, ${strength}`}`} trigger={<Icon name="motion" />} items={[
          ...(["none", "fade", "rise", "reveal", "orbit"] as const).map((t) => ({ label: `${t === type ? "✓ " : ""}${t[0].toUpperCase()}${t.slice(1)}`, onClick: () => edit((s) => { s.animation.type = t; }) })),
          { label: `${strength === "subtle" ? "✓ " : ""}Subtle`, onClick: () => edit((s) => { s.animation.strength = "subtle"; }) },
          { label: `${strength === "bold" ? "✓ " : ""}Bold`, onClick: () => edit((s) => { s.animation.strength = "bold"; }) },
        ]} />
        <IconButton icon="up" label="Move section up" disabled={first} onClick={() => move(-1)} />
        <IconButton icon="down" label="Move section down" disabled={last} onClick={() => move(1)} />
        <IconButton icon="copy" label="Duplicate section" onClick={() => change((d) => {
          const f = findSection(d, section.id);
          const id = () => Math.random().toString(36).slice(2, 10);
          if (f) f.list.splice(f.index + 1, 0, { ...structuredClone(f.section), id: id(), blocks: f.section.blocks.map((b) => ({ ...structuredClone(b), id: id() })) });
        })} />
        <IconButton icon="trash" label="Delete section" onClick={() => { change((d) => { const f = findSection(d, section.id); if (f) f.list.splice(f.index, 1); }); select(null); say("Section deleted"); }} />
      </div>
      {scene ? (
        <div className="a-block"><div className="a-inert"><BlockView block={section.blocks[0]} ctx={ctx} /></div></div>
      ) : section.blocks.length ? <Grid section={section} ctx={ctx} /> : <div className="wrap placeholder">Empty section. Add something from Insert.</div>}
    </section>
  );
}

export function Canvas() {
  const data = useEditor((s) => s.data);
  const pageId = useEditor((s) => s.pageId);
  const catalog = useEditor((s) => s.catalog);
  const currency = useEditor((s) => s.currency);
  const select = useEditor((s) => s.select);
  const change = useEditor((s) => s.change);
  const page = currentPage(data, pageId);
  const ctx: RenderContext = { catalog, currency, social: {}, sections: page.sections, inert: true };
  const nav = data.pages.filter((p) => !p.hidden && !p.parentId);
  const list = (sections: Section[]) => sections.map((s, i) => <SectionShell key={s.id} section={s} ctx={ctx} first={i === 0} last={i === sections.length - 1} />);

  return (
    // Links and forms on the canvas are for editing, never for following.
    <div className="a-canvas" style={themeCss(data.theme) as React.CSSProperties}
      onClickCapture={(e) => { if ((e.target as HTMLElement).closest("a[href], form button")) e.preventDefault(); }}
      onSubmitCapture={(e) => e.preventDefault()}>
      <div className="a-siteheader">
        <strong>{data.siteName}</strong>
        <span className="a-sitenav">{nav.map((p) => <button key={p.id} type="button" aria-current={p.id === page.id ? "page" : undefined} onClick={() => useEditor.getState().openPage(p.id)}>{p.title}</button>)}</span>
      </div>

      {page.kind === "link" ? <div className="wrap placeholder">This menu item is a link to {page.url || "(no address yet)"}. Change it in Pages, under Properties.</div> : (
        <>
          <div className="a-header" onPointerDown={() => select(null)}>
            <PageHeader page={page} />
            <button type="button" className="a-btn a-headerbtn" onClick={() => select({ section: "header" })}>{page.header.title ? "Change header" : "Add header"}</button>
          </div>
          {list(page.sections)}
          <div className="a-add">
            <button type="button" className="a-btn" onClick={() => change((d) => { currentPage(d, pageId).sections.push(newSection()); })}><Icon name="plus" /> Add section</button>
          </div>
        </>
      )}

      <footer className="a-footer">
        <p className="a-label">Footer, shown on every page</p>
        {list(data.footer)}
        {!data.footer.length && <div className="a-add"><button type="button" className="a-btn" onClick={() => change((d) => { d.footer.push({ ...newSection(), id: `${FOOTER}-${Date.now()}` }); })}>Add footer</button></div>}
      </footer>
    </div>
  );
}
