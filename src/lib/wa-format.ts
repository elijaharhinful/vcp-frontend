// WhatsApp-style formatting, shared by the editor preview, the public result
// page, the flyer and the PDF. Messages are stored as plain text with
// WhatsApp's own markers, so the shared text formats itself inside WhatsApp
// and the signed wording is exactly what people receive:
//   *bold*  _italic_  ~strike~  ```monospace```  `inline code`
//   "- " or "* " bullet, "1. " numbered item, "> " quote

export type Span = { text: string; bold?: boolean; italic?: boolean; strike?: boolean; mono?: boolean };

export type Block =
  | { kind: "p"; spans: Span[] }
  | { kind: "blank" }
  | { kind: "bullet"; spans: Span[] }
  | { kind: "number"; n: string; spans: Span[] }
  | { kind: "quote"; spans: Span[] }
  | { kind: "code"; text: string };

type Style = Omit<Span, "text">;

const STYLE_OF: Record<string, keyof Style> = { "*": "bold", _: "italic", "~": "strike" };

// A marker opens after start/space/punctuation and closes before end/space/punctuation,
// and never hugs whitespace on the inside. That keeps snake_case and 2*3*4 literal.
const EMPHASIS = /(^|[\s\p{P}\p{S}])([*_~])(?!\s)(.+?)(?<!\s)\2(?=$|[\s\p{P}\p{S}])/u;
const TRIPLE = /```([^`]+?)```/;
const INLINE_CODE = /`([^`\n]+)`/;

function push(out: Span[], text: string, style: Style) {
  if (!text) return;
  const last = out[out.length - 1];
  const same =
    last &&
    !!last.bold === !!style.bold &&
    !!last.italic === !!style.italic &&
    !!last.strike === !!style.strike &&
    !!last.mono === !!style.mono;
  if (same) last.text += text;
  else out.push({ text, ...style });
}

export function parseInline(s: string, style: Style = {}, out: Span[] = []): Span[] {
  let rest = s;
  while (rest) {
    const t = TRIPLE.exec(rest);
    const c = INLINE_CODE.exec(rest);
    const e = EMPHASIS.exec(rest);
    // For emphasis the match starts at the boundary character, the marker one later.
    const at = (m: RegExpExecArray | null, lead = 0) => (m ? m.index + lead : Infinity);
    const tAt = at(t);
    const cAt = at(c);
    const eAt = e ? at(e, e[1].length) : Infinity;
    const first = Math.min(tAt, cAt, eAt);
    if (first === Infinity) {
      push(out, rest, style);
      break;
    }
    if (first === tAt && t) {
      push(out, rest.slice(0, t.index), style);
      push(out, t[1], { ...style, mono: true });
      rest = rest.slice(t.index + t[0].length);
    } else if (first === cAt && c) {
      push(out, rest.slice(0, c.index), style);
      push(out, c[1], { ...style, mono: true });
      rest = rest.slice(c.index + c[0].length);
    } else if (e) {
      push(out, rest.slice(0, e.index + e[1].length), style);
      parseInline(e[3], { ...style, [STYLE_OF[e[2]]]: true }, out);
      rest = rest.slice(e.index + e[0].length);
    }
  }
  return out;
}

export function parseMessage(text: string): Block[] {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // A ``` fence on its own line starts a monospace block that runs to the closing fence.
    if (/^```/.test(line) && !/^```[^`]+```\s*$/.test(line)) {
      const body: string[] = [line.slice(3)];
      let j = i + 1;
      let closed = /```\s*$/.test(line.slice(3));
      if (closed) body[0] = body[0].replace(/```\s*$/, "");
      while (!closed && j < lines.length) {
        if (/```\s*$/.test(lines[j])) {
          body.push(lines[j].replace(/```\s*$/, ""));
          closed = true;
        } else body.push(lines[j]);
        j++;
      }
      if (closed) {
        blocks.push({ kind: "code", text: body.join("\n").replace(/^\n|\n$/g, "") });
        i = j - 1;
        continue;
      }
    }
    if (!line.trim()) {
      blocks.push({ kind: "blank" });
      continue;
    }
    let m: RegExpExecArray | null;
    if ((m = /^\s*[-*•] (.*)$/.exec(line))) blocks.push({ kind: "bullet", spans: parseInline(m[1]) });
    else if ((m = /^\s*(\d{1,3})\. (.*)$/.exec(line))) blocks.push({ kind: "number", n: m[1], spans: parseInline(m[2]) });
    else if ((m = /^> ?(.*)$/.exec(line))) blocks.push({ kind: "quote", spans: parseInline(m[1]) });
    else blocks.push({ kind: "p", spans: parseInline(line) });
  }
  return blocks;
}

/** The message with the markers taken out: for table excerpts and length checks. */
export function plainText(text: string): string {
  return parseMessage(text)
    .map((b) => {
      if (b.kind === "blank") return "";
      if (b.kind === "code") return b.text;
      const words = b.spans.map((s) => s.text).join("");
      if (b.kind === "bullet") return `• ${words}`;
      if (b.kind === "number") return `${b.n}. ${words}`;
      return words;
    })
    .join("\n");
}

/** Emoji graphemes (one picture each, including ZWJ sequences and flags). */
export function isEmoji(grapheme: string): boolean {
  return /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(grapheme);
}

/** Twemoji file name for an emoji, as the Twemoji project names its images. */
export function twemojiId(emoji: string): string {
  const s = emoji.includes("\u200d") ? emoji : emoji.replace(/\ufe0f/g, "");
  return Array.from(s)
    .map((ch) => ch.codePointAt(0)!.toString(16))
    .join("-");
}
