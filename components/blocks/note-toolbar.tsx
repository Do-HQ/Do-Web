"use client";

import { useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { useEditorState, type Editor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import {
  CaretDown,
  Check,
  CodeBlock,
  CodeInline,
  LinkSimple,
  ListBullets,
  ListChecks,
  ListNumbers,
  Quotes,
  TextB,
  TextHOne,
  TextHThree,
  TextHTwo,
  TextItalic,
  TextStrikethrough,
  TextT,
  TextUnderline,
  Trash,
} from "@/components/ui/icons";
import { Tip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

type Icon = ComponentType<{ size?: number; className?: string }>;
type Chain = ReturnType<Editor["chain"]>;

/**
 * What a line of the note is. The first match wins, so lists are checked before the text inside them.
 * Turning a line into something replaces what it was (clearNodes first), so a quote doesn't end up inside a list.
 */
const KINDS: { key: string; label: string; hint: string; icon: Icon; is: (e: Editor) => boolean; to: (c: Chain) => Chain }[] = [
  { key: "todo", label: "To-do list", hint: "[]", icon: ListChecks, is: (e) => e.isActive("taskList"), to: (c) => c.clearNodes().toggleTaskList() },
  { key: "bullet", label: "Bulleted list", hint: "-", icon: ListBullets, is: (e) => e.isActive("bulletList"), to: (c) => c.clearNodes().toggleBulletList() },
  { key: "numbered", label: "Numbered list", hint: "1.", icon: ListNumbers, is: (e) => e.isActive("orderedList"), to: (c) => c.clearNodes().toggleOrderedList() },
  { key: "quote", label: "Quote", hint: ">", icon: Quotes, is: (e) => e.isActive("blockquote"), to: (c) => c.clearNodes().toggleBlockquote() },
  { key: "code", label: "Code block", hint: "```", icon: CodeBlock, is: (e) => e.isActive("codeBlock"), to: (c) => c.clearNodes().toggleCodeBlock() },
  { key: "h1", label: "Heading 1", hint: "#", icon: TextHOne, is: (e) => e.isActive("heading", { level: 1 }), to: (c) => c.clearNodes().setHeading({ level: 1 }) },
  { key: "h2", label: "Heading 2", hint: "##", icon: TextHTwo, is: (e) => e.isActive("heading", { level: 2 }), to: (c) => c.clearNodes().setHeading({ level: 2 }) },
  { key: "h3", label: "Heading 3", hint: "###", icon: TextHThree, is: (e) => e.isActive("heading", { level: 3 }), to: (c) => c.clearNodes().setHeading({ level: 3 }) },
  { key: "text", label: "Text", hint: "", icon: TextT, is: () => true, to: (c) => c.clearNodes() },
];
// Menu order: text first, then headings, lists, the rest.
const MENU = ["text", "h1", "h2", "h3", "bullet", "numbered", "todo", "quote", "code"].map((k) => KINDS.find((x) => x.key === k)!);

const MOD = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl+";

/**
 * The toolbar that floats over selected text in a note: turn the line into a
 * heading, list, to-do, quote or code, and mark text bold, italic, underlined,
 * struck through, as code or as a link. Every button keeps the selection.
 */
export function NoteToolbar({ editor, without }: { editor: Editor; /** Kinds this editor can't make, by key (like "todo"). */ without?: string[] }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      kind: KINDS.find((k) => k.is(e))!.key,
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      code: e.isActive("code"),
      link: e.isActive("link"),
      inCode: e.isActive("codeBlock"),
    }),
  });
  const [menu, setMenu] = useState(false);
  const [linking, setLinking] = useState(false);
  const run = (fn: (c: Chain) => Chain) => fn(editor.chain().focus()).run();
  const kind = KINDS.find((k) => k.key === s.kind)!;
  const kinds = without ? MENU.filter((k) => !without.includes(k.key)) : MENU;

  // A new selection starts fresh (typing a link moves focus out of the editor, so blur can't be the signal).
  useEffect(() => {
    const reset = () => {
      setMenu(false);
      setLinking(false);
    };
    editor.on("selectionUpdate", reset);
    return () => {
      editor.off("selectionUpdate", reset);
    };
  }, [editor]);

  return (
    <BubbleMenu
      editor={editor}
      options={{ placement: "top", offset: 8, flip: true, shift: { padding: 8 } }}
      className="float-surface z-40 rounded-xl bg-float p-1"
    >
      {linking ? (
        <LinkInput editor={editor} onDone={() => setLinking(false)} />
      ) : (
        <div className="flex items-center gap-0.5" onMouseDown={(e) => e.preventDefault()}>
          <div className="relative">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={menu}
              onClick={() => setMenu((v) => !v)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg pl-2 pr-1.5 text-[13px] font-medium text-ink-2 transition-colors hover:bg-hover"
            >
              <kind.icon size={15} className="text-muted" />
              <span className="max-sm:hidden">{kind.label}</span>
              <CaretDown size={11} className={cn("text-faint transition-transform duration-150", menu && "rotate-180")} />
            </button>
            {menu && (
              <div role="menu" className="float-surface absolute left-0 top-full z-10 mt-2 w-[208px] rounded-xl bg-float p-1.5">
                <p className="px-2 pb-1 pt-1 text-[12px] text-faint">Turn into</p>
                {kinds.map((k) => (
                  <button
                    key={k.key}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      run(k.to);
                      setMenu(false);
                    }}
                    className="flex h-8 w-full items-center gap-2.5 rounded-lg px-2 text-left text-[13px] text-ink transition-colors hover:bg-float-item"
                  >
                    <k.icon size={15} className="text-muted" />
                    <span className="flex-1">{k.label}</span>
                    {k.key === s.kind ? <Check size={13} className="text-accent-ink" /> : <span className="text-[11px] text-ghost">{k.hint}</span>}
                  </button>
                ))}
              </div>
            )}
          </div>

          {!s.inCode && (
            <>
              <span aria-hidden className="mx-0.5 h-4 w-px bg-rule" />
              <Mark label="Bold" keys={`${MOD}B`} on={s.bold} onClick={() => run((c) => c.toggleBold())}>
                <TextB size={15} />
              </Mark>
              <Mark label="Italic" keys={`${MOD}I`} on={s.italic} onClick={() => run((c) => c.toggleItalic())}>
                <TextItalic size={15} />
              </Mark>
              <Mark label="Underline" keys={`${MOD}U`} on={s.underline} onClick={() => run((c) => c.toggleUnderline())}>
                <TextUnderline size={15} />
              </Mark>
              <Mark label="Strikethrough" keys={`${MOD}⇧S`} on={s.strike} onClick={() => run((c) => c.toggleStrike())}>
                <TextStrikethrough size={15} />
              </Mark>
              <Mark label="Code" keys={`${MOD}E`} on={s.code} onClick={() => run((c) => c.toggleCode())}>
                <CodeInline size={15} />
              </Mark>
              <span aria-hidden className="mx-0.5 h-4 w-px bg-rule" />
              <Mark label={s.link ? "Edit link" : "Link"} keys={`${MOD}K`} on={s.link} onClick={() => setLinking(true)}>
                <LinkSimple size={15} />
              </Mark>
            </>
          )}
        </div>
      )}
    </BubbleMenu>
  );
}

