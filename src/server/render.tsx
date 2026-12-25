import { readFile } from "node:fs/promises";
import { join } from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { ImageResponse } from "next/og";
import { PDFDocument, type PDFFont, type PDFImage, PDFString, rgb } from "pdf-lib";
import QRCode from "qrcode";
import type { Communication } from "@/db/domain-schema";
import { shareBody, verifyUrl } from "@/lib/share";
import { siteOrigin, verifyHost } from "@/lib/site";
import { type Block, isEmoji, parseMessage, plainText, type Span, twemojiId } from "@/lib/wa-format";

// Assets bundled with the server (listed in next.config outputFileTracingIncludes
// so they ship with the Vercel function). System fonts do not exist there.
const ASSETS = join(process.cwd(), "src/server/assets");
const load = (f: string) => readFile(join(ASSETS, f));

const INK = "#0F172B";
const BLUE = "#193CB8";
const RED = "#E40014";

// FR-8: the wording plus the fixed ending recipients learn to look for.
export function shareText(comm: Pick<Communication, "id" | "canonicalContent">): string {
  return shareBody(comm.canonicalContent, comm.id, verifyHost());
}

// The QR opens the result page and carries the signed payload (?p=) so a
// verifier can check the signature offline.
function qrUrl(id: string, qrPayload: string): string {
  const p = Buffer.from(qrPayload, "utf8").toString("base64url");
  return `${siteOrigin()}/verify/${id}?p=${p}`;
}

function truncate(s: string, n: number): string {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

// ---- Formatted text layout shared by the flyer and the PDF ----------------
// Messages carry WhatsApp markers (*bold*, _italic_ ...). Both renderers lay
// the words out one by one, because neither satori nor pdf-lib flows mixed
// styles inline. A "group" is a run of pieces with no space between them
// (e.g. a bold word and the comma after it), so it never breaks apart.

type Style = Omit<Span, "text">;
type Piece = { text: string; style: Style } | { emoji: string };
type Group = Piece[];

const segmenter = new Intl.Segmenter("en", { granularity: "grapheme" });

function toGroups(spans: Span[]): Group[] {
  const out: Group[] = [[]];
  for (const { text, ...style } of spans) {
    for (const part of text.split(/(\s+)/)) {
      if (!part) continue;
      if (/^\s+$/.test(part)) {
        if (out[out.length - 1].length) out.push([]);
        continue;
      }
      const group = out[out.length - 1];
      let run = "";
      for (const { segment } of segmenter.segment(part)) {
        if (isEmoji(segment)) {
          if (run) group.push({ text: run, style });
          run = "";
          group.push({ emoji: segment });
        } else run += segment;
      }
      if (run) group.push({ text: run, style });
    }
  }
  return out.filter((g) => g.length > 0);
}

// Twemoji pictures, fetched once per emoji and kept in memory. A failed fetch
// leaves the emoji out rather than failing the whole render.
const TWEMOJI = "https://cdn.jsdelivr.net/gh/jdecked/twemoji@latest/assets";
const emojiCache = new Map<string, Promise<Buffer | null>>();

function loadEmoji(emoji: string, kind: "svg" | "png"): Promise<Buffer | null> {
  const url = kind === "svg" ? `${TWEMOJI}/svg/${twemojiId(emoji)}.svg` : `${TWEMOJI}/72x72/${twemojiId(emoji)}.png`;
  let hit = emojiCache.get(url);
  if (!hit) {
    hit = fetch(url, { signal: AbortSignal.timeout(5000) })
      .then(async (r) => (r.ok ? Buffer.from(await r.arrayBuffer()) : null))
      .catch(() => null);
    emojiCache.set(url, hit);
  }
  return hit;
}

async function emojiDataUris(blocks: Block[]): Promise<Map<string, string>> {
  const all = new Set<string>();
  for (const b of blocks) {
    const spans = b.kind === "blank" ? [] : b.kind === "code" ? [{ text: b.text, mono: true }] : b.spans;
    for (const g of toGroups(spans)) for (const p of g) if ("emoji" in p) all.add(p.emoji);
  }
  const map = new Map<string, string>();
  await Promise.all(
    [...all].map(async (e) => {
      const svg = await loadEmoji(e, "svg");
      if (svg) map.set(e, `data:image/svg+xml;base64,${svg.toString("base64")}`);
    }),
  );
  return map;
}

function FlyerLine({ spans, size, emoji }: { spans: Span[]; size: number; emoji: Map<string, string> }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", flex: 1 }}>
      {toGroups(spans).map((g, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", marginRight: size * 0.24 }}>
          {g.map((p, j) =>
            "emoji" in p ? (
              emoji.get(p.emoji) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={j} src={emoji.get(p.emoji)} width={size * 1.05} height={size * 1.05} alt="" style={{ margin: `0 ${size * 0.04}px` }} />
              ) : null
            ) : (
              <span
                key={j}
                style={{
                  fontFamily: p.style.mono ? "Geist Mono" : "Geist",
                  fontWeight: p.style.bold ? 700 : 400,
                  fontStyle: p.style.italic ? "italic" : "normal",
                  textDecoration: p.style.strike ? "line-through" : "none",
                }}
              >
                {p.text}
              </span>
            ),
          )}
        </div>
      ))}
    </div>
  );
}

