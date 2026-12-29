"use client";
import { useState } from "react";
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { BLOCKS, LAYOUTS, newBlock, newSection, SCENES } from "@/lib/blocks";
import { uid, uniqueSlug } from "@/lib/id";
import { FONTS, PRESETS, themeColors, themeWarnings } from "@/lib/themes";
import type { BlockType, Page, SiteData, ThemeColors, ThemePreset } from "@/lib/types";
import { currentPage, findSection, useEditor } from "./store";
import { Dialog, Field, Icon, IconButton, MediaPicker, Menu } from "./ui";

/** Adds a block into the selected section, or a new section at the end of the page. */
function insert(type: BlockType, props: Record<string, unknown> = {}) {
  const { change, select, pageId, selected, say } = useEditor.getState();
  const block = newBlock(type, { props });
  let sectionId = "";
  change((d) => {
    const page = currentPage(d, pageId);
    const found = selected ? findSection(d, selected.section) : null;
    const into = found && !SCENES.includes(type) && !found.section.blocks.some((b) => SCENES.includes(b.type)) ? found.section : null;
    if (into) {
      block.y = into.blocks.reduce((n, b) => Math.max(n, b.y + b.h), 0);
      into.blocks.push(block);
      sectionId = into.id;
    } else {
      const section = newSection([block]);
      const at = found && page.sections.includes(found.section) ? found.index + 1 : page.sections.length;
      page.sections.splice(at, 0, section);
      sectionId = section.id;
    }
  });
  select({ section: sectionId, block: block.id });
  say(`${BLOCKS[type].label} added`);
}

export function InsertPanel() {
  const [media, setMedia] = useState(false);
  const change = useEditor((s) => s.change);
  const pageId = useEditor((s) => s.pageId);
  const group = (name: "basic" | "more" | "google" | "store") => (Object.keys(BLOCKS) as BlockType[]).filter((t) => BLOCKS[t].group === name);
  const buttons = (types: BlockType[]) => <div className="a-tiles">{types.map((t) => <button key={t} type="button" onClick={() => insert(t)}>{BLOCKS[t].label}</button>)}</div>;
  return (
    <>
      <div className="a-tiles">
        <button type="button" onClick={() => insert("text")}>Text box</button>
        <button type="button" onClick={() => insert("image")}>Images</button>
        <button type="button" onClick={() => insert("embed")}>Embed</button>
        <button type="button" onClick={() => setMedia(true)}>Media library</button>
      </div>
      <h3>Content blocks</h3>
      <div className="a-layouts">
        {LAYOUTS.map((l) => (
          <button key={l.name} type="button" aria-label={l.name} title={l.name} onClick={() => change((d) => { currentPage(d, pageId).sections.push(newSection(l.blocks())); })}>
            {l.blocks().filter((b) => b.y === 0).map((b) => <span key={b.id} style={{ gridColumn: `span ${b.w}` }} />)}
          </button>
        ))}
      </div>
      <h3>Store</h3>
      {buttons(group("store"))}
      <h3>More</h3>
      {buttons(group("more"))}
      <h3>Google</h3>
      {buttons(group("google"))}
      {media && <MediaPicker onPick={(src) => insert("image", { src })} onClose={() => setMedia(false)} />}
    </>
  );
}

const addresses = (d: SiteData) => new Set([...d.pages.map((p) => p.slug), "admin", "api", "product", "checkout", "order", "track", "search", "media", "seed"]);
const emptyPage = (d: SiteData, title: string, kind: Page["kind"], parentId: string | null = null, url?: string): Page => ({
  id: uid(), title, slug: uniqueSlug(title, addresses(d)), parentId, hidden: false, home: false, kind, url,
  header: { type: "title", image: "", title: kind === "page" ? title : "" }, description: "",
  sections: kind === "embed" ? [newSection([newBlock("embed")])] : [],
});

/** Pages in menu order, each with how far it is nested. */
function flatten(pages: Page[], parentId: string | null = null, depth = 0): { page: Page; depth: number }[] {
  return pages.filter((p) => p.parentId === parentId).flatMap((page) => [{ page, depth }, ...flatten(pages, page.id, depth + 1)]);
}

type Ask = { kind: Page["kind"]; parentId: string | null; edit?: Page };

