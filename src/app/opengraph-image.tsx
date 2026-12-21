import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";

export const alt = "NPP Verify: is this message really from the party?";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OgImage() {
  const dir = path.join(process.cwd(), "src/server/assets");
  const [black, light, logo] = await Promise.all([
    readFile(path.join(dir, "Geist-Black.ttf")),
    readFile(path.join(dir, "Geist-Regular.ttf")),
    readFile(path.join(dir, "npp-logo.png")),
  ]);
  const logoSrc = `data:image/png;base64,${logo.toString("base64")}`;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#fff" }}>
        <div style={{ display: "flex", height: 14 }}>
          <div style={{ flex: 1, background: "#CE1126" }} />
          <div style={{ flex: 1, background: "#FCD116" }} />
          <div style={{ flex: 1, background: "#006B3F" }} />
        </div>
        <div style={{ display: "flex", flexDirection: "column", padding: "56px 72px", flex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logoSrc} width={68} height={64} alt="" />
            <div style={{ fontFamily: "Geist", fontWeight: 900, fontSize: 30, color: "#0F172B" }}>NPP VERIFY</div>
          </div>
          <div style={{ marginTop: 48, fontFamily: "Geist", fontWeight: 900, fontSize: 92, lineHeight: 0.95, color: "#0F172B" }}>
            IS THIS MESSAGE
          </div>
          <div style={{ marginTop: 8, fontFamily: "Geist", fontWeight: 400, fontSize: 76, color: "#1C398E" }}>
            really from the party?
          </div>
          <div style={{ marginTop: 22, width: 300, height: 10, borderRadius: 6, background: "#E40014" }} />
          <div style={{ marginTop: "auto", fontFamily: "Geist", fontSize: 28, color: "#475569" }}>
            Type the 12-character ID from the last line of the message.
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Geist", data: black, weight: 900, style: "normal" },
        { name: "Geist", data: light, weight: 400, style: "normal" },
      ],
    },
  );
}
