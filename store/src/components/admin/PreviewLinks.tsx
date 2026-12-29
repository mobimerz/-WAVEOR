"use client";
import { useEffect } from "react";

/** Keeps links inside the preview on the draft, not the live store. */
export function PreviewLinks({ slugs }: { slugs: string[] }) {
  useEffect(() => {
    const click = (e: MouseEvent) => {
      const link = (e.target as HTMLElement).closest("a[href^='/']");
      if (!link) return;
      const slug = link.getAttribute("href")!.slice(1).split(/[?#]/)[0];
      if (!slugs.includes(slug)) return;
      e.preventDefault();
      e.stopPropagation();
      location.assign(`/admin/preview/${slug}`);
    };
    addEventListener("click", click, true);
    return () => removeEventListener("click", click, true);
  }, [slugs]);
  return null;
}