function Mark({ label, keys, on, onClick, children }: { label: string; keys: string; on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <Tip label={`${label}  ${keys}`}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={on}
        onClick={onClick}
        className={cn(
          "inline-flex size-8 items-center justify-center rounded-lg transition-colors",
          on ? "bg-accent-soft text-accent-ink" : "text-muted hover:bg-hover hover:text-ink",
        )}
      >
        {children}
      </button>
    </Tip>
  );
}

/** Paste or type an address; Enter saves it, an empty one removes the link, Escape goes back. */
function LinkInput({ editor, onDone }: { editor: Editor; onDone: () => void }) {
  const current = (editor.getAttributes("link").href as string | undefined) ?? "";
  const [href, setHref] = useState(current);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), []);

  const save = () => {
    const v = href.trim();
    const chain = editor.chain().focus().extendMarkRange("link");
    if (!v) chain.unsetLink().run();
    // No scheme typed: treat it as a web address.
    else chain.setLink({ href: /^[a-z][a-z0-9+.-]*:/i.test(v) || v.startsWith("/") ? v : `https://${v}` }).run();
    onDone();
  };

  return (
    <form
      className="flex items-center gap-1"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <LinkSimple size={14} className="ml-2 text-faint" />
      <input
        ref={input}
        value={href}
        onChange={(e) => setHref(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            editor.commands.focus();
            onDone();
          }
        }}
        placeholder="Paste a link"
        aria-label="Link address"
        className="h-8 w-[220px] bg-transparent px-1.5 text-[16px] text-ink outline-none placeholder:text-ghost sm:text-[13px]"
      />
      {current && (
        <Tip label="Remove link">
          <button
            type="button"
            aria-label="Remove link"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              editor.chain().focus().extendMarkRange("link").unsetLink().run();
              onDone();
            }}
            className="inline-flex size-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-hover hover:text-ink"
          >
            <Trash size={14} />
          </button>
        </Tip>
      )}
      <button type="submit" className="h-8 rounded-lg px-2.5 text-[13px] font-medium text-accent-ink transition-colors hover:bg-accent-soft">
        Save
      </button>
    </form>
  );
}
