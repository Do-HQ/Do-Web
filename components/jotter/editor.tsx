"use client";

import { useCallback, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from "react";
import { joinSpoken } from "./dictation";
import { createPortal } from "react-dom";
import type { ApiTaskChip } from "@/lib/api/types";
import { CHIP_CLASS, ChipFace, TaskPicker, chipStyle } from "./tasks";
import { TASK_REF } from "./model";
import { mentionRanges } from "@/lib/mentions";
import { MENTION_CLASS, PeoplePicker, type Mentionable } from "./people-picker";

/*
  The text editor for a jotter block. Task references and mentions stay
  chips while you type (the same as on the page): each is a small uneditable
  island in the text, worth "#SQ-12" or "@Ada Obi" in the saved text. Type
  "#" for a task or "@" for a person or agent. Everything else is plain
  text, with line breaks kept as they are.

  The editor owns its DOM while it's open (React doesn't re-render its
  contents), and reports the text on every change.
*/

const ZWSP = "​"; // keeps an empty last line visible; never saved

function chipNode(key: string): HTMLElement {
  const el = document.createElement("span");
  el.contentEditable = "false";
  el.dataset.ref = key;
  el.dataset.k = Math.random().toString(36).slice(2);
  el.className = `${CHIP_CLASS} select-none`;
  return el;
}

function mentionNode(name: string): HTMLElement {
  const el = document.createElement("span");
  el.contentEditable = "false";
  el.dataset.mention = name;
  el.className = `${MENTION_CLASS} select-none`;
  el.textContent = `@${name}`;
  return el;
}

/** The DOM for a text: plain runs as text, task references and mentions as chips. */
function build(text: string): Node[] {
  const islands = [
    ...[...text.matchAll(TASK_REF)].map((m) => ({ at: m.index!, end: m.index! + m[0].length, node: () => chipNode(`SQ-${m[1]}`) })),
    ...mentionRanges(text).map((m) => ({ at: m.at, end: m.end, node: () => mentionNode(m.name) })),
  ].sort((a, b) => a.at - b.at);
  const out: Node[] = [];
  let at = 0;
  for (const i of islands) {
    if (i.at < at) continue;
    if (i.at > at) out.push(document.createTextNode(text.slice(at, i.at)));
    out.push(i.node());
    at = i.end;
  }
  if (at < text.length) out.push(document.createTextNode(text.slice(at)));
  return out;
}

/** The saved text for what's in the editor. Browsers sometimes add <br> or <div>; they read as line breaks. */
function serialize(root: Node): string {
  let s = "";
  const walk = (n: Node, first: boolean) => {
    if (n.nodeType === Node.TEXT_NODE) {
      s += (n as Text).data.replaceAll(ZWSP, "");
      return;
    }
    if (!(n instanceof HTMLElement)) return;
    if (n.dataset.ref) {
      s += `#${n.dataset.ref}`;
      return;
    }
    if (n.dataset.mention) {
      s += `@${n.dataset.mention}`;
      return;
    }
    if (n.tagName === "BR") {
      s += "\n";
      return;
    }
    if ((n.tagName === "DIV" || n.tagName === "P") && !first) s += "\n";
    n.childNodes.forEach((c, i) => walk(c, i === 0));
  };
  root.childNodes.forEach((c, i) => walk(c, i === 0));
  return s;
}

/** How much saved text comes before (node, offset). */
function offsetOf(root: Node, node: Node, offset: number): number {
  const r = document.createRange();
  r.setStart(root, 0);
  r.setEnd(node, offset);
  return serialize(r.cloneContents()).length;
}

/** Puts the caret at a saved-text offset. */
function placeCaret(root: HTMLElement, offset: number) {
  const sel = window.getSelection();
  if (!sel) return;
  const r = document.createRange();
  let left = offset;
  for (const n of Array.from(root.childNodes)) {
    if (n.nodeType === Node.TEXT_NODE) {
      const data = (n as Text).data;
      const len = data.replaceAll(ZWSP, "").length;
      if (left <= len) {
        r.setStart(n, Math.min(left, data.length));
        r.collapse(true);
        sel.removeAllRanges();
        sel.addRange(r);
        return;
      }
      left -= len;
    } else if (n instanceof HTMLElement) {
      const len = n.dataset.ref ? n.dataset.ref.length + 1 : n.dataset.mention ? n.dataset.mention.length + 1 : serialize(n).length;
      if (left < len || left === 0) {
        r.setStartBefore(n);
        if (left > 0) r.setStartAfter(n);
        r.collapse(true);
        sel.removeAllRanges();
        sel.addRange(r);
        return;
      }
      left -= len;
    }
  }
  r.selectNodeContents(root);
  r.collapse(false);
  sel.removeAllRanges();
  sel.addRange(r);
}

/** What the canvas can do to an open editor: dictation types into it. */
export type EditorHandle = { insertSpoken: (phrase: string) => void; focusEnd: () => void };

export function RichEditor({
  value,
  caret,
  chips,
  onChange,
  onDone,
  handle,
}: {
  value: string;
  caret: number | null;
  chips: Map<string, ApiTaskChip>;
  onChange: (v: string) => void;
  onDone: () => void;
  handle?: Ref<EditorHandle>;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // The chip islands in the editor; React fills each with the chip's face.
  const [faces, setFaces] = useState<HTMLElement[]>([]);
  // An open picker: "#" for a task, "@" for a person or agent.
  const [hash, setHash] = useState<{ kind: "task" | "person"; q: string; from: number; at: number; left: number; top: number } | null>(null);
  const [empty, setEmpty] = useState(!value);

  const syncFaces = useCallback(() => {
    const list = Array.from(ref.current!.querySelectorAll<HTMLElement>("[data-ref]"));
    setFaces((prev) => (prev.length === list.length && prev.every((x, i) => x === list[i]) ? prev : list));
  }, []);

  /** An empty last line needs something in it to show (and hold the caret). */
  const keepLastLine = useCallback(() => {
    const el = ref.current!;
    const last = el.lastChild;
    const text = serialize(el);
    if (text.endsWith("\n") && !(last?.nodeType === Node.TEXT_NODE && (last as Text).data.endsWith(ZWSP))) el.appendChild(document.createTextNode(ZWSP));
  }, []);

  const rebuild = useCallback(
    (text: string, at: number) => {
      const el = ref.current!;
      el.replaceChildren(...build(text));
      keepLastLine();
      syncFaces();
      placeCaret(el, at);
    },
    [keepLastLine, syncFaces],
  );

  // Once, when it opens: the text, then the caret where it was clicked.
  useLayoutEffect(() => {
    const el = ref.current!;
    el.replaceChildren(...build(value));
    keepLastLine();
    syncFaces();
    const id = requestAnimationFrame(() => {
      el.focus({ preventScroll: true });
      placeCaret(el, caret ?? value.length);
    });
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Chips take their project's colour once it's known.
  useLayoutEffect(() => {
    for (const f of faces) Object.assign(f.style, chipStyle(chips.get(f.dataset.ref!.toUpperCase())));
  }, [faces, chips]);

  const caretOffset = () => {
    const sel = window.getSelection();
    if (!sel?.rangeCount || !ref.current!.contains(sel.anchorNode)) return null;
    return offsetOf(ref.current!, sel.anchorNode!, sel.anchorOffset);
  };

  /** Just after "#something" or "@someone"? Show the matching picker under the caret. */
  const look = () => {
    const at = caretOffset();
    if (at === null) return setHash(null);
    const before = serialize(ref.current!).slice(0, at);
    const task = /(?:^|\s)#([A-Za-z0-9-]{0,30})$/.exec(before);
    const person = task ? null : /(?:^|[\s(])@([\p{L}\p{N}._'-]{0,30})$/u.exec(before);
    const m = task ?? person;
    if (!m) return setHash(null);
    const sel = window.getSelection()!;
    const rect = sel.getRangeAt(0).getBoundingClientRect();
    const box = ref.current!.getBoundingClientRect();
    const where = { from: at - m[1]!.length - 1, at, left: rect.left || box.left, top: (rect.bottom || box.bottom) + 8 };
    setHash(task ? { kind: "task", q: m[1]!.replace(/^sq-?/i, ""), ...where } : { kind: "person", q: m[1]!, ...where });
  };

  const changed = () => {
    const text = serialize(ref.current!);
    keepLastLine();
    syncFaces();
    setEmpty(!text);
    onChange(text);
    look();
  };

  const pick = (c: ApiTaskChip) => place(`#${c.key} `);
  const mention = (m: Mentionable) => place(`@${m.name} `);

  /** Swaps the typed "#…" or "@…" for the picked reference. */
  const place = (ins: string) => {
    if (!hash) return;
    const text = serialize(ref.current!);
    const next = text.slice(0, hash.from) + ins + text.slice(hash.at);
    setHash(null);
    rebuild(next, hash.from + ins.length);
    setEmpty(false);
    onChange(next);
  };

  const insertText = (s: string) => {
    const sel = window.getSelection();
    if (!sel?.rangeCount) return;
    const r = sel.getRangeAt(0);
    r.deleteContents();
    const n = document.createTextNode(s);
    r.insertNode(n);
    r.setStartAfter(n);
    r.collapse(true);
    sel.removeAllRanges();
    sel.addRange(r);
    changed();
  };

  // Spoken words go in at the cursor, spaced and capitalised like typing.
  useImperativeHandle(handle, () => ({
    focusEnd: () => {
      const el = ref.current;
      if (!el) return;
      el.focus({ preventScroll: true });
      placeCaret(el, serialize(el).length);
    },
    insertSpoken: (phrase: string) => {
      const el = ref.current;
      if (!el || !phrase) return;
      if (document.activeElement !== el) {
        el.focus({ preventScroll: true });
        placeCaret(el, serialize(el).length);
      }
      const at = caretOffset() ?? serialize(el).length;
      insertText(joinSpoken(serialize(el).slice(0, at), phrase));
    },
  }));

  return (
    <div className="relative">
      {empty && <span className="pointer-events-none absolute left-0 top-0 text-ghost">Write something… # links a task, @ mentions someone</span>}
      <div
        ref={ref}
        role="textbox"
        aria-multiline="true"
        aria-label="Text"
        contentEditable
        suppressContentEditableWarning
        spellCheck
        onInput={changed}
        onKeyUp={look}
        onMouseUp={look}
        onBlur={() => {
          setHash(null);
          onDone();
        }}
        onPaste={(e) => {
          e.preventDefault();
          const text = e.clipboardData.getData("text/plain");
          if (!text) return;
          // Pasted references become chips: rebuild around the caret.
          const at = caretOffset() ?? 0;
          const sel = window.getSelection();
          const cur = serialize(ref.current!);
          let end = at;
          if (sel?.rangeCount && !sel.isCollapsed) end = offsetOf(ref.current!, sel.focusNode!, sel.focusOffset);
          const [a, b] = [Math.min(at, end), Math.max(at, end)];
          const next = cur.slice(0, a) + text + cur.slice(b);
          rebuild(next, a + text.length);
          setEmpty(!next);
          onChange(next);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape" || (e.key === "Enter" && (e.metaKey || e.ctrlKey))) {
            e.preventDefault();
            ref.current?.blur();
            return;
          }
          if (e.key === "Enter") {
            e.preventDefault();
            insertText("\n");
          }
        }}
        className="block min-h-[1em] w-full cursor-text select-text whitespace-pre-wrap outline-none [overflow-wrap:anywhere]"
      />
      {faces.map((f) => createPortal(<ChipFace chip={chips.get(f.dataset.ref!.toUpperCase())} raw={`#${f.dataset.ref}`} />, f, f.dataset.k))}
      {hash &&
        createPortal(
          // Above everything the editor can sit in, the quick note included.
          <div className="fixed z-[90]" style={{ left: Math.min(hash.left, window.innerWidth - 312), top: Math.min(hash.top, window.innerHeight - 320) }}>
            {hash.kind === "task" ? (
              <TaskPicker query={hash.q} onPick={pick} onClose={() => setHash(null)} />
            ) : (
              <PeoplePicker query={hash.q} onPick={mention} onClose={() => setHash(null)} />
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}