function FlyerBody({ blocks, size, emoji }: { blocks: Block[]; size: number; emoji: Map<string, string> }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", fontSize: size, lineHeight: 1.4 }}>
      {blocks.map((b, i) => {
        if (b.kind === "blank") return <div key={i} style={{ display: "flex", height: size * 0.7 }} />;
        if (b.kind === "code")
          return (
            <div key={i} style={{ display: "flex", flexDirection: "column" }}>
              {b.text.split("\n").map((l, j) => (
                <FlyerLine key={j} spans={[{ text: l || " ", mono: true }]} size={size} emoji={emoji} />
              ))}
            </div>
          );
        if (b.kind === "bullet" || b.kind === "number")
          return (
            <div key={i} style={{ display: "flex", gap: size * 0.35 }}>
              <span style={{ display: "flex" }}>{b.kind === "bullet" ? "•" : `${b.n}.`}</span>
              <FlyerLine spans={b.spans} size={size} emoji={emoji} />
            </div>
          );
        if (b.kind === "quote")
          return (
            <div key={i} style={{ display: "flex", borderLeft: "6px solid #CBD5E1", paddingLeft: size * 0.4, color: "#334155" }}>
              <FlyerLine spans={b.spans} size={size} emoji={emoji} />
            </div>
          );
        return (
          <div key={i} style={{ display: "flex" }}>
            <FlyerLine spans={b.spans} size={size} emoji={emoji} />
          </div>
        );
      })}
    </div>
  );
}

