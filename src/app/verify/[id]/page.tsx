import Link from "next/link";
import {
  ShieldCheck,
  ShieldX,
  ShieldAlert,
  ArrowLeft,
  Clock,
  Building2,
} from "lucide-react";

import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { fetchVerifyResult } from "@/lib/verify";
import { VerifyResultDtoStatus } from "@/lib/api/generated/model";

export const dynamic = "force-dynamic";

function formatDate(iso?: string): string {
  if (!iso) return "";
  return new Date(iso).toLocaleString("en-GB", {
    dateStyle: "long",
    timeStyle: "short",
  });
}

export default async function VerifyResultPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const result = await fetchVerifyResult(id);
  const status = result?.status;

  return (
    <div className="flex min-h-full flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-10">
        <Link
          href="/verify"
          className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Check another ID
        </Link>

        {status === VerifyResultDtoStatus.VERIFIED ? (
          <VerifiedCard id={id} result={result!} />
        ) : status === VerifyResultDtoStatus.REVOKED ? (
          <RevokedCard id={id} result={result!} />
        ) : (
          <NotFoundCard id={id} />
        )}
      </main>
    </div>
  );
}

function IdChip({ id }: { id: string }) {
  return (
    <span className="rounded-md bg-black/10 px-2 py-1 font-mono text-sm tracking-wider dark:bg-white/10">
      {id}
    </span>
  );
}

function VerifiedCard({
  id,
  result,
}: {
  id: string;
  result: { canonicalContent?: string; issuer?: string; jurisdiction?: string; publishedAt?: string };
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-success/30">
      <div className="flex flex-col items-center gap-2 bg-success px-6 py-8 text-center text-success-foreground">
        <ShieldCheck className="size-12" />
        <p className="text-2xl font-bold tracking-tight">VERIFIED GENUINE</p>
        <IdChip id={id} />
      </div>
      <div className="flex flex-col gap-5 bg-card p-6">
        <div className="flex flex-col gap-1">
          <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <Building2 className="size-3.5" /> Issued by
          </span>
          <p className="font-heading text-lg font-semibold">{result.issuer}</p>
          <p className="text-sm text-muted-foreground">{result.jurisdiction}</p>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Exact original text (compare word for word)
          </span>
          <pre className="whitespace-pre-wrap rounded-lg border border-border bg-muted/50 p-4 font-sans text-sm leading-relaxed">
            {result.canonicalContent}
          </pre>
        </div>

        {result.publishedAt ? (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Clock className="size-3.5" />
            Published {formatDate(result.publishedAt)}
          </p>
        ) : null}
      </div>
    </div>
  );
}

function RevokedCard({
  id,
  result,
}: {
  id: string;
  result: { issuer?: string; jurisdiction?: string };
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-brand-red/40">
      <div className="flex flex-col items-center gap-2 bg-brand-red px-6 py-8 text-center text-white">
        <ShieldAlert className="size-12" />
        <p className="text-2xl font-bold tracking-tight">REVOKED</p>
        <IdChip id={id} />
      </div>
      <div className="flex flex-col gap-3 bg-card p-6">
        <p className="text-sm">
          This ID was a genuine communication but has since been{" "}
          <span className="font-semibold text-brand-red">revoked</span>. Do not
          rely on it. It may have come from an account that was later found
          compromised or removed.
        </p>
        {result.issuer ? (
          <p className="text-sm text-muted-foreground">
            Originally issued by {result.issuer}. {result.jurisdiction}
          </p>
        ) : null}
      </div>
    </div>
  );
}

// Designed to be screenshotted and reshared to kill a fake in the same group
// where it is spreading (PRD FR-19).
function NotFoundCard({ id }: { id: string }) {
  return (
    <div className="overflow-hidden rounded-xl border-2 border-brand-red">
      <div className="flex flex-col items-center gap-3 bg-brand-red px-6 py-12 text-center text-white">
        <ShieldX className="size-16" />
        <p className="text-3xl font-black tracking-tight">NO RECORD FOUND</p>
        <IdChip id={id} />
        <p className="max-w-sm text-sm text-white/90">
          This is not a genuine NPP communication. No official message with this
          ID exists, even if it looks official.
        </p>
      </div>
      <div className="flex flex-col gap-3 bg-card p-6">
        <p className="text-sm text-muted-foreground">
          If someone shared this claiming it is from the NPP, treat it as fake.
          Screenshot this page and share it back into the group to warn others.
        </p>
        <Button
          render={<Link href="/verify">Check a different ID</Link>}
          variant="outline"
          className="self-start"
        />
      </div>
    </div>
  );
}
