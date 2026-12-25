import { ArrowLeft, BadgeCheck, Ban, OctagonX, Share2 } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { btn, FlagStrip, HandNote, PilotNote, SiteFooter, SiteHeader } from "@/components/brand";
import { WaText } from "@/components/wa-text";
import { CheckedNow, CopyButton } from "@/components/client-bits";
import { PILOT_LINE, verifyHost } from "@/lib/site";
import { formatDateTime, verifyLine, whatsappUrl } from "@/lib/share";
import { lookup } from "@/server/verify";

// Results are cached and refreshed on publish/revoke via revalidatePath.
export const revalidate = 300;

// No IDs are prebuilt; each is rendered on first visit, then served from cache.
export async function generateStaticParams(): Promise<{ id: string }[]> {
  return [];
}

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const r = await lookup(id);
  const title =
    r.status === "VERIFIED" ? `Verified genuine: ${id}` : r.status === "REVOKED" ? `Revoked: ${id}` : `No record found: ${id}`;
  return {
    title,
    robots: { index: false, follow: false },
    alternates: { canonical: `/verify/${encodeURIComponent(id)}` },
    // No result in the share card: WhatsApp keeps the card for good, so "Verified
    // genuine" would sit under edited or later revoked messages. The neutral
    // site card from the root layout is used instead.
  };
}

