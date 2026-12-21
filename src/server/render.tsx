import { readFile } from "node:fs/promises";
import { join } from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { ImageResponse } from "next/og";
import { PDFDocument, rgb } from "pdf-lib";
import QRCode from "qrcode";
import type { Communication } from "@/db/domain-schema";
import { siteOrigin, verifyHost } from "@/lib/site";

// Assets bundled with the server (listed in next.config outputFileTracingIncludes
// so they ship with the Vercel function). System fonts do not exist there.
const ASSETS = join(process.cwd(), "src/server/assets");
const load = (f: string) => readFile(join(ASSETS, f));

const INK = "#0F172B";
const BLUE = "#193CB8";
const RED = "#E40014";

// FR-8: the fixed last line recipients learn to look for.
export function verifyLine(id: string): string {
  return `Verify: ${id} · ${verifyHost()}`;
}

export function shareText(comm: Pick<Communication, "id" | "canonicalContent">): string {
  return `${comm.canonicalContent}\n\n${verifyLine(comm.id)}`;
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

// FR-9: square flyer for WhatsApp. The ID appears at the top, at the bottom and
// inside the QR, so cropping one edge before forwarding does not remove it.
export async function renderFlyerPng(
  comm: Pick<Communication, "id" | "canonicalContent">,
  issuer: string,
  qrPayload: string,
): Promise<Buffer> {
  const [regular, bold, black, logo] = await Promise.all([
    load("Geist-Regular.ttf"),
    load("Geist-Bold.ttf"),
    load("Geist-Black.ttf"),
    load("npp-logo.png"),
  ]);
  const qr = await QRCode.toDataURL(qrUrl(comm.id, qrPayload), {
    margin: 1,
    width: 220,
    color: { dark: INK, light: "#FFFFFF" },
  });
  const logoSrc = `data:image/png;base64,${logo.toString("base64")}`;
  // The internal title is for communicators only; the flyer carries the wording.
  const body = truncate(comm.canonicalContent, 700);
  const bodySize = body.length > 480 ? 31 : body.length > 300 ? 37 : body.length > 160 ? 46 : 56;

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
          <div style={{ display: "flex", fontSize: bodySize, lineHeight: 1.4, whiteSpace: "pre-wrap" }}>{body}</div>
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
      ],
    },
  );
  return Buffer.from(await res.arrayBuffer());
}

// Word-wrap by measured width so long lines never run off the page.
function wrapToWidth(
  text: string,
  maxWidth: number,
  measure: (s: string) => number,
): string[] {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (measure(next) <= maxWidth) {
        line = next;
      } else {
        if (line) out.push(line);
        line = word;
      }
    }
    out.push(line);
  }
  return out;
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
  const [regBytes, boldBytes, logoBytes] = await Promise.all([
    load("Geist-Regular.ttf"),
    load("Geist-Bold.ttf"),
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
  for (const line of wrapToWidth(comm.canonicalContent, maxWidth, (s) => font.widthOfTextAtSize(s, size))) {
    if (y < footerSpace) {
      page = doc.addPage([595.28, 841.89]);
      drawHeader();
      y = height - 132;
    }
    page.drawText(line, { x: margin, y, size, font, color: ink });
    y -= lineHeight;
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
  page.drawText(verifyHost(), { x: margin, y: 110, size: 11, font, color: blue });
  page.drawText("Scan the code or type the ID. No match means it is not genuine.", {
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
