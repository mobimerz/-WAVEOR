"use client";
import dynamic from "next/dynamic";
import type { EditorProps } from "./Editor";

const Editor = dynamic(() => import("./Editor"), { ssr: false, loading: () => <div className="a-loading" role="status">Opening the editor…</div> });
export function LoadEditor(props: EditorProps) {
  return <Editor {...props} />;
}
