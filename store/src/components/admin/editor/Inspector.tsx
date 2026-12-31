"use client";
/** Settings for whatever is selected on the page, in plain words. */
import { BLOCKS } from "@/lib/blocks";
import { CATEGORIES, type Block, type HeaderType } from "@/lib/types";
import { currentPage, findBlock, findSection, patchBlock, useEditor } from "./store";
import { Field, ImageField, IconButton } from "./ui";

type Kind = "text" | "long" | "image" | "product" | "products" | "category" | "collection";
const F: Record<string, [string, string, Kind?][]> = {
  hero: [["logo", "Logo", "image"], ["backdrop", "Background sky", "image"], ["line", "Line under the logo"], ["button", "Button words"], ["href", "Button goes to"]],
  signature: [["product", "Product", "product"], ["title", "Heading"], ["sentence", "Sentence", "long"], ["button", "Button words"]],
  runStars: [["product", "Product", "product"], ["title", "Heading"], ["button", "Button words"]],
  whiteShirts: [["title", "Heading"], ["products", "Shirts shown", "products"]],
  collectionRun: [["title", "Heading"], ["collection", "Which products", "collection"]],
  gymShorts: [["product", "Product", "product"], ["title", "Heading"], ["button", "Button words"]],
  christmas: [["product", "Product", "product"], ["title", "Heading"], ["button", "Button words"], ["href", "Button goes to"]],
  emailSignup: [["title", "Heading"], ["note", "Small print"], ["button", "Button words"]],
  announcement: [["text", "Message"], ["href", "Link (optional)"]],
  productGrid: [["title", "Heading (optional)"], ["category", "Category", "category"], ["collection", "Collection", "collection"]],
  singleProduct: [["product", "Product", "product"]],
  buyBox: [["product", "Product", "product"]],
  button: [["label", "Words"], ["href", "Goes to"]],
  embed: [["url", "Web address"], ["code", "Or embed code", "long"]],
  youtube: [["url", "YouTube link"]],
  calendar: [["url", "Google Calendar embed link"]],
  map: [["query", "Address or place"]],
  gdoc: [["url", "Share link"]],
  collapsible: [["title", "Heading"]],
  image: [["src", "Picture", "image"], ["alt", "Description for people who cannot see it"], ["href", "Link (optional)"]],
};

function Control({ section, block, name, label, kind = "text" }: { section: string; block: Block; name: string; label: string; kind?: Kind }) {
  const catalog = useEditor((s) => s.catalog);
  const value = block.props[name];
  const set = (v: unknown) => patchBlock(section, block.id, { [name]: v });
  if (kind === "image") return <ImageField label={label} value={String(value ?? "")} onChange={set} />;
  if (kind === "long") return <Field label={label}><textarea rows={4} value={String(value ?? "")} onChange={(e) => set(e.target.value)} /></Field>;
  if (kind === "product") return (
    <Field label={label}><select value={String(value ?? "")} onChange={(e) => set(e.target.value)}><option value="">Choose a product</option>{catalog.map((p) => <option key={p.id} value={p.slug}>{p.name}</option>)}</select></Field>
  );
  if (kind === "products") return (
    <fieldset className="a-field"><legend>{label}</legend>
      {catalog.map((p) => <label key={p.id} className="a-check"><input type="checkbox" checked={(value ?? []).includes(p.slug)} onChange={(e) => set(e.target.checked ? [...(value ?? []), p.slug] : value.filter((s: string) => s !== p.slug))} /> {p.name}</label>)}
    </fieldset>
  );
  if (kind === "category" || kind === "collection") {
    const options = kind === "category" ? [...new Set([...CATEGORIES, ...catalog.map((p) => p.category)])] : [...new Set(catalog.flatMap((p) => p.collections))];
    return <Field label={label}><select value={String(value ?? "")} onChange={(e) => set(e.target.value)}><option value="">All</option>{options.map((o) => <option key={o} value={o}>{o[0].toUpperCase() + o.slice(1)}</option>)}</select></Field>;
  }
  return <Field label={label}><input value={String(value ?? "")} onChange={(e) => set(e.target.value)} /></Field>;
}

/** Repeating entries: category tiles, carousel pictures, social links. */
function List({ section, block, name, fields, empty, add }: { section: string; block: Block; name: string; fields: [string, string, ("image" | "text")?][]; empty: Record<string, string>; add: string }) {
  const items: Record<string, string>[] = block.props[name] ?? [];
  const set = (next: Record<string, string>[]) => patchBlock(section, block.id, { [name]: next }, `${block.id}:${name}`);
  return (
    <>
      {items.map((item, i) => (
        <fieldset key={i} className="a-field a-item">
          <legend>{i + 1}</legend>
          {fields.map(([key, label, kind]) => kind === "image"
            ? <ImageField key={key} label={label} value={item[key] ?? ""} onChange={(v) => set(items.map((x, n) => (n === i ? { ...x, [key]: v } : x)))} />
            : <Field key={key} label={label}><input value={item[key] ?? ""} onChange={(e) => set(items.map((x, n) => (n === i ? { ...x, [key]: e.target.value } : x)))} /></Field>)}
          <IconButton icon="trash" label="Remove" onClick={() => set(items.filter((_, n) => n !== i))} />
        </fieldset>
      ))}
      <button type="button" className="a-btn" onClick={() => set([...items, { ...empty }])}>{add}</button>
    </>
  );
}

