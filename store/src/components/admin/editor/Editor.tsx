"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { PublicProduct, SiteData } from "@/lib/types";
import { ApiError, call } from "./api";
import { currentPage, useEditor } from "./store";
import { Canvas } from "./Canvas";
import { Inspector } from "./Inspector";
import { InsertPanel, PagesPanel, ThemesPanel } from "./Panels";
import { Dialog, Field, Icon, IconButton, ImageField, Menu } from "./ui";

export interface EditorProps { data: SiteData; published: SiteData; revision: number; catalog: PublicProduct[]; currency: string; siteUrl: string }
const LOCAL = "ow-editor-draft";
const STATUS = { saved: "All changes saved", saving: "Saving…", unsaved: "Saving…", offline: "Offline. Changes are kept on this computer", conflict: "Not saved: someone else edited", error: "Not saved" };

/** Saves the draft shortly after each change. Nothing reaches shoppers until Publish. */
function useAutosave(ready: boolean) {
  const data = useEditor((s) => s.data);
  const status = useEditor((s) => s.status);
  const busy = useRef(false);
  const save = useCallback(async (force = false) => {
    const { data, revision, status } = useEditor.getState();
    if (busy.current || (!force && status !== "unsaved" && status !== "offline")) return;
    busy.current = true;
    useEditor.setState({ status: "saving" });
    try {
      const out = await call<{ revision: number }>("/api/admin/site", "PUT", { data, revision, force });
      localStorage.removeItem(LOCAL);
      useEditor.setState({ revision: out.revision, problem: "", status: useEditor.getState().data === data ? "saved" : "unsaved" });
    } catch (error) {
      if (error instanceof ApiError) useEditor.setState({ status: error.status === 409 ? "conflict" : "error", problem: error.message });
      else useEditor.setState({ status: "offline" });
      localStorage.setItem(LOCAL, JSON.stringify({ data: useEditor.getState().data, revision }));
    } finally {
      busy.current = false;
    }
  }, []);

  useEffect(() => {
    if (!ready || (status !== "unsaved" && status !== "offline")) return;
    if (status === "offline") localStorage.setItem(LOCAL, JSON.stringify({ data, revision: useEditor.getState().revision }));
    const t = setTimeout(() => void save(), status === "offline" ? 4000 : 700);
    return () => clearTimeout(t);
  }, [data, status, ready, save]);

  useEffect(() => {
    const online = () => void save();
    const leave = (e: BeforeUnloadEvent) => { if (useEditor.getState().status !== "saved") e.preventDefault(); };
    addEventListener("online", online);
    addEventListener("beforeunload", leave);
    return () => { removeEventListener("online", online); removeEventListener("beforeunload", leave); };
  }, [save]);
  return save;
}

