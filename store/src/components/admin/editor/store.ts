"use client";
import { create } from "zustand";
import type { Block, Page, PublicProduct, Section, SiteData } from "@/lib/types";

export type SaveStatus = "saved" | "saving" | "unsaved" | "offline" | "conflict" | "error";
export const FOOTER = "footer";

interface EditorState {
  data: SiteData;
  published: string;
  revision: number;
  catalog: PublicProduct[];
  currency: string;
  pageId: string;
  selected: { section: string; block?: string } | null;
  past: SiteData[];
  future: SiteData[];
  status: SaveStatus;
  problem: string;
  toast: string;
  lastKey: string;
  lastAt: number;
  /** Every edit goes through here, so every edit can be undone. Edits sharing a key within a second merge. */
  change: (edit: (draft: SiteData) => void, key?: string) => void;
  replace: (data: SiteData) => void;
  undo: () => void;
  redo: () => void;
  select: (selected: EditorState["selected"]) => void;
  openPage: (pageId: string) => void;
  say: (toast: string) => void;
}

export const useEditor = create<EditorState>()((set, get) => ({
  data: null as unknown as SiteData, published: "", revision: 0, catalog: [], currency: "USD",
  pageId: "", selected: null, past: [], future: [], status: "saved", problem: "", toast: "", lastKey: "", lastAt: 0,
  change: (edit, key = "") => {
    const { data, past, lastKey, lastAt } = get();
    const next = structuredClone(data);
    edit(next);
    if (JSON.stringify(next) === JSON.stringify(data)) return;
    const merge = key && key === lastKey && Date.now() - lastAt < 1000;
    set({ data: next, past: merge ? past : [...past.slice(-99), data], future: [], status: "unsaved", lastKey: key, lastAt: Date.now() });
  },
  replace: (data) => set({ past: [...get().past.slice(-99), get().data], future: [], data, status: "unsaved", selected: null, lastKey: "" }),
  undo: () => {
    const { past, data, future } = get();
    if (!past.length) return;
    set({ data: past[past.length - 1], past: past.slice(0, -1), future: [data, ...future], status: "unsaved", lastKey: "" });
  },
  redo: () => {
    const { past, data, future } = get();
    if (!future.length) return;
    set({ data: future[0], future: future.slice(1), past: [...past, data], status: "unsaved", lastKey: "" });
  },
  select: (selected) => set({ selected }),
  openPage: (pageId) => set({ pageId, selected: null }),
  say: (toast) => set({ toast }),
}));

export const currentPage = (data: SiteData, pageId: string): Page => data.pages.find((p) => p.id === pageId) ?? data.pages.find((p) => p.home)!;

/** The list of sections that holds this one: a page's own, or the shared footer. */
export function findSection(data: SiteData, id: string): { list: Section[]; index: number; section: Section } | null {
  for (const list of [...data.pages.map((p) => p.sections), data.footer]) {
    const index = list.findIndex((s) => s.id === id);
    if (index >= 0) return { list, index, section: list[index] };
  }
  return null;
}
export const findBlock = (data: SiteData, sectionId: string, blockId: string): Block | undefined =>
  findSection(data, sectionId)?.section.blocks.find((b) => b.id === blockId);

export function patchBlock(sectionId: string, blockId: string, props: Record<string, unknown>, key = `${blockId}:${Object.keys(props)}`) {
  useEditor.getState().change((d) => { const b = findBlock(d, sectionId, blockId); if (b) Object.assign(b.props, props); }, key);
}