// FR-9: square flyer for WhatsApp. The ID appears at the top, at the bottom and
// inside the QR, so cropping one edge before forwarding does not remove it.
export async function renderFlyerPng(
  comm: Pick<Communication, "id" | "canonicalContent">,
  issuer: string,
  qrPayload: string,
): Promise<Buffer> {
  const [regular, bold, black, italic, boldItalic, mono, monoBold, logo] = await Promise.all([
    load("Geist-Regular.ttf"),
    load("Geist-Bold.ttf"),
    load("Geist-Black.ttf"),
    load("Geist-Italic.ttf"),
    load("Geist-BoldItalic.ttf"),
    load("GeistMono-Regular.ttf"),
    load("GeistMono-Bold.ttf"),
    load("npp-logo.png"),
  ]);
  const qr = await QRCode.toDataURL(qrUrl(comm.id, qrPayload), {
    margin: 1,
    width: 220,
    color: { dark: INK, light: "#FFFFFF" },
  });
  const logoSrc = `data:image/png;base64,${logo.toString("base64")}`;
  // The internal title is for communicators only; the flyer carries the wording.
  const blocks = parseMessage(truncate(comm.canonicalContent, 760));
  const visible = plainText(comm.canonicalContent);
  // Each line break costs about one short line of room on the square.
  const weight = visible.length + (visible.match(/\n/g)?.length ?? 0) * 28;
  const bodySize = weight > 480 ? 31 : weight > 300 ? 37 : weight > 160 ? 46 : 56;
  const emoji = await emojiDataUris(blocks);

  const res = new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: "#FFFFFF",
          fontFamily: "Geist",
          color: INK,
        }}
      >
        <div style={{ display: "flex", height: 12 }}>
          <div style={{ flex: 1, background: "#CE1126" }} />
          <div style={{ flex: 1, background: "#FCD116" }} />
          <div style={{ flex: 1, background: "#006B3F" }} />
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "36px 56px 28px",
            borderBottom: `2px solid #E2E8F0`,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logoSrc} width={76} height={72} alt="" />
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ fontSize: 30, fontWeight: 900, letterSpacing: -0.5 }}>
                NEW PATRIOTIC PARTY
              </div>
              <div style={{ fontSize: 22, color: "#475569" }}>{truncate(issuer, 52)}</div>
            </div>
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 24,
              fontWeight: 700,
              color: BLUE,
              letterSpacing: 2,
            }}
          >
            {comm.id}
          </div>
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            flex: 1,
            padding: "40px 56px",
            gap: 28,
          }}
        >
          <div style={{ display: "flex", width: 120, height: 8, background: RED, borderRadius: 4 }} />
          <FlyerBody blocks={blocks} size={bodySize} emoji={emoji} />
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "28px 56px",
            background: "#0B1220",
            color: "#FFFFFF",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ display: "flex", fontSize: 34, fontWeight: 700 }}>{`Verify: ${comm.id}`}</div>
            <div style={{ fontSize: 24, color: "#CBD5E1" }}>{verifyHost()}</div>
            <div style={{ fontSize: 20, color: "#94A3B8", marginTop: 6 }}>
              Scan or type the ID. No match means it is not genuine.
            </div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} width={190} height={190} alt="" style={{ borderRadius: 8 }} />
        </div>
      </div>
    ),
    {
      width: 1080,
      height: 1080,
      fonts: [
        { name: "Geist", data: regular, weight: 400, style: "normal" },
        { name: "Geist", data: bold, weight: 700, style: "normal" },
        { name: "Geist", data: black, weight: 900, style: "normal" },
        { name: "Geist", data: italic, weight: 400, style: "italic" },
        { name: "Geist", data: boldItalic, weight: 700, style: "italic" },
        { name: "Geist Mono", data: mono, weight: 400, style: "normal" },
        { name: "Geist Mono", data: monoBold, weight: 700, style: "normal" },
      ],
    },
  );
  return Buffer.from(await res.arrayBuffer());
}

type PdfFonts = { regular: PDFFont; bold: PDFFont; italic: PDFFont; boldItalic: PDFFont; mono: PDFFont; monoBold: PDFFont };

function pdfFont(f: PdfFonts, s: Style): PDFFont {
  if (s.mono) return s.bold ? f.monoBold : f.mono;
  if (s.bold) return s.italic ? f.boldItalic : f.bold;
  return s.italic ? f.italic : f.regular;
}

// Lines of one block: word groups wrapped by measured width so nothing runs off the page.
function wrapGroups(groups: Group[], maxWidth: number, measure: (p: Piece) => number, space: number): Group[][] {
  const lines: Group[][] = [[]];
  let width = 0;
  for (const g of groups) {
    const w = g.reduce((sum, p) => sum + measure(p), 0);
    const line = lines[lines.length - 1];
    const next = line.length ? width + space + w : w;
    if (line.length && next > maxWidth) {
      lines.push([g]);
      width = w;
    } else {
      line.push(g);
      width = next;
    }
  }
  return lines;
}

