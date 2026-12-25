import Image from "next/image";
import { QrCode } from "lucide-react";
import { WaText } from "@/components/wa-text";
import type { CommFormat } from "@/lib/enums";
import { verifyLine } from "@/lib/share";
import { plainText } from "@/lib/wa-format";

const DOTS = "············";

/** Sizes follow src/server/render.tsx: 1080px flyer, A4 (595pt) letter. */
const cq = (px: number, of: number) => `${((px / of) * 100).toFixed(3)}cqw`;

function flyerBodySize(text: string) {
  const visible = plainText(text);
  const weight = visible.length + (visible.match(/\n/g)?.length ?? 0) * 28;
  return weight > 480 ? 31 : weight > 300 ? 37 : weight > 160 ? 46 : 56;
}

function Empty() {
  return <span className="text-slate-400">Your message appears here.</span>;
}

export function FormatPreview({
  format,
  content,
  host,
  issuer,
  jurisdiction,
}: {
  format: CommFormat;
  content: string;
  host: string;
  issuer: string;
  jurisdiction: string;
}) {
  if (format === "IMAGE") {
    const size = flyerBodySize(content);
    return (
      <div className="@container mx-auto w-full max-w-[26rem]">
        <div className="flex aspect-square flex-col overflow-hidden rounded-md bg-white text-ink shadow-[0_12px_32px_-16px_rgba(15,23,43,0.45)] ring-1 ring-slate-200">
          <div className="flex shrink-0" style={{ height: cq(12, 1080) }} aria-hidden="true">
            <span className="flex-1 bg-gh-red" />
            <span className="flex-1 bg-gh-gold" />
            <span className="flex-1 bg-gh-green" />
          </div>
          <div
            className="flex shrink-0 items-center justify-between border-b border-slate-200"
            style={{ padding: `${cq(30, 1080)} ${cq(56, 1080)} ${cq(24, 1080)}` }}
          >
            <div className="flex items-center" style={{ gap: cq(20, 1080) }}>
              <Image src="/brand/npp-logo.png" alt="" width={76} height={72} style={{ width: cq(76, 1080), height: "auto" }} />
              <div className="leading-tight">
                <p className="font-black" style={{ fontSize: cq(30, 1080) }}>
                  NEW PATRIOTIC PARTY
                </p>
                <p className="text-slate-600" style={{ fontSize: cq(22, 1080) }}>
                  {issuer}
                </p>
              </div>
            </div>
            <p className="font-bold tracking-[0.1em] text-npp-blue" style={{ fontSize: cq(24, 1080) }}>
              {DOTS}
            </p>
          </div>
          <div
            className="flex min-h-0 flex-1 flex-col justify-center overflow-hidden"
            style={{ padding: `${cq(36, 1080)} ${cq(56, 1080)}`, gap: cq(24, 1080) }}
          >
            <span className="block shrink-0 rounded-full bg-npp-red" style={{ width: cq(120, 1080), height: cq(8, 1080) }} />
            <div className="leading-[1.4]" style={{ fontSize: cq(size, 1080) }}>
              {content ? <WaText text={content} /> : <Empty />}
            </div>
          </div>
          <div
            className="flex shrink-0 items-center justify-between bg-[#0B1220] text-white"
            style={{ padding: `${cq(26, 1080)} ${cq(56, 1080)}` }}
          >
            <div className="leading-snug">
              <p className="font-bold" style={{ fontSize: cq(32, 1080) }}>
                Verify: {DOTS}
              </p>
              <p className="text-slate-300" style={{ fontSize: cq(24, 1080) }}>
                {host}
              </p>
              <p className="text-slate-400" style={{ fontSize: cq(19, 1080), marginTop: cq(4, 1080) }}>
                Scan or type the ID. No match means it is not genuine.
              </p>
            </div>
            <span
              className="flex shrink-0 items-center justify-center rounded bg-white text-ink"
              style={{ width: cq(170, 1080), height: cq(170, 1080) }}
            >
              <QrCode style={{ width: "70%", height: "70%" }} strokeWidth={1.5} aria-hidden="true" />
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (format === "PDF") {
    const pt = (n: number) => cq(n, 595);
    return (
      <div className="@container mx-auto w-full max-w-[24rem]">
        <div className="relative flex aspect-[210/297] flex-col overflow-hidden rounded-sm bg-white text-ink shadow-[0_12px_32px_-16px_rgba(15,23,43,0.45)] ring-1 ring-slate-200">
          <div className="flex shrink-0" style={{ height: pt(6) }} aria-hidden="true">
            <span className="flex-1 bg-gh-red" />
            <span className="flex-1 bg-gh-gold" />
            <span className="flex-1 bg-gh-green" />
          </div>
          <div className="flex min-h-0 flex-1 flex-col" style={{ padding: `${pt(30)} ${pt(56)} 0` }}>
            <div className="flex shrink-0 items-center border-b border-slate-200" style={{ gap: pt(12), paddingBottom: pt(14) }}>
              <Image src="/brand/npp-logo.png" alt="" width={48} height={45} style={{ width: pt(48), height: "auto" }} />
              <div className="leading-tight">
                <p className="font-bold" style={{ fontSize: pt(16) }}>
                  NEW PATRIOTIC PARTY
                </p>
                <p className="text-slate-600" style={{ fontSize: pt(10) }}>
                  {issuer}
                </p>
              </div>
            </div>
            <p className="shrink-0 font-bold text-npp-blue" style={{ fontSize: pt(11), marginTop: pt(24) }}>
              Communication ID: {DOTS}
            </p>
            <p className="shrink-0 text-slate-600" style={{ fontSize: pt(9.5), marginTop: pt(4) }}>
              {jurisdiction}
            </p>
            <div
              className="min-h-0 flex-1 overflow-hidden [mask-image:linear-gradient(to_bottom,black_88%,transparent)]"
              style={{ fontSize: pt(11.5), lineHeight: 17 / 11.5, marginTop: pt(20) }}
            >
              {content ? <WaText text={content} /> : <Empty />}
            </div>
          </div>
          <div
            className="flex shrink-0 items-end justify-between border-t border-slate-200"
            style={{ margin: `0 ${pt(56)}`, padding: `${pt(14)} 0 ${pt(30)}` }}
          >
            <div className="leading-snug">
              <p className="font-bold" style={{ fontSize: pt(14) }}>
                Verify: {DOTS}
              </p>
              <p className="text-npp-blue" style={{ fontSize: pt(11) }}>
                {host}/verify/{DOTS}
              </p>
              <p className="text-slate-600" style={{ fontSize: pt(9.5), marginTop: pt(6) }}>
                Tap the link, scan the code or type the ID. No match means it is not genuine.
              </p>
            </div>
            <span className="flex shrink-0 items-center justify-center text-ink" style={{ width: pt(96), height: pt(96) }}>
              <QrCode style={{ width: "100%", height: "100%" }} strokeWidth={1.25} aria-hidden="true" />
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-[#EFEAE2] p-4">
      <div className="ml-auto max-w-sm [overflow-wrap:anywhere] rounded-lg rounded-tr-none bg-[#D9FDD3] px-3.5 py-3 text-[14px] leading-relaxed text-[#111B21] shadow-sm">
        {content ? <WaText text={content} /> : <span className="text-[#54656F]">Your message appears here.</span>}
        <p className="mt-[1lh] whitespace-pre-line text-[#3B4A54]">{verifyLine(DOTS, host)}</p>
      </div>
    </div>
  );
}
