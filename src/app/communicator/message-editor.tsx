"use client";

import { EmojiPicker } from "frimousse";
import { Bold, Code, Italic, List, ListOrdered, Smile, Strikethrough, TextQuote } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

type Mark = "*" | "_" | "~" | "```";
type Prefix = "bullet" | "number" | "quote";

const MARK_TOOLS: { label: string; keys: string; Icon: typeof Bold; mark: Mark }[] = [
  { label: "Bold", keys: "Ctrl+B", Icon: Bold, mark: "*" },
  { label: "Italic", keys: "Ctrl+I", Icon: Italic, mark: "_" },
  { label: "Strikethrough", keys: "Ctrl+Shift+X", Icon: Strikethrough, mark: "~" },
  { label: "Monospace", keys: "Ctrl+Shift+M", Icon: Code, mark: "```" },
];
const LINE_TOOLS: { label: string; Icon: typeof Bold; kind: Prefix }[] = [
  { label: "Bulleted list", Icon: List, kind: "bullet" },
  { label: "Numbered list", Icon: ListOrdered, kind: "number" },
  { label: "Quote", Icon: TextQuote, kind: "quote" },
];

/**
 * Message box with a formatting bar. Formatting is written as WhatsApp's own
 * markers (*bold*, _italic_, ~strike~, ```mono```), so what officers share
 * formats itself in WhatsApp and the signed wording stays plain text.
 */
