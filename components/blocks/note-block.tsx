"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Placeholder } from "@tiptap/extensions";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { NoteToolbar } from "./note-toolbar";
import { useProject } from "@/lib/project-store";
import type { Block } from "@/lib/types";

/** Plain writing. Tiptap is headless, so it inherits the canvas look. What you write is saved with the page. */
export function NoteBlock({ block }: { block: Block }) {
  const setProps = useProject((s) => s.setBlockProps);
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        // Links open with Cmd/Ctrl-click or from the toolbar, so clicking one still edits the text.
        link: { openOnClick: false, autolink: true, defaultProtocol: "https" },
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Placeholder.configure({
        placeholder: ({ node }) =>
          node.type.name === "heading"
            ? "Heading"
            : "Write something, or press / for blocks…",
      }),
    ],
    content:
      typeof block.props?.html === "string" ? block.props.html : "<p></p>",
    editorProps: { attributes: { class: "squircle-prose outline-none" } },
    onUpdate: ({ editor: e }) => setProps(block.id, { html: e.getHTML() }),
  });
  return (
    <>
      {editor && <NoteToolbar editor={editor} />}
      <EditorContent editor={editor} className="max-w-full" />
    </>
  );
}