function PageForm({ ask, onClose }: { ask: Ask; onClose: () => void }) {
  const change = useEditor((s) => s.change);
  const openPage = useEditor((s) => s.openPage);
  const [title, setTitle] = useState(ask.edit?.title ?? "");
  const [url, setUrl] = useState(ask.edit?.url ?? "");
  const [description, setDescription] = useState(ask.edit?.description ?? "");
  const kind = ask.edit?.kind ?? ask.kind;
  const names = { page: "page", link: "link", section: "menu section", embed: "full page embed" };
  function save(e: React.FormEvent) {
    e.preventDefault();
    let id = ask.edit?.id ?? "";
    change((d) => {
      const page = d.pages.find((p) => p.id === ask.edit?.id);
      if (page) {
        if (page.header.title === page.title) page.header.title = title;
        Object.assign(page, { title, description, ...(kind === "link" ? { url } : {}) });
      } else {
        const made = emptyPage(d, title, kind, ask.parentId, kind === "link" ? url : undefined);
        made.description = description;
        d.pages.push(made);
        id = made.id;
      }
    });
    openPage(id);
    onClose();
  }
  return (
    <Dialog title={ask.edit ? "Page properties" : `New ${names[kind]}`} onClose={onClose}>
      <form onSubmit={save} className="a-form">
        <Field label="Name"><input required maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)} autoFocus /></Field>
        {kind === "link" && <Field label="Web address" hint="Starts with https:// or /"><input required value={url} onChange={(e) => setUrl(e.target.value)} pattern="(https?://|/|mailto:).*" /></Field>}
        {kind === "page" && <Field label="Short description for search results"><textarea maxLength={300} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} /></Field>}
        <button className="a-btn primary">{ask.edit ? "Save" : "Create"}</button>
      </form>
    </Dialog>
  );
}

function PageRow({ page, depth, onAsk, onDelete }: { page: Page; depth: number; onAsk: (a: Ask) => void; onDelete: (p: Page) => void }) {
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({ id: page.id });
  const active = useEditor((s) => currentPage(s.data, s.pageId).id === page.id);
  const change = useEditor((s) => s.change);
  const openPage = useEditor((s) => s.openPage);
  const set = (fn: (p: Page, d: SiteData) => void) => change((d) => { const p = d.pages.find((x) => x.id === page.id); if (p) fn(p, d); });
  const system = page.slug === "cart" || page.slug === "account";
  return (
    <li ref={setNodeRef} className={`a-page${active ? " active" : ""}`} style={{ paddingLeft: 4 + depth * 20, transform: transform ? `translate(${transform.x}px, ${transform.y}px)` : undefined, transition, zIndex: isDragging ? 2 : undefined }}>
      <span {...attributes} {...listeners} className="a-drag" aria-label={`Move ${page.title}`}><Icon name="drag" /></span>
      <button type="button" className="a-pagename" onClick={() => openPage(page.id)}>
        {page.title}
        <small>{[page.home && "homepage", page.hidden && "hidden from menu", page.kind === "link" && "link", page.kind === "section" && "menu section"].filter(Boolean).join(", ")}</small>
      </button>
      <Menu label={`Options for ${page.title}`} trigger={<Icon name="more" />} items={[
        !page.home && page.kind !== "section" && page.kind !== "link" && { label: "Make homepage", onClick: () => change((d) => { d.pages.forEach((p) => { p.home = p.id === page.id; if (p.home) { p.hidden = false; p.parentId = null; } }); }) },
        !system && { label: "Duplicate", onClick: () => change((d) => {
          const copy = structuredClone(page);
          Object.assign(copy, { id: uid(), title: `${page.title} copy`, home: false, slug: uniqueSlug(`${page.title} copy`, addresses(d)) });
          if (copy.header.title === page.title) copy.header.title = copy.title;
          copy.sections.forEach((s) => { s.id = uid(); s.blocks.forEach((b) => { b.id = uid(); }); });
          d.pages.splice(d.pages.findIndex((p) => p.id === page.id) + 1, 0, copy);
        }) },
        { label: "Properties", onClick: () => onAsk({ kind: page.kind, parentId: page.parentId, edit: page }) },
        { label: "Add subpage", onClick: () => onAsk({ kind: "page", parentId: page.id }) },
        !page.home && { label: page.hidden ? "Show in navigation" : "Hide from navigation", onClick: () => set((p) => { p.hidden = !p.hidden; }) },
        !!page.parentId && { label: "Move out one level", onClick: () => set((p, d) => { p.parentId = d.pages.find((x) => x.id === p.parentId)?.parentId ?? null; }) },
        !page.home && !system && { label: "Delete", danger: true, onClick: () => onDelete(page) },
      ]} />
    </li>
  );
}

