"use client";
import { useState } from "react";
import { ALL_SIZES, type ProductImage } from "@/lib/types";
import { ApiError, uploadImage } from "../editor/api";
import { useAction } from "./common";
import { CardHead, Tile } from "./icons";

export interface ProductDraft {
  id?: string; updatedAt?: string; demoPrice?: boolean;
  name: string; category: string; description: string; price: string; compareAt: string;
  images: ProductImage[]; sizes: { size: string; color: string; stock: number; sku: string }[]; collections: string; status: "draft" | "published"; releaseAt: string | null;
  seoTitle: string; seoDescription: string;
}

const local = (iso: string | null) => { if (!iso) return ""; const d = new Date(iso); return new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };

export function ProductForm({ start, blob, currency, categories }: { start: ProductDraft; blob: boolean; currency: string; categories: string[] }) {
  const [p, setP] = useState(start);
  const [colors, setColors] = useState(() => [...new Set(start.sizes.map((s) => s.color))].filter(Boolean));
  const [newColor, setNewColor] = useState("");
  const [realPrice, setReal] = useState(false);
  const [uploading, setUploading] = useState("");
  const { run, busy, note, router } = useAction();
  const set = (patch: Partial<ProductDraft>) => setP((old) => ({ ...old, ...patch }));
  const image = (i: number, patch: Partial<ProductImage>) => set({ images: p.images.map((x, n) => (n === i ? { ...x, ...patch } : x)) });
  const move = (i: number, by: number) => { const list = [...p.images]; const [x] = list.splice(i, 1); list.splice(i + by, 0, x); set({ images: list }); };

  function addColor() {
    const name = newColor.trim();
    if (!name || colors.some((c) => c.toLowerCase() === name.toLowerCase())) return;
    // The first colour takes over the sizes already chosen. Later ones copy the sizes with no stock.
    const rows = colors.length ? p.sizes.filter((s) => s.color === colors[0]).map((s) => ({ ...s, color: name, stock: 0, sku: "" })) : [];
    set({ sizes: colors.length ? [...p.sizes, ...rows] : p.sizes.map((s) => ({ ...s, color: name })) });
    setColors([...colors, name]);
    setNewColor("");
  }
  function removeColor(name: string) {
    const left = colors.filter((c) => c !== name);
    if (!confirm(left.length ? `Remove ${name} and its stock?` : `Sell this product without colours? Its sizes and stock stay.`)) return;
    set({
      sizes: left.length ? p.sizes.filter((s) => s.color !== name) : p.sizes.map((s) => ({ ...s, color: "" })),
      images: p.images.map((i) => (i.color === name ? { ...i, color: "" } : i)),
    });
    setColors(left);
  }

  async function add(files: FileList | null) {
    if (!files) return;
    let list = p.images;
    for (const [n, file] of [...files].entries()) {
      setUploading(`Uploading ${n + 1} of ${files.length}…`);
      try {
        const url = await uploadImage(file, blob);
        list = [...list, { url, alt: "", role: list.length === 0 ? "front" : list.length === 1 ? "back" : "detail" }];
        set({ images: list });
      } catch (error) {
        return setUploading(error instanceof ApiError ? error.message : "The upload did not finish. Try again.");
      }
    }
    setUploading("");
  }

  async function save(status: ProductDraft["status"]) {
    const body = { name: p.name, category: p.category, description: p.description, price: p.price, compareAt: p.compareAt, realPrice, images: p.images, sizes: p.sizes, collections: p.collections, status, releaseAt: p.releaseAt, updatedAt: p.updatedAt, seoTitle: p.seoTitle, seoDescription: p.seoDescription };
    const out = await run(p.id ? `/api/admin/products/${p.id}` : "/api/admin/products", p.id ? "PUT" : "POST", body, status === "published" ? "Saved. It is in your store." : "Saved as a draft.");
    if (!out) return;
    // Load the saved copy fresh so the next save starts from it.
    if (p.id) location.reload();
    else router.push(`/admin/products/${out.id}`);
  }

  return (
    <form className="a-product" onSubmit={(e) => { e.preventDefault(); void save(p.status); }}>
      <div className="a-card">
        <CardHead icon="image" title="Photos" />
        <ul className="a-photos">
          {p.images.map((img, i) => (
            <li key={img.url}>
              <img src={img.url} alt="" />
              <label className="a-field"><span>Shows</span>
                <select value={img.role} onChange={(e) => image(i, { role: e.target.value as ProductImage["role"] })}><option value="front">Front</option><option value="back">Back</option><option value="detail">Close-up</option></select>
              </label>
              {colors.length > 0 && (
                <label className="a-field"><span>Colour</span>
                  <select value={img.color ?? ""} onChange={(e) => image(i, { color: e.target.value })}><option value="">Any colour</option>{colors.map((c) => <option key={c}>{c}</option>)}</select>
                </label>
              )}
              <label className="a-field"><span>Description for screen readers</span><input value={img.alt} onChange={(e) => image(i, { alt: e.target.value })} /></label>
              <div className="a-row">
                <button type="button" className="a-btn" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move photo ${i + 1} earlier`}>←</button>
                <button type="button" className="a-btn" disabled={i === p.images.length - 1} onClick={() => move(i, 1)} aria-label={`Move photo ${i + 1} later`}>→</button>
                <button type="button" className="a-btn plain" onClick={() => set({ images: p.images.filter((_, n) => n !== i) })}>Remove</button>
              </div>
            </li>
          ))}
        </ul>
        <label className="a-drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void add(e.dataTransfer.files); }}>
          <Tile name="image" />
          <span>Add photos (drop them here or click)</span>
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="a-file" onChange={(e) => { void add(e.target.files); e.target.value = ""; }} />
        </label>
        <p role="status" className="a-hint">{uploading}</p>
      </div>

      <div className="a-card">
        <CardHead icon="products" title="Details" tone="blue" />
        <label className="a-field"><span>Name</span><input value={p.name} onChange={(e) => set({ name: e.target.value })} required /></label>
        <label className="a-field"><span>Category</span>
          <select value={p.category} onChange={(e) => set({ category: e.target.value })}>{categories.map((c) => <option key={c} value={c}>{c[0].toUpperCase() + c.slice(1)}</option>)}</select>
          <small>Add more categories in Settings.</small>
        </label>
        <div className="a-two">
          <label className="a-field"><span>Price ({currency})</span><input inputMode="decimal" value={p.price} onChange={(e) => set({ price: e.target.value })} required /></label>
          <label className="a-field"><span>Old price (optional)</span><input inputMode="decimal" value={p.compareAt} onChange={(e) => set({ compareAt: e.target.value })} /></label>
        </div>
        {p.demoPrice && (
          <div className="a-warn">
            This is a demo price. Change it to your real price, or tick the box if it is already right.
            <label className="a-check"><input type="checkbox" checked={realPrice} onChange={(e) => setReal(e.target.checked)} />This is the real price</label>
          </div>
        )}

        <fieldset className="a-field">
          <legend>Sizes and stock</legend>
          {(colors.length ? colors : [""]).map((color) => (
            <div key={color} className={color ? "a-item a-form" : "a-form"}>
              {color && <div className="a-row"><strong>{color}</strong><button type="button" className="a-btn plain a-error a-end" onClick={() => removeColor(color)}>Remove {color}</button></div>}
              {(["Kids", "Adults"] as const).map((group) => (
                <div key={group}>
                  <p className="a-hint">{group}</p>
                  <div className="a-row">
                    {ALL_SIZES.filter((s) => s.group === group).map((s) => {
                      const mine = (x: ProductDraft["sizes"][number]) => x.size === s.key && x.color === color;
                      const on = p.sizes.find(mine);
                      const name = `${color ? `${color} ` : ""}${group} ${s.label}`;
                      return (
                        <div key={s.key} className="a-size">
                          <button type="button" className="a-btn" aria-pressed={!!on} aria-label={name}
                            onClick={() => set({ sizes: on ? p.sizes.filter((x) => !mine(x)) : [...p.sizes, { size: s.key, color, stock: 0, sku: "" }] })}>{s.label}</button>
                          {on && <input type="number" min={0} aria-label={`Stock for ${name}`} value={on.stock}
                            onChange={(e) => set({ sizes: p.sizes.map((x) => (mine(x) ? { ...x, stock: Math.max(0, Math.floor(Number(e.target.value) || 0)) } : x)) })} />}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ))}
          <div className="a-row">
            <input className="a-input" aria-label="New colour" placeholder="Add a colour, such as Black" maxLength={30} value={newColor} onChange={(e) => setNewColor(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addColor(); } }} />
            <button type="button" className="a-btn" onClick={addColor}>Add colour</button>
          </div>
          <small>Choose a size, then type how many you have. Stock codes (SKU) are on the Inventory page.</small>
        </fieldset>

        <label className="a-field"><span>Description</span><textarea rows={5} value={p.description} onChange={(e) => set({ description: e.target.value })} /></label>
        <label className="a-field"><span>Collections (optional)</span><input value={p.collections} onChange={(e) => set({ collections: e.target.value })} /><small>Separate with commas, for example: summer, christmas</small></label>
        <label className="a-field"><span>Release on (optional)</span>
          <input type="datetime-local" value={local(p.releaseAt)} onChange={(e) => set({ releaseAt: e.target.value ? new Date(e.target.value).toISOString() : null })} />
          <small>A published product stays hidden until this time.</small>
        </label>
        <details className="a-more">
          <summary>How it looks on Google (optional)</summary>
          <label className="a-field"><span>Title</span><input maxLength={120} placeholder={p.name} value={p.seoTitle} onChange={(e) => set({ seoTitle: e.target.value })} /><small>About 60 letters show. Left empty, the product name is used.</small></label>
          <label className="a-field"><span>Description</span><textarea rows={3} maxLength={320} placeholder={p.description} value={p.seoDescription} onChange={(e) => set({ seoDescription: e.target.value })} /><small>About 155 letters show. Left empty, the product description is used.</small></label>
        </details>

        <div className="a-row">
          <button type="button" className="a-btn primary" disabled={busy || !!uploading.endsWith("…")} onClick={() => void save("published")}>{p.status === "published" ? "Save changes" : "Publish"}</button>
          <button type="button" className="a-btn" disabled={busy} onClick={() => void save("draft")}>{p.status === "published" ? "Take off sale" : "Save draft"}</button>
          {p.id && <button type="button" className="a-btn" disabled={busy} onClick={async () => { const out = await run(`/api/admin/products/${p.id}`, "POST", {}, "Copied"); if (out?.id) router.push(`/admin/products/${out.id}`); }}>Duplicate</button>}
          {p.id && <button type="button" className="a-btn plain a-error" disabled={busy} onClick={async () => { if (confirm(`Delete “${p.name}”? It disappears from the store and any page section that features it. Past orders keep their details.`) && (await run(`/api/admin/products/${p.id}`, "DELETE"))) router.push("/admin/products"); }}>Delete</button>}
        </div>
        {note}
      </div>
    </form>
  );
}
