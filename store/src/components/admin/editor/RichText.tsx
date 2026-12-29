"use client";
import { useEffect } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";

/** Click into the text on the page and type. */
export function RichText({ html, onChange, active }: { html: string; onChange: (html: string) => void; active: boolean }) {
  const editor = useEditor({
    extensions: [StarterKit.configure({ heading: { levels: [1, 2, 3] }, code: false, codeBlock: false, link: { openOnClick: false } })],
    content: html,
    immediatelyRender: false,
    editorProps: { attributes: { class: "prose", "aria-label": "Text box" } },
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
  });
  // Undo, redo and restored versions change the text from outside.
  useEffect(() => { if (editor && editor.getHTML() !== html) editor.commands.setContent(html, { emitUpdate: false }); }, [editor, html]);
  if (!editor) return <div className="prose" dangerouslySetInnerHTML={{ __html: html }} />;
  return (
    <>
      {active && <TextTools editor={editor} />}
      <EditorContent editor={editor} />
    </>
  );
}

function TextTools({ editor }: { editor: Editor }) {
  const tool = (label: string, name: string, run: () => void, on: boolean) => (
    <button type="button" key={name} title={name} aria-label={name} aria-pressed={on} onMouseDown={(e) => e.preventDefault()} onClick={run}>{label}</button>
  );
  const chain = () => editor.chain().focus();
  return (
    <div className="a-texttools no-drag" role="toolbar" aria-label="Text style">
      {tool("Normal", "Normal text", () => chain().setParagraph().run(), editor.isActive("paragraph"))}
      {tool("Title", "Title", () => chain().toggleHeading({ level: 1 }).run(), editor.isActive("heading", { level: 1 }))}
      {tool("Heading", "Heading", () => chain().toggleHeading({ level: 2 }).run(), editor.isActive("heading", { level: 2 }))}
      {tool("Small", "Subheading", () => chain().toggleHeading({ level: 3 }).run(), editor.isActive("heading", { level: 3 }))}
      {tool("B", "Bold", () => chain().toggleBold().run(), editor.isActive("bold"))}
      {tool("I", "Italic", () => chain().toggleItalic().run(), editor.isActive("italic"))}
      {tool("• List", "Bulleted list", () => chain().toggleBulletList().run(), editor.isActive("bulletList"))}
      {tool("1. List", "Numbered list", () => chain().toggleOrderedList().run(), editor.isActive("orderedList"))}
      {tool("Link", "Link", () => {
        const href = prompt("Web address for the link", editor.getAttributes("link").href ?? "https://");
        if (href === null) return;
        if (href.trim() && href !== "https://") chain().extendMarkRange("link").setLink({ href: href.trim() }).run();
        else chain().extendMarkRange("link").unsetLink().run();
      }, editor.isActive("link"))}
    </div>
  );
}