export function PagesPanel() {
  const data = useEditor((s) => s.data);
  const change = useEditor((s) => s.change);
  const say = useEditor((s) => s.say);
  const [filter, setFilter] = useState("");
  const [ask, setAsk] = useState<Ask | null>(null);
  const [doomed, setDoomed] = useState<Page | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const list = flatten(data.pages).filter(({ page }) => page.title.toLowerCase().includes(filter.toLowerCase()));

  // Dropping puts a page next to the target; dragging it to the right nests it under the page above.
  function drop({ active, over, delta }: DragEndEvent) {
    if (!over) return;
    change((d) => {
      const order = flatten(d.pages).map((r) => r.page);
      const from = order.findIndex((p) => p.id === active.id);
      const to = order.findIndex((p) => p.id === over.id);
      const moved = order[from];
      const next = arrayMove(order, from, to);
      const above = next[to - 1];
      if (delta.x > 28 && above && !moved.home) moved.parentId = above.id;
      else if (delta.x < -28) moved.parentId = d.pages.find((p) => p.id === moved.parentId)?.parentId ?? null;
      else if (from !== to) moved.parentId = order[to].parentId === moved.id ? moved.parentId : order[to].parentId;
      // A page can never sit inside its own branch.
      for (let p = next.find((x) => x.id === moved.parentId); p; p = next.find((x) => x.id === p!.parentId)) if (p.id === moved.id) { moved.parentId = null; break; }
      d.pages = next;
    });
  }

  function remove(page: Page) {
    change((d) => {
      d.pages = d.pages.filter((p) => p.id !== page.id);
      d.pages.forEach((p) => { if (p.parentId === page.id) p.parentId = page.parentId; });
    });
    setDoomed(null);
    say(`“${page.title}” deleted`);
  }

  return (
    <>
      <input className="a-input" placeholder="Filter pages" aria-label="Filter pages" value={filter} onChange={(e) => setFilter(e.target.value)} />
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={drop}>
        <SortableContext items={list.map((r) => r.page.id)} strategy={verticalListSortingStrategy}>
          <ul className="a-pages">{list.map(({ page, depth }) => <PageRow key={page.id} page={page} depth={depth} onAsk={setAsk} onDelete={setDoomed} />)}</ul>
        </SortableContext>
      </DndContext>
      <p className="a-hint">Drag to reorder. Drag to the right to put a page inside the one above.</p>
      <Menu className="a-fab" label="Add a page" trigger={<Icon name="plus" />} items={[
        { label: "New page", onClick: () => setAsk({ kind: "page", parentId: null }) },
        { label: "New link", onClick: () => setAsk({ kind: "link", parentId: null }) },
        { label: "Full page embed", onClick: () => setAsk({ kind: "embed", parentId: null }) },
        { label: "New menu section", onClick: () => setAsk({ kind: "section", parentId: null }) },
      ]} />
      {ask && <PageForm ask={ask} onClose={() => setAsk(null)} />}
      {doomed && (
        <Dialog title={`Delete “${doomed.title}”?`} onClose={() => setDoomed(null)}>
          <p>The page and everything on it will be removed. You can bring it back with Undo.</p>
          <div className="a-row"><button type="button" className="a-btn danger" onClick={() => remove(doomed)}>Delete page</button><button type="button" className="a-btn plain" onClick={() => setDoomed(null)}>Keep it</button></div>
        </Dialog>
      )}
    </>
  );
}

const SWATCHES: [keyof ThemeColors, string][] = [["bg", "Background"], ["panel", "Panels"], ["text", "Text"], ["muted", "Quiet text"], ["accent", "Accent"], ["line", "Lines"]];

export function ThemesPanel() {
  const theme = useEditor((s) => s.data.theme);
  const change = useEditor((s) => s.change);
  const colors = themeColors(theme);
  const warnings = themeWarnings(colors);
  const choose = (preset: Exclude<ThemePreset, "custom">) => change((d) => { d.theme.preset = preset; d.theme.accent = PRESETS[preset].colors.accent; });
  return (
    <>
      <h3>Custom</h3>
      {theme.preset === "custom" && theme.custom ? (
        <div className="a-form">
          {SWATCHES.map(([key, label]) => (
            <label key={key} className="a-color"><input type="color" value={theme.custom![key]} onChange={(e) => change((d) => { d.theme.custom![key] = e.target.value; }, `color:${key}`)} /> {label}</label>
          ))}
        </div>
      ) : (
        <button type="button" className="a-btn" onClick={() => change((d) => { d.theme.custom = { ...colors }; d.theme.preset = "custom"; })}><Icon name="plus" /> Create theme</button>
      )}
      {warnings.map((w) => <p key={w} className="a-error" role="alert">{w}</p>)}
      <h3>Themes</h3>
      {(Object.keys(PRESETS) as Exclude<ThemePreset, "custom">[]).map((key) => {
        const p = PRESETS[key];
        const on = theme.preset === key;
        return (
          <div key={key} className={`a-theme${on ? " active" : ""}`}>
            <button type="button" className="a-themecard" aria-pressed={on} onClick={() => choose(key)} style={{ background: p.colors.bg, color: p.colors.text, borderColor: p.colors.line }}>{p.name}</button>
            {on && (
              <div className="a-row" role="group" aria-label="Accent colour">
                {p.accents.map((a) => <button key={a} type="button" className="a-dot" aria-label={`Accent ${a}`} aria-pressed={theme.accent === a} style={{ background: a }} onClick={() => change((d) => { d.theme.accent = a; })} />)}
              </div>
            )}
          </div>
        );
      })}
      <Field label="Font style">
        <select value={theme.font} onChange={(e) => change((d) => { d.theme.font = e.target.value as typeof theme.font; })}>
          {Object.entries(FONTS).map(([key, f]) => <option key={key} value={key}>{f.name}</option>)}
        </select>
      </Field>
      <p className="a-hint">The theme changes the whole store when you publish.</p>
      <IconButton icon="undo" label="Back to the Eclipse theme" onClick={() => choose("eclipse")} />
    </>
  );
}
