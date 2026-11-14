"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Placeholder } from "@tiptap/extensions";
import { useProject } from "@/lib/project-store";
import type { Block } from "@/lib/types";

/** Plain writing. Tiptap is headless, so it inherits the canvas look. What you write is saved with the page. */
export function NoteBlock({ block }: { block: Block }) {
  const setProps = useProject((s) => s.setBlockProps);
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] } }),
      Placeholder.configure({
        placeholder: ({ node }) => (node.type.name === "heading" ? "Heading" : "Write something, or press / for blocks…"),
      }),
    ],
    content: typeof block.props?.html === "string" ? block.props.html : "<p></p>",
    editorProps: { attributes: { class: "squircle-prose outline-none" } },
    onUpdate: ({ editor: e }) => setProps(block.id, { html: e.getHTML() }),
  });
  return <EditorContent editor={editor} className="max-w-[680px]" />;
}