export default async function VerifyResultPage({ params }: Props) {
  const { id } = await params;
  const result = await lookup(decodeURIComponent(id));
  const host = verifyHost();

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl px-5 pb-14 pt-6 md:px-8 md:pt-10">
        <Link href="/" className={`${btn.ghost} -ml-3`}>
          <ArrowLeft className="h-4 w-4" /> Check another ID
        </Link>

        {result.status === "VERIFIED" && (
          <>
            <section className="mt-4 overflow-hidden rounded-xl border-2 border-ok" aria-labelledby="result-title">
              <div className="flex items-center gap-3 bg-ok px-5 py-4 text-white">
                <BadgeCheck className="h-8 w-8 shrink-0" strokeWidth={2.2} aria-hidden="true" />
                <div>
                  <h1 id="result-title" className="text-2xl font-black uppercase leading-none tracking-tight sm:text-3xl">
                    Verified genuine
                  </h1>
                  <p className="mt-1 font-mono text-sm text-white/90">ID {result.id}</p>
                </div>
              </div>
              <dl className="grid gap-x-8 gap-y-4 bg-ok-soft px-5 py-5 sm:grid-cols-2">
                <Fact label="Issued by" value={result.issuer} strong />
                <Fact label="Scope" value={result.jurisdiction} />
                <Fact label="Published" value={formatDateTime(result.publishedAt)} />
                <Fact label="Status" value="Active, not withdrawn" />
              </dl>
            </section>
            <OriginalText body={result.canonicalContent} line={verifyLine(result.id, host)} />
            <PilotNote className="mt-8" />
          </>
        )}

        {result.status === "REVOKED" && (
          <>
            <section className="mt-4 overflow-hidden rounded-xl border-2 border-ink" aria-labelledby="result-title">
              <div className="flex items-center gap-3 bg-ink px-5 py-4 text-white">
                <Ban className="h-8 w-8 shrink-0 text-gh-gold" strokeWidth={2.2} aria-hidden="true" />
                <div>
                  <h1 id="result-title" className="text-2xl font-black uppercase leading-none tracking-tight sm:text-3xl">
                    Revoked
                  </h1>
                  <p className="mt-1 text-sm text-slate-200">Genuine, but withdrawn. Do not act on it.</p>
                </div>
              </div>
              <div className="bg-warn-soft px-5 py-5">
                {result.reason && (
                  <p className="text-[15px] font-medium leading-relaxed text-ink">{result.reason}</p>
                )}
                <dl className={`grid gap-x-8 gap-y-4 sm:grid-cols-2 ${result.reason ? "mt-5" : ""}`}>
                  <Fact label="Issued by" value={result.issuer} strong />
                  <Fact label="Scope" value={result.jurisdiction} />
                  <Fact label="Published" value={formatDateTime(result.publishedAt)} />
                  <Fact label="Revoked" value={formatDateTime(result.revokedAt) || "Yes"} />
                </dl>
              </div>
            </section>
            <OriginalText
              body={result.canonicalContent}
              line={verifyLine(result.id, host)}
              withdrawn
            />
            <PilotNote className="mt-8" />
          </>
        )}

        {result.status === "NOT_FOUND" && (
          <>
            <section className="mt-4 overflow-hidden rounded-xl bg-npp-red text-white" aria-labelledby="result-title">
              <div className="px-5 pb-6 pt-6 sm:px-8 sm:pt-8">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 rounded-md bg-white px-2 py-1.5">
                    <Image src="/brand/npp-logo.png" alt="" width={22} height={21} />
                    <span className="text-xs font-black uppercase tracking-tight text-ink">NPP Verify</span>
                  </div>
                  <FlagStrip className="h-1.5 w-12" />
                </div>
                <OctagonX className="mt-7 h-12 w-12" strokeWidth={2.2} aria-hidden="true" />
                <h1
                  id="result-title"
                  className="mt-3 text-[46px] font-black uppercase leading-[0.9] tracking-tight sm:text-7xl"
                >
                  No record
                  <br />
                  found
                </h1>
                <p className="mt-4 text-xl font-bold leading-snug sm:text-2xl">
                  This message was not issued through NPP Verify. Do not forward it.
                </p>
                <div className="mt-6 rounded-lg bg-white/10 px-4 py-3 ring-1 ring-white/30">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white">ID checked</p>
                  <p className="mt-1 break-all font-mono text-2xl font-semibold">{result.id || "(empty)"}</p>
                  <p className="mt-2 text-sm text-white">
                    <CheckedNow /> · {host}
                  </p>
                </div>
              </div>
              <p className="border-t border-white/25 bg-[#B0000F] px-5 py-3 text-xs leading-relaxed text-white sm:px-8">
                {PILOT_LINE}
              </p>
            </section>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <a
                href={whatsappUrl(
                  `NO RECORD FOUND for ID ${result.id} on ${host}. This message was not issued through NPP Verify. Do not forward it.`,
                )}
                target="_blank"
                rel="noopener noreferrer"
                className={`${btn.red} py-4`}
              >
                <Share2 className="h-4 w-4" /> Share warning to WhatsApp
              </a>
              <Link href="/#vid" className={btn.outline}>
                Retype the ID
              </Link>
            </div>
            <div className="mt-8 border-t border-slate-200 pt-6">
              <HandNote>Screenshot this &amp; post it back in the group</HandNote>
              <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-slate-600">
                Before you share, check you typed every character exactly. Capitals matter: a lowercase{" "}
                <span className="font-mono">l</span> and a capital <span className="font-mono">I</span> are
                different.
              </p>
            </div>
          </>
        )}
      </main>
      <SiteFooter />
    </>
  );
}

function OriginalText({
  body,
  line,
  withdrawn = false,
}: {
  body: string;
  line: string;
  withdrawn?: boolean;
}) {
  return (
    <section className="mt-10" aria-labelledby="original-title">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 id="original-title" className="text-xl font-black uppercase tracking-tight">
            Original wording
          </h2>
          <p className="mt-1 text-sm text-slate-600">Compare it with what you received. If any word differs, the message was changed.</p>
        </div>
        <CopyButton text={`${body}\n\n${line}`} className={btn.small} />
      </div>
      <div
        className={`mt-4 rounded-lg border border-slate-200 bg-slate-50 px-5 py-5 font-mono text-[14px] leading-[1.75] sm:px-6 ${
          withdrawn ? "text-slate-600" : "text-ink"
        }`}
      >
        <WaText text={body} />
        <p className="mt-4 whitespace-pre-line break-words border-t border-dashed border-slate-300 pt-3 text-slate-600">
          {line}
        </p>
      </div>
    </section>
  );
}

function Fact({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-600">{label}</dt>
      <dd className={`mt-1 leading-snug text-ink ${strong ? "text-[17px] font-bold" : "text-[15px]"}`}>{value}</dd>
    </div>
  );
}