function Versions({ onClose }: { onClose: () => void }) {
  const [list, setList] = useState<{ id: string; label: string; by: string; at: string }[] | null>(null);
  const [name, setName] = useState("");
  const load = useCallback(() => call<NonNullable<typeof list>>("/api/admin/versions").then(setList), []);
  useEffect(() => { void load(); }, [load]);
  return (
    <Dialog title="Version history" onClose={onClose}>
      <form className="a-row" onSubmit={async (e) => { e.preventDefault(); await call("/api/admin/versions", "POST", { label: name, data: useEditor.getState().data }); setName(""); await load(); }}>
        <input className="a-input" placeholder="Name this version" aria-label="Name this version" required value={name} onChange={(e) => setName(e.target.value)} />
        <button className="a-btn">Save version</button>
      </form>
      {!list && <p>Loading…</p>}
      {list?.length === 0 && <p>No versions yet. One is kept every time you publish.</p>}
      <ul className="a-list">
        {list?.map((v) => (
          <li key={v.id}>
            <span><strong>{v.label}</strong><small>{new Date(v.at).toLocaleString()} by {v.by}</small></span>
            <button type="button" className="a-btn" onClick={async () => {
              const { data } = await call<{ data: SiteData }>(`/api/admin/versions/${v.id}`);
              useEditor.getState().replace(data);
              useEditor.getState().say("Version restored. Publish when you are happy with it.");
              onClose();
            }}>Restore</button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}

function Share({ onClose }: { onClose: () => void }) {
  const [people, setPeople] = useState<{ email: string; name: string; role: string }[]>([]);
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const load = useCallback(() => call<typeof people>("/api/admin/share").then(setPeople).catch((e) => setError(e.message)), []);
  useEffect(() => { void load(); }, [load]);
  const set = async (who: string, role: "editor" | "none") => {
    setError("");
    try { await call("/api/admin/share", "POST", { email: who, role }); setEmail(""); await load(); }
    catch (e) { setError((e as Error).message); }
  };
  return (
    <Dialog title="Share with another editor" onClose={onClose}>
      <form className="a-row" onSubmit={(e) => { e.preventDefault(); void set(email, "editor"); }}>
        <input className="a-input" type="email" required placeholder="Their email address" aria-label="Their email address" value={email} onChange={(e) => setEmail(e.target.value)} />
        <button className="a-btn primary">Add editor</button>
      </form>
      {error && <p className="a-error" role="alert">{error}</p>}
      <ul className="a-list">
        {people.map((p) => (
          <li key={p.email}>
            <span><strong>{p.name}</strong><small>{p.email}, {p.role}</small></span>
            {p.role === "editor" && <button type="button" className="a-btn plain" onClick={() => set(p.email, "none")}>Remove</button>}
          </li>
        ))}
      </ul>
    </Dialog>
  );
}

function Settings({ onClose }: { onClose: () => void }) {
  const data = useEditor((s) => s.data);
  const change = useEditor((s) => s.change);
  const [tab, setTab] = useState("Navigation");
  const s = data.settings;
  const set = (fn: (v: SiteData["settings"]) => void, key?: string) => change((d) => fn(d.settings), key);
  return (
    <Dialog title="Settings" onClose={onClose} wide>
      <div className="a-settings">
        <nav aria-label="Settings">{["Navigation", "Brand images", "Viewer tools", "Analytics", "Announcement banner"].map((t) => <button key={t} type="button" aria-current={tab === t} onClick={() => setTab(t)}>{t}</button>)}</nav>
        <div className="a-form">
          {tab === "Navigation" && (
            <>
              <Field label="Mode"><select value={s.navigation.mode} onChange={(e) => set((v) => { v.navigation.mode = e.target.value as "top" | "side"; })}><option value="top">Top</option><option value="side">Side</option></select></Field>
              <Field label="Color"><select value={s.navigation.color} onChange={(e) => set((v) => { v.navigation.color = e.target.value as "transparent" | "solid"; })}><option value="transparent">Transparent</option><option value="solid">Solid</option></select></Field>
            </>
          )}
          {tab === "Brand images" && (
            <>
              <ImageField label="Logo" value={s.brand.logo} onChange={(url) => set((v) => { v.brand.logo = url; })} />
              <ImageField label="Browser tab icon" value={s.brand.favicon} onChange={(url) => set((v) => { v.brand.favicon = url; })} />
            </>
          )}
          {tab === "Viewer tools" && (
            <>
              <label className="a-check"><input type="checkbox" checked={s.viewerTools.search} onChange={(e) => set((v) => { v.viewerTools.search = e.target.checked; })} /> Search button</label>
              <label className="a-check"><input type="checkbox" checked={s.viewerTools.backToTop} onChange={(e) => set((v) => { v.viewerTools.backToTop = e.target.checked; })} /> Back to top button</label>
            </>
          )}
          {tab === "Analytics" && <Field label="Google Analytics measurement ID" hint="Looks like G-XXXXXXX. Leave empty to turn off."><input defaultValue={s.analytics.measurementId} pattern="G-[A-Z0-9]{4,20}" onBlur={(e) => { if (!e.target.value || e.target.checkValidity()) set((v) => { v.analytics.measurementId = e.target.value; }); }} /></Field>}
          {tab === "Announcement banner" && (
            <>
              <label className="a-check"><input type="checkbox" checked={s.announcement.enabled} onChange={(e) => set((v) => { v.announcement.enabled = e.target.checked; })} /> Show banner</label>
              <Field label="Message"><input maxLength={200} value={s.announcement.text} onChange={(e) => set((v) => { v.announcement.text = e.target.value; }, "announce-text")} /></Field>
              <Field label="Link (optional)"><input value={s.announcement.link} onChange={(e) => set((v) => { v.announcement.link = e.target.value; }, "announce-link")} /></Field>
            </>
          )}
          <p className="a-hint">Changes save automatically and reach the store the next time you publish.</p>
        </div>
      </div>
    </Dialog>
  );
}

export default function Editor(props: EditorProps) {
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<"Insert" | "Pages" | "Themes">("Insert");
  const [dialog, setDialog] = useState<"versions" | "share" | "settings" | "preview" | "discard" | "help" | null>(null);
  const [device, setDevice] = useState<"Phone" | "Tablet" | "Large">("Large");
  const [publishing, setPublishing] = useState(false);
  const { data, status, problem, past, future, toast, pageId, published } = useEditor();
  const save = useAutosave(ready);

  useEffect(() => {
    const home = props.data.pages.find((p) => p.home)!.id;
    useEditor.setState({ data: props.data, published: JSON.stringify(props.published), revision: props.revision, catalog: props.catalog, currency: props.currency, pageId: home, selected: null, past: [], future: [], status: "saved", problem: "", toast: "" });
    // Work that never reached the server (closed while offline) comes back.
    const kept = JSON.parse(localStorage.getItem(LOCAL) || "null") as { data: SiteData; revision: number } | null;
    if (kept && kept.revision === props.revision) useEditor.getState().replace(kept.data);
    else if (kept) localStorage.removeItem(LOCAL);
    setReady(true);
  }, [props]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || (e.target as HTMLElement).closest("input, textarea, .ProseMirror")) return;
      const k = e.key.toLowerCase();
      if (k === "z" && !e.shiftKey) { e.preventDefault(); useEditor.getState().undo(); }
      else if (k === "y" || (k === "z" && e.shiftKey)) { e.preventDefault(); useEditor.getState().redo(); }
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);

  useEffect(() => { if (!toast) return; const t = setTimeout(() => useEditor.getState().say(""), 6000); return () => clearTimeout(t); }, [toast]);

  if (!ready || !data) return <div className="a-loading" role="status">Opening the editor…</div>;
  const page = currentPage(data, pageId);
  const path = page.home ? "" : page.slug;
  const unpublished = JSON.stringify(data) !== published;
  const say = useEditor.getState().say;

  async function publish() {
    setPublishing(true);
    await save();
    // Wait for the autosave that may already be running.
    for (let i = 0; i < 40 && useEditor.getState().status !== "saved"; i++) await new Promise((r) => setTimeout(r, 250));
    try {
      if (useEditor.getState().status !== "saved") throw new Error("Your changes are not saved yet, so nothing was published.");
      await call("/api/admin/publish", "POST", { revision: useEditor.getState().revision });
      useEditor.setState({ published: JSON.stringify(useEditor.getState().data) });
      say("Published. Shoppers can see it now.");
    } catch (e) {
      say((e as Error).message);
    }
    setPublishing(false);
  }

  const reload = () => { localStorage.removeItem(LOCAL); useEditor.setState({ status: "saved" }); location.reload(); };

  return (
    <div className="a-editor">
      <header className="a-top">
        <Link href="/admin" className="a-icon" aria-label="Back to dashboard" title="Back to dashboard"><Icon name="back" /></Link>
        <input className="a-sitename" aria-label="Site name" value={data.siteName} onChange={(e) => useEditor.getState().change((d) => { d.siteName = e.target.value || d.siteName; }, "site-name")} />
        <button type="button" className="a-status" data-state={status} onClick={() => setDialog("versions")} aria-live="polite">{STATUS[status]}</button>
        <span style={{ flex: 1 }} />
        <IconButton icon="undo" label="Undo" disabled={!past.length} onClick={() => useEditor.getState().undo()} />
        <IconButton icon="redo" label="Redo" disabled={!future.length} onClick={() => useEditor.getState().redo()} />
        <IconButton icon="preview" label="Preview" onClick={async () => { await save(); setDialog("preview"); }} />
        <IconButton icon="link" label="Copy link to this page" onClick={() => navigator.clipboard.writeText(`${props.siteUrl}/${path}`).then(() => say("Link copied"))} />
        <IconButton icon="share" label="Share with another editor" onClick={() => setDialog("share")} />
        <IconButton icon="settings" label="Settings" onClick={() => setDialog("settings")} />
        <Menu label="More" trigger={<Icon name="more" />} items={[
          { label: "Version history", onClick: () => setDialog("versions") },
          { label: "Save a copy of this version", onClick: () => call("/api/admin/versions", "POST", { label: `Copy of ${data.siteName}`, data }).then(() => say("Copy saved in version history")) },
          { label: "Help", onClick: () => setDialog("help") },
        ]} />
        <button type="button" className="a-btn primary" disabled={publishing || !unpublished} onClick={publish}>{publishing ? "Publishing…" : unpublished ? "Publish" : "Published"}</button>
        <Menu label="Publish options" trigger="▾" className="a-btn primary a-caret" items={[
          { label: "View the live page", onClick: () => window.open(`/${path}`, "_blank", "noopener") },
          { label: "Preview before publishing", onClick: async () => { await save(); setDialog("preview"); } },
          unpublished && { label: "Discard unpublished changes", danger: true, onClick: () => setDialog("discard") },
        ]} />
      </header>

      {(status === "conflict" || status === "error") && (
        <div className="a-banner" role="alert">
          <span>{problem}</span>
          {status === "conflict" ? (
            <>
              <button type="button" className="a-btn" onClick={reload}>Load their version</button>
              <button type="button" className="a-btn danger" onClick={() => save(true)}>Keep mine and overwrite</button>
            </>
          ) : <button type="button" className="a-btn" onClick={() => useEditor.setState({ status: "unsaved" })}>Try again</button>}
        </div>
      )}

      <div className="a-body">
        <main className="a-stage"><Canvas /></main>
        <aside className="a-side">
          <Inspector />
          <div className="a-tabs" role="tablist">
            {(["Insert", "Pages", "Themes"] as const).map((t) => <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => { setTab(t); useEditor.getState().select(null); }}>{t}</button>)}
          </div>
          <div className="a-panel" role="tabpanel">{tab === "Insert" ? <InsertPanel /> : tab === "Pages" ? <PagesPanel /> : <ThemesPanel />}</div>
        </aside>
      </div>

      {toast && <div className="a-toast" role="status"><span>{toast}</span>{/deleted$/.test(toast) && <button type="button" onClick={() => { useEditor.getState().undo(); say(""); }}>Undo</button>}</div>}
      {dialog === "versions" && <Versions onClose={() => setDialog(null)} />}
      {dialog === "share" && <Share onClose={() => setDialog(null)} />}
      {dialog === "settings" && <Settings onClose={() => setDialog(null)} />}
      {dialog === "preview" && (
        <div className="a-preview" role="dialog" aria-modal="true" aria-label="Preview">
          <header>
            <strong>Preview</strong>
            {(["Phone", "Tablet", "Large"] as const).map((d) => <button key={d} type="button" className="a-btn" aria-pressed={device === d} onClick={() => setDevice(d)}>{d}</button>)}
            <span style={{ flex: 1 }} />
            <button type="button" className="a-btn" onClick={() => setDialog(null)}>Close preview</button>
          </header>
          <div><iframe title="Preview of your draft" src={`/admin/preview/${path}`} style={{ width: { Phone: 390, Tablet: 820, Large: "100%" }[device] }} /></div>
        </div>
      )}
      {dialog === "discard" && (
        <Dialog title="Discard unpublished changes?" onClose={() => setDialog(null)}>
          <p>The editor goes back to what shoppers see now. You can Undo this.</p>
          <div className="a-row"><button type="button" className="a-btn danger" onClick={() => { useEditor.getState().replace(JSON.parse(published)); setDialog(null); }}>Discard changes</button><button type="button" className="a-btn plain" onClick={() => setDialog(null)}>Keep editing</button></div>
        </Dialog>
      )}
      {dialog === "help" && (
        <Dialog title="Help" onClose={() => setDialog(null)}>
          <p><strong>Change words:</strong> click the text on the page and type.</p>
          <p><strong>Change a picture or a scene:</strong> click it, then use the panel on the right.</p>
          <p><strong>Move a block:</strong> drag it by the handle above it. Drag its side edges to resize.</p>
          <p><strong>Go live:</strong> press Publish. Until then shoppers see the old version.</p>
          <Field label="Made a mistake?"><span>Use Undo, or open Version history.</span></Field>
        </Dialog>
      )}
    </div>
  );
}