export function Inspector() {
  const selected = useEditor((s) => s.selected);
  const data = useEditor((s) => s.data);
  const pageId = useEditor((s) => s.pageId);
  const change = useEditor((s) => s.change);
  const select = useEditor((s) => s.select);
  if (!selected) return null;

  if (selected.section === "header") {
    const page = currentPage(data, pageId);
    const set = (patch: Partial<typeof page.header>, key?: string) => change((d) => { Object.assign(currentPage(d, pageId).header, patch); }, key);
    return (
      <div className="a-inspector">
        <header><h2>Header</h2><IconButton icon="close" label="Close" onClick={() => select(null)} /></header>
        <Field label="Heading" hint="Leave empty for no header"><input value={page.header.title} onChange={(e) => set({ title: e.target.value }, "header-title")} /></Field>
        <Field label="Header type">
          <select value={page.header.type} onChange={(e) => set({ type: e.target.value as HeaderType })}>
            <option value="cover">Cover</option><option value="large">Large banner</option><option value="banner">Banner</option><option value="title">Title only</option>
          </select>
        </Field>
        {page.header.type !== "title" && <ImageField label="Header picture" value={page.header.image} onChange={(image) => set({ image })} />}
      </div>
    );
  }

  const found = findSection(data, selected.section);
  if (!found) return null;
  const block = selected.block ? findBlock(data, selected.section, selected.block) : undefined;
  const background = found.section.background === "image" && (
    <ImageField label="Section background picture" value={found.section.bgImage ?? ""} onChange={(url) => change((d) => { const f = findSection(d, selected.section); if (f) f.section.bgImage = url; })} />
  );
  // Text is edited on the page itself, so it needs no panel.
  if (!background && (!block || (!F[block.type] && !["categoryTiles", "carousel", "social"].includes(block.type)))) return null;

  return (
    <div className="a-inspector">
      <header><h2>{block ? BLOCKS[block.type].label : "Section"}</h2><IconButton icon="close" label="Close" onClick={() => select(null)} /></header>
      {background}
      {block && (F[block.type] ?? []).map(([name, label, kind]) => <Control key={`${block.id}-${name}`} section={selected.section} block={block} name={name} label={label} kind={kind} />)}
      {block?.type === "image" && (
        <>
          <Field label="Crop">
            <select value={block.props.ratio} onChange={(e) => patchBlock(selected.section, block.id, { ratio: e.target.value })}>
              <option value="auto">Whole picture</option><option value="1/1">Square</option><option value="4/5">Portrait</option><option value="3/2">Landscape</option><option value="16/9">Wide</option>
            </select>
          </Field>
          {block.props.ratio !== "auto" && (
            <Field label="Keep in view">
              <select value={block.props.focus} onChange={(e) => patchBlock(selected.section, block.id, { focus: e.target.value })}>
                <option value="50% 50%">Middle</option><option value="50% 0%">Top</option><option value="50% 100%">Bottom</option><option value="0% 50%">Left</option><option value="100% 50%">Right</option>
              </select>
            </Field>
          )}
        </>
      )}
      {block?.type === "categoryTiles" && <List section={selected.section} block={block} name="items" add="Add tile" empty={{ label: "New", image: "/seed/banner.webp", href: "/shirts" }} fields={[["label", "Name"], ["image", "Picture", "image"], ["href", "Goes to"]]} />}
      {block?.type === "carousel" && <List section={selected.section} block={block} name="images" add="Add picture" empty={{ src: "/seed/banner.webp", alt: "" }} fields={[["src", "Picture", "image"], ["alt", "Description"]]} />}
      {block?.type === "social" && <List section={selected.section} block={block} name="links" add="Add link" empty={{ label: "Instagram", href: "https://" }} fields={[["label", "Name"], ["href", "Web address"]]} />}
      {block?.type === "collapsible" && <p className="a-hint">Text inside the group:</p>}
      {block?.type === "collapsible" && <Field label="Details"><textarea rows={5} value={String(block.props.html).replace(/<\/p><p>/g, "\n").replace(/<[^>]+>/g, "")}
        onChange={(e) => patchBlock(selected.section, block.id, { html: e.target.value.split("\n").map((l) => `<p>${l.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</p>`).join("") })} /></Field>}
    </div>
  );
}