// FR-10: A4 letterhead PDF with the ID, the QR and the verify line.
export async function renderPdf(
  comm: Pick<Communication, "id" | "canonicalContent" | "publishedAt">,
  issuer: string,
  jurisdiction: string,
  qrPayload: string,
): Promise<Buffer> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle(`NPP communication ${comm.id}`);
  doc.setAuthor(issuer);
  const [regBytes, boldBytes, italicBytes, boldItalicBytes, monoBytes, monoBoldBytes, logoBytes] = await Promise.all([
    load("Geist-Regular.ttf"),
    load("Geist-Bold.ttf"),
    load("Geist-Italic.ttf"),
    load("Geist-BoldItalic.ttf"),
    load("GeistMono-Regular.ttf"),
    load("GeistMono-Bold.ttf"),
    load("npp-logo.png"),
  ]);
  const font = await doc.embedFont(regBytes, { subset: true });
  const bold = await doc.embedFont(boldBytes, { subset: true });
  const logo = await doc.embedPng(logoBytes);

  const ink = rgb(0.059, 0.09, 0.169);
  const muted = rgb(0.28, 0.33, 0.41);
  const blue = rgb(0.098, 0.235, 0.722);
  const margin = 56;

  const qrPng = await QRCode.toBuffer(qrUrl(comm.id, qrPayload), {
    type: "png",
    margin: 1,
    width: 240,
  });
  const qrImage = await doc.embedPng(qrPng);

  let page = doc.addPage([595.28, 841.89]);
  const { width, height } = page.getSize();
  const maxWidth = width - margin * 2;

  const drawHeader = () => {
    const third = width / 3;
    page.drawRectangle({ x: 0, y: height - 6, width: third, height: 6, color: rgb(0.808, 0.067, 0.149) });
    page.drawRectangle({ x: third, y: height - 6, width: third, height: 6, color: rgb(0.988, 0.82, 0.086) });
    page.drawRectangle({ x: third * 2, y: height - 6, width: third, height: 6, color: rgb(0, 0.42, 0.247) });
    page.drawImage(logo, { x: margin, y: height - 82, width: 48, height: 45 });
    page.drawText("NEW PATRIOTIC PARTY", { x: margin + 60, y: height - 56, size: 16, font: bold, color: ink });
    page.drawText(issuer, { x: margin + 60, y: height - 74, size: 10, font, color: muted, maxWidth: maxWidth - 60 });
    page.drawLine({
      start: { x: margin, y: height - 98 },
      end: { x: width - margin, y: height - 98 },
      thickness: 1,
      color: rgb(0.89, 0.91, 0.94),
    });
  };
  drawHeader();

  let y = height - 132;
  page.drawText(`Communication ID: ${comm.id}`, { x: margin, y, size: 11, font: bold, color: blue });
  y -= 16;
  page.drawText(jurisdiction, { x: margin, y, size: 9.5, font, color: muted, maxWidth });
  y -= 30;

  const size = 11.5;
  const lineHeight = 17;
  const footerSpace = 190;
  const fonts: PdfFonts = {
    regular: font,
    bold,
    italic: await doc.embedFont(italicBytes, { subset: true }),
    boldItalic: await doc.embedFont(boldItalicBytes, { subset: true }),
    mono: await doc.embedFont(monoBytes, { subset: true }),
    monoBold: await doc.embedFont(monoBoldBytes, { subset: true }),
  };
  const blocks = parseMessage(comm.canonicalContent);

  // Emoji are drawn as small Twemoji pictures; the text fonts have no emoji.
  const emojiImages = new Map<string, PDFImage>();
  for (const b of blocks) {
    const spans = b.kind === "blank" ? [] : b.kind === "code" ? [{ text: b.text, mono: true }] : b.spans;
    for (const g of toGroups(spans))
      for (const p of g) {
        if (!("emoji" in p) || emojiImages.has(p.emoji)) continue;
        const png = await loadEmoji(p.emoji, "png");
        if (png) emojiImages.set(p.emoji, await doc.embedPng(png));
      }
  }
  const emojiSize = size * 1.15;
  const measure = (p: Piece) =>
    "emoji" in p ? (emojiImages.has(p.emoji) ? emojiSize + 1.5 : 0) : pdfFont(fonts, p.style).widthOfTextAtSize(p.text, size);
  const space = font.widthOfTextAtSize(" ", size);

  const newLine = () => {
    y -= lineHeight;
    if (y < footerSpace) {
      page = doc.addPage([595.28, 841.89]);
      drawHeader();
      y = height - 132;
    }
  };
  const drawLine = (groups: Group[], x0: number, color = ink) => {
    let x = x0;
    groups.forEach((g, gi) => {
      if (gi > 0) x += space;
      for (const p of g) {
        if ("emoji" in p) {
          const img = emojiImages.get(p.emoji);
          if (img) page.drawImage(img, { x: x + 0.75, y: y - size * 0.2, width: emojiSize, height: emojiSize });
        } else {
          const f = pdfFont(fonts, p.style);
          page.drawText(p.text, { x, y, size, font: f, color });
          if (p.style.strike) {
            const w = f.widthOfTextAtSize(p.text, size);
            page.drawLine({ start: { x, y: y + size * 0.3 }, end: { x: x + w, y: y + size * 0.3 }, thickness: 0.8, color });
          }
        }
        x += measure(p);
      }
    });
  };

  let first = true;
  for (const b of blocks) {
    if (!first) newLine();
    first = false;
    if (b.kind === "blank") continue;
    if (b.kind === "code") {
      b.text.split("\n").forEach((l, i) => {
        if (i > 0) newLine();
        for (const [li, line] of wrapGroups(toGroups([{ text: l, mono: true }]), maxWidth, measure, space).entries()) {
          if (li > 0) newLine();
          drawLine(line, margin);
        }
      });
      continue;
    }
    let indent = 0;
    let color = ink;
    if (b.kind === "bullet" || b.kind === "number") {
      const marker = b.kind === "bullet" ? "•" : `${b.n}.`;
      page.drawText(marker, { x: margin + 4, y, size, font, color: ink });
      indent = Math.max(18, font.widthOfTextAtSize(marker, size) + 12);
    } else if (b.kind === "quote") {
      indent = 14;
      color = muted;
    }
    const lines = wrapGroups(toGroups(b.spans), maxWidth - indent, measure, space);
    lines.forEach((line, li) => {
      if (li > 0) newLine();
      if (b.kind === "quote")
        page.drawRectangle({ x: margin, y: y - 4, width: 2.5, height: lineHeight, color: rgb(0.8, 0.84, 0.88) });
      drawLine(line, margin + indent, color);
    });
  }

  // Footer with QR on the last page.
  page.drawLine({
    start: { x: margin, y: 168 },
    end: { x: width - margin, y: 168 },
    thickness: 1,
    color: rgb(0.89, 0.91, 0.94),
  });
  page.drawImage(qrImage, { x: width - margin - 120, y: 36, width: 120, height: 120 });
  page.drawText(`Verify: ${comm.id}`, { x: margin, y: 128, size: 14, font: bold, color: ink });
  const linkText = `${verifyHost()}/verify/${comm.id}`;
  page.drawText(linkText, { x: margin, y: 110, size: 11, font, color: blue });
  // Both the printed address and the QR open the result page when tapped.
  const addLink = (x1: number, y1: number, x2: number, y2: number) =>
    page.node.addAnnot(
      doc.context.register(
        doc.context.obj({
          Type: "Annot",
          Subtype: "Link",
          Rect: [x1, y1, x2, y2],
          Border: [0, 0, 0],
          A: { Type: "Action", S: "URI", URI: PDFString.of(verifyUrl(comm.id, verifyHost())) },
        }),
      ),
    );
  addLink(margin, 104, margin + font.widthOfTextAtSize(linkText, 11), 124);
  addLink(width - margin - 120, 36, width - margin, 156);
  page.drawText("Tap the link, scan the code or type the ID. No match means it is not genuine.", {
    x: margin,
    y: 90,
    size: 9.5,
    font,
    color: muted,
    maxWidth: maxWidth - 140,
  });
  if (comm.publishedAt) {
    page.drawText(`Published ${comm.publishedAt.toISOString().slice(0, 10)}`, {
      x: margin,
      y: 72,
      size: 9.5,
      font,
      color: muted,
    });
  }

  return Buffer.from(await doc.save());
}
