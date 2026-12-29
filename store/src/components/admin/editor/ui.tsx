"use client";
import { useEffect, useRef, useState } from "react";
import { call, uploadImage } from "./api";

export const ICONS: Record<string, string> = {
  undo: "M9 14 4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3",
  redo: "m15 14 5-5-5-5M20 9H9a5 5 0 0 0 0 10h3",
  preview: "M3 5h13v10H3zM18 9h3v10h-6v-3M7 19h4",
  link: "M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1",
  share: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM2 21a7 7 0 0 1 14 0M19 8v6M16 11h6",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19 12l2-1-2-4-2 1-2-1V4H9v3L7 8 5 7l-2 4 2 1v0l-2 1 2 4 2-1 2 1v3h6v-3l2-1 2 1 2-4-2-1Z",
  more: "M12 6h.01M12 12h.01M12 18h.01",
  back: "M19 12H5m6-6-6 6 6 6",
  up: "M12 19V5m-6 6 6-6 6 6",
  down: "M12 5v14m6-6-6 6-6-6",
  copy: "M9 9h11v11H9zM5 15H4V4h11v1",
  trash: "M5 7h14M9 7V4h6v3m-8 0 1 13h8l1-13",
  paint: "M4 4h13v6H4zM17 7h3v6h-8v3M10 16h4v5h-4z",
  motion: "M5 12h10m-3-4 4 4-4 4M3 7h4M3 17h4",
  drag: "M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01",
  plus: "M12 5v14M5 12h14",
  close: "M6 6l12 12M18 6 6 18",
};

export function Icon({ name }: { name: string }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[name]} /></svg>;
}

export function IconButton({ icon, label, ...props }: { icon: string; label: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className="a-icon" title={label} aria-label={label} {...props}><Icon name={icon} /></button>;
}

export function Menu({ trigger, label, items, className = "a-icon" }: { trigger: React.ReactNode; label: string; className?: string; items: ({ label: string; onClick: () => void; danger?: boolean } | false)[] }) {
  const [at, setAt] = useState<{ top: number; left: number } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!at) return;
    const close = () => setAt(null);
    const key = (e: KeyboardEvent) => e.key === "Escape" && (close(), button.current?.focus());
    addEventListener("click", close);
    addEventListener("keydown", key);
    return () => { removeEventListener("click", close); removeEventListener("keydown", key); };
  }, [at]);
  return (
    <>
      <button ref={button} type="button" className={className} aria-label={label} title={label} aria-haspopup="menu" aria-expanded={!!at}
        onClick={(e) => { e.stopPropagation(); if (at) return setAt(null); const r = e.currentTarget.getBoundingClientRect(); setAt({ top: Math.min(r.bottom + 4, innerHeight - items.filter(Boolean).length * 40 - 16), left: Math.min(r.left, innerWidth - 240) }); }}>
        {trigger}
      </button>
      {at && (
        <div className="a-menu" role="menu" style={at}>
          {items.map((i) => i && <button key={i.label} type="button" role="menuitem" className={i.danger ? "danger" : ""} onClick={() => { setAt(null); i.onClick(); }}>{i.label}</button>)}
        </div>
      )}
    </>
  );
}

export function Dialog({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} className={`a-dialog${wide ? " wide" : ""}`} onClose={onClose} aria-label={title}>
      <header><h2>{title}</h2><IconButton icon="close" label="Close" onClick={onClose} /></header>
      <div className="a-dialog-body">{children}</div>
    </dialog>
  );
}

export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return <label className="a-field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

/** Pick a picture already on the site, or upload a new one. */
export function MediaPicker({ onPick, onClose }: { onPick: (url: string) => void; onClose: () => void }) {
  const [media, setMedia] = useState<{ urls: string[]; blob: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { call<{ urls: string[]; blob: boolean }>("/api/admin/media").then(setMedia).catch((e) => setError(e.message)); }, []);
  async function add(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true); setError("");
    try { onPick(await uploadImage(files[0], !!media?.blob)); onClose(); }
    catch (e) { setError((e as Error).message); setBusy(false); }
  }
  return (
    <Dialog title="Media library" onClose={onClose} wide>
      <label className="a-drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void add(e.dataTransfer.files); }}>
        {busy ? "Uploading…" : "Upload a picture: click here or drop it in"}
        <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={(e) => add(e.target.files)} />
      </label>
      {error && <p className="a-error" role="alert">{error}</p>}
      {!media && !error && <p>Loading pictures…</p>}
      <div className="a-media">
        {media?.urls.map((url) => <button key={url} type="button" aria-label="Use this picture" onClick={() => { onPick(url); onClose(); }}><img src={url} alt="" loading="lazy" /></button>)}
      </div>
    </Dialog>
  );
}

export function ImageField({ label, value, onChange }: { label: string; value: string; onChange: (url: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="a-field">
      <span>{label}</span>
      {value ? <img className="a-thumb" src={value} alt="" /> : null}
      <div className="a-row">
        <button type="button" className="a-btn" onClick={() => setOpen(true)}>{value ? "Replace" : "Choose picture"}</button>
        {value ? <button type="button" className="a-btn plain" onClick={() => onChange("")}>Remove</button> : null}
      </div>
      {open && <MediaPicker onPick={onChange} onClose={() => setOpen(false)} />}
    </div>
  );
}
