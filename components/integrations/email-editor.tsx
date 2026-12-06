"use client";

import { useEffect, useState } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { LinkSimple, ListBullets, ListNumbers, TextB, TextItalic, TextUnderline } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

/**
 * The email's message, formatted the way it'll arrive: headings, bold,
 * italics, underline, lists and links. Sends HTML up on every change.
 */
export function EmailEditor({ html, onChange }: { html: string; onChange: (html: string) => void }) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [StarterKit.configure({ heading: { levels: [2, 3] }, link: { openOnClick: false, autolink: true, defaultProtocol: "https" } })],
    content: html,
    editorProps: { attributes: { "aria-label": "Message", class: "squircle-prose min-h-[220px] outline-none" } },
    onUpdate: ({ editor: e }) => onChange(e.isEmpty ? "" : e.getHTML()),
  });
  return (
    <div className="flex flex-col rounded-[9px] bg-hover-soft focus-within:bg-hover">
      <Toolbar editor={editor} />
      <EditorContent editor={editor} className="max-h-[45svh] overflow-y-auto px-3 pb-3 pt-1 text-[15px] sm:text-[13px]" />
    </div>
  );
}

function Toolbar({ editor }: { editor: Editor | null }) {
  const [, force] = useState(0);
  useEffect(() => {
    if (!editor) return;
    const re = () => force((n) => n + 1);
    editor.on("selectionUpdate", re).on("transaction", re);
    return () => {
      editor.off("selectionUpdate", re).off("transaction", re);
    };
  }, [editor]);
  if (!editor) return <div className="h-9" />;
  const btn = (on: boolean) =>
    cn("inline-flex h-7 min-w-7 items-center justify-center rounded-md px-1.5 text-[12px] transition-colors", on ? "bg-bg text-ink" : "text-muted hover:bg-bg/60 hover:text-ink");
  const link = () => {
    const prev = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt("Link address", prev ?? "https://");
    if (url === null) return;
    if (url.trim() === "" || url.trim() === "https://") editor.chain().focus().extendMarkRange("link").unsetLink().run();
    else editor.chain().focus().extendMarkRange("link").setLink({ href: url.trim() }).run();
  };
  const tools: { label: string; on: boolean; run: () => void; icon: React.ReactNode }[] = [
    { label: "Heading", on: editor.isActive("heading", { level: 2 }), run: () => editor.chain().focus().toggleHeading({ level: 2 }).run(), icon: <span className="font-semibold">H</span> },
    { label: "Bold", on: editor.isActive("bold"), run: () => editor.chain().focus().toggleBold().run(), icon: <TextB size={14} /> },
    { label: "Italic", on: editor.isActive("italic"), run: () => editor.chain().focus().toggleItalic().run(), icon: <TextItalic size={14} /> },
    { label: "Underline", on: editor.isActive("underline"), run: () => editor.chain().focus().toggleUnderline().run(), icon: <TextUnderline size={14} /> },
    { label: "Bulleted list", on: editor.isActive("bulletList"), run: () => editor.chain().focus().toggleBulletList().run(), icon: <ListBullets size={14} /> },
    { label: "Numbered list", on: editor.isActive("orderedList"), run: () => editor.chain().focus().toggleOrderedList().run(), icon: <ListNumbers size={14} /> },
    { label: "Link", on: editor.isActive("link"), run: link, icon: <LinkSimple size={14} /> },
  ];
  return (
    <div className="flex flex-wrap items-center gap-0.5 px-1.5 pt-1.5">
      {tools.map((t) => (
        <button key={t.label} type="button" aria-label={t.label} aria-pressed={t.on} onClick={t.run} className={btn(t.on)}>
          {t.icon}
        </button>
      ))}
    </div>
  );
}