export function MessageEditor({
  id,
  value,
  onChange,
  maxLength,
  placeholder,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  maxLength: number;
  placeholder?: string;
}) {
  const ta = useRef<HTMLTextAreaElement>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const emojiWrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!emojiOpen) return;
    const onPointer = (e: PointerEvent) => {
      if (!emojiWrap.current?.contains(e.target as Node)) setEmojiOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setEmojiOpen(false);
        ta.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [emojiOpen]);

  // Replace [start, end) and keep the browser's undo history (Ctrl+Z still works).
  function replace(start: number, end: number, text: string, selStart: number, selEnd: number) {
    const el = ta.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(start, end);
    const before = el.value;
    const done = typeof document.execCommand === "function" && document.execCommand("insertText", false, text);
    if (!done || el.value === before) {
      el.setRangeText(text, start, end, "end");
      onChange(el.value);
    }
    el.setSelectionRange(selStart, selEnd);
  }

  function wrap(mark: Mark) {
    const el = ta.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e, value: v } = el;
    const m = mark.length;
    // Toggle off when the selection is already wrapped.
    if (v.slice(s - m, s) === mark && v.slice(e, e + m) === mark) {
      replace(s - m, e + m, v.slice(s, e), s - m, e - m);
      return;
    }
    const sel = v.slice(s, e);
    if (!sel.trim()) {
      replace(s, e, `${mark}${mark}`, s + m, s + m);
      return;
    }
    // Also toggle off when the markers are inside the selection.
    if (sel.length > m * 2 && sel.startsWith(mark) && sel.endsWith(mark)) {
      const inner = sel.slice(m, -m);
      replace(s, e, inner, s, s + inner.length);
      return;
    }
    if (!sel.includes("\n")) {
      const lead = sel.match(/^\s*/)![0].length;
      const word = sel.trim();
      const text = `${sel.slice(0, lead)}${mark}${word}${mark}${sel.slice(lead + word.length)}`;
      replace(s, e, text, s + lead + m, s + lead + m + word.length);
      return;
    }
    // Markers must hug the words, and WhatsApp only formats within one line,
    // so each line of the selection is wrapped on its own.
    const out = sel
      .split("\n")
      .map((line) => {
        if (!line.trim()) return line;
        const lead = line.match(/^\s*/)![0];
        const trail = line.match(/\s*$/)![0];
        return `${lead}${mark}${line.trim()}${mark}${trail}`;
      })
      .join("\n");
    if (mark === "```" && sel.includes("\n")) {
      replace(s, e, `\`\`\`${sel}\`\`\``, s + 3, e + 3);
      return;
    }
    replace(s, e, out, s, s + out.length);
  }

  function prefix(kind: Prefix) {
    const el = ta.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e, value: v } = el;
    const start = v.lastIndexOf("\n", s - 1) + 1;
    const endNl = v.indexOf("\n", e);
    const end = endNl === -1 ? v.length : endNl;
    const lines = v.slice(start, end).split("\n");
    const pattern = kind === "bullet" ? /^[-*•] / : kind === "number" ? /^\d{1,3}\. / : /^> /;
    const all = lines.every((l) => !l.trim() || pattern.test(l));
    let n = 0;
    const out = lines
      .map((l) => {
        if (!l.trim()) return l;
        if (all) return l.replace(pattern, "");
        const bare = l.replace(/^([-*•] |\d{1,3}\. |> )/, "");
        n += 1;
        return kind === "bullet" ? `- ${bare}` : kind === "number" ? `${n}. ${bare}` : `> ${bare}`;
      })
      .join("\n");
    replace(start, end, out, start + out.length, start + out.length);
  }

  function insertEmoji(emoji: string) {
    const el = ta.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e } = el;
    replace(s, e, emoji, s + emoji.length, s + emoji.length);
  }


  const toolCls =
    "flex h-8 w-8 items-center justify-center rounded-md text-slate-600 transition-colors duration-150 hover:bg-slate-200/70 hover:text-ink focus-visible:outline-2 focus-visible:outline-npp-blue";

  return (
    <div className="rounded-md border border-slate-300 bg-white transition-colors duration-150 focus-within:border-npp-blue">
      <div
        role="toolbar"
        aria-label="Formatting"
        aria-controls={id}
        className="flex flex-wrap items-center gap-0.5 rounded-t-md border-b border-slate-200 bg-slate-50 px-1.5 py-1"
      >
        {MARK_TOOLS.map((t) => (
          <button
            key={t.label}
            type="button"
            title={`${t.label} (${t.keys})`}
            aria-label={t.label}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => wrap(t.mark)}
            className={toolCls}
          >
            <t.Icon className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
          </button>
        ))}
        <span className="mx-1 h-5 w-px bg-slate-300" aria-hidden="true" />
        {LINE_TOOLS.map((t) => (
          <button
            key={t.label}
            type="button"
            title={t.label}
            aria-label={t.label}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => prefix(t.kind)}
            className={toolCls}
          >
            <t.Icon className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
          </button>
        ))}
        <span className="mx-1 h-5 w-px bg-slate-300" aria-hidden="true" />
        <div ref={emojiWrap} className="relative">
          <button
            type="button"
            title="Emoji"
            aria-label="Emoji"
            aria-expanded={emojiOpen}
            aria-haspopup="dialog"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setEmojiOpen((o) => !o)}
            className={cn(toolCls, emojiOpen && "bg-slate-200/70 text-ink")}
          >
            <Smile className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
          </button>
          {emojiOpen && (
            <div
              role="dialog"
              aria-label="Choose an emoji"
              className="absolute left-0 top-full z-30 mt-1.5 w-[min(22rem,calc(100vw-3rem))] rounded-lg border border-slate-200 bg-white shadow-[0_16px_40px_-16px_rgba(15,23,43,0.35)]"
            >
              <EmojiPicker.Root
                columns={9}
                // Served from our own domain: the site's security policy blocks outside fetches.
                emojibaseUrl="/emojibase"
                onEmojiSelect={({ emoji }) => insertEmoji(emoji)}
                className="isolate flex h-[340px] w-full flex-col"
              >
                <EmojiPicker.Search
                  autoFocus
                  placeholder="Search emoji"
                  className="z-10 mx-2 mt-2 appearance-none rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm text-ink outline-none placeholder:text-slate-400 focus:border-npp-blue"
                />
                <EmojiPicker.Viewport className="relative flex-1 outline-none">
                  <EmojiPicker.Loading className="absolute inset-0 flex items-center justify-center text-sm text-slate-500">
                    Loading emoji
                  </EmojiPicker.Loading>
                  <EmojiPicker.Empty className="absolute inset-0 flex items-center justify-center text-sm text-slate-500">
                    No emoji found
                  </EmojiPicker.Empty>
                  <EmojiPicker.List
                    className="select-none pb-1.5"
                    components={{
                      CategoryHeader: ({ category, ...props }) => (
                        <div
                          {...props}
                          className="bg-white px-3 pb-1.5 pt-3 text-xs font-semibold text-slate-600"
                        >
                          {category.label}
                        </div>
                      ),
                      Row: ({ children, ...props }) => (
                        <div {...props} className="scroll-my-1.5 px-1.5">
                          {children}
                        </div>
                      ),
                      Emoji: ({ emoji, ...props }) => (
                        <button
                          {...props}
                          type="button"
                          className="flex size-9 items-center justify-center rounded-md text-xl data-[active]:bg-slate-100"
                        >
                          {emoji.emoji}
                        </button>
                      ),
                    }}
                  />
                </EmojiPicker.Viewport>
              </EmojiPicker.Root>
            </div>
          )}
        </div>
        <span className="ml-auto hidden pr-1.5 text-xs text-slate-500 md:inline">Shows formatted in WhatsApp</span>
      </div>
      <textarea
        ref={ta}
        id={id}
        required
        rows={11}
        maxLength={maxLength}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (!(e.ctrlKey || e.metaKey)) return;
          const k = e.key.toLowerCase();
          const run =
            !e.shiftKey && k === "b"
              ? () => wrap("*")
              : !e.shiftKey && k === "i"
                ? () => wrap("_")
                : e.shiftKey && k === "x"
                  ? () => wrap("~")
                  : e.shiftKey && k === "m"
                    ? () => wrap("```")
                    : null;
          if (run) {
            e.preventDefault();
            run();
          }
        }}
        placeholder={placeholder}
        className="block w-full resize-y rounded-b-md bg-transparent px-3 py-2.5 text-[15px] leading-relaxed text-ink outline-none placeholder:text-slate-400"
      />
    </div>
  );
}
