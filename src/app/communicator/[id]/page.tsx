"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Loader2,
  Send,
  Download,
  Copy,
  Check,
  ExternalLink,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import {
  commsControllerGet,
  commsControllerSubmit,
  commsControllerApprove,
  commsControllerPublish,
  commsControllerRevoke,
} from "@/lib/api/generated/communications/communications";
import {
  CommunicationDtoStatus,
  CommunicationDtoFormat,
} from "@/lib/api/generated/model";
import type { RenderedAssetDto } from "@/lib/api/generated/model";
import { API_ORIGIN, VERIFY_ORIGIN } from "@/lib/config";
import { shareBody, whatsappShareUrl } from "@/lib/whatsapp";

function errMsg(e: unknown): string {
  return (
    (e as { response?: { data?: { error?: { message?: string } } } }).response
      ?.data?.error?.message ?? "Action failed."
  );
}

// Storage URLs come back as absolute API origins already; guard just in case.
function assetUrl(url: string): string {
  return url.startsWith("http") ? url : `${API_ORIGIN}${url}`;
}

export default function CommunicationDetail() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [assets, setAssets] = useState<RenderedAssetDto[] | null>(null);
  const [copied, setCopied] = useState(false);

  const { data: comm, isLoading } = useQuery({
    queryKey: ["communication", id],
    queryFn: ({ signal }) => commsControllerGet(id, signal),
  });

  async function run(action: string, fn: () => Promise<unknown>) {
    setBusy(action);
    setError(null);
    try {
      const res = await fn();
      if (action === "publish") {
        const publishRes = res as { assets: RenderedAssetDto[] };
        setAssets(publishRes.assets);
      }
      await qc.invalidateQueries({ queryKey: ["communication", id] });
      await qc.invalidateQueries({ queryKey: ["communications"] });
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(null);
    }
  }

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Loading...</p>;
  }
  if (!comm) {
    return <p className="text-sm text-brand-red">Not found.</p>;
  }

  const isPublished = comm.status === CommunicationDtoStatus.PUBLISHED;
  const body = shareBody(comm.canonicalContent, comm.id);
  const waUrl = whatsappShareUrl(body);

  async function copyBody() {
    await navigator.clipboard.writeText(body);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <Link
        href="/communicator"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Back
      </Link>

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-3">
            <CardTitle>{comm.title || "Untitled message"}</CardTitle>
            <StatusBadge status={comm.status} />
          </div>
          <p className="font-mono text-xs text-muted-foreground">{comm.id}</p>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <pre className="whitespace-pre-wrap rounded-lg border border-border bg-muted/50 p-4 font-sans text-sm leading-relaxed">
            {comm.canonicalContent}
          </pre>

          {error ? <p className="text-sm text-brand-red">{error}</p> : null}

          {/* State-machine actions */}
          <div className="flex flex-wrap gap-2">
            {comm.status === CommunicationDtoStatus.DRAFT ? (
              <>
                <Button
                  disabled={busy !== null}
                  onClick={() =>
                    run("publish", () => commsControllerPublish(comm.id))
                  }
                >
                  {busy === "publish" ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : null}
                  Publish now
                </Button>
                <Button
                  variant="outline"
                  disabled={busy !== null}
                  onClick={() =>
                    run("submit", () => commsControllerSubmit(comm.id))
                  }
                >
                  {busy === "submit" ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : null}
                  Submit for approval
                </Button>
              </>
            ) : null}

            {comm.status === CommunicationDtoStatus.PENDING_APPROVAL ? (
              <Button
                disabled={busy !== null}
                onClick={() =>
                  run("approve", () => commsControllerApprove(comm.id))
                }
              >
                {busy === "approve" ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : null}
                Approve
              </Button>
            ) : null}

            {comm.status === CommunicationDtoStatus.APPROVED ? (
              <Button
                disabled={busy !== null}
                onClick={() =>
                  run("publish", () => commsControllerPublish(comm.id))
                }
              >
                {busy === "publish" ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : null}
                Publish now
              </Button>
            ) : null}

            {isPublished ? (
              <Button
                variant="destructive"
                disabled={busy !== null}
                onClick={() =>
                  run("revoke", () => commsControllerRevoke(comm.id))
                }
              >
                {busy === "revoke" ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : null}
                Revoke
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {/* Share step (FR-11..FR-15) */}
      {isPublished ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Share to WhatsApp</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <pre className="whitespace-pre-wrap rounded-lg border border-border bg-muted/50 p-4 font-sans text-sm leading-relaxed">
              {body}
            </pre>

            <div className="flex flex-wrap gap-2">
              <Button
                render={
                  <a href={waUrl} target="_blank" rel="noopener noreferrer">
                    Share to WhatsApp
                  </a>
                }
              >
                <Send className="size-4" />
                Share to WhatsApp
              </Button>
              <Button variant="outline" onClick={copyBody}>
                {copied ? (
                  <Check className="size-4" />
                ) : (
                  <Copy className="size-4" />
                )}
                Copy message
              </Button>
              <Button
                variant="ghost"
                render={
                  <a
                    href={`${VERIFY_ORIGIN}/verify/${comm.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Preview verify page
                  </a>
                }
              >
                <ExternalLink className="size-4" />
                Preview verify page
              </Button>
            </div>

            <p className="text-xs text-muted-foreground">
              This opens your own WhatsApp with the message pre-filled. Pick the
              group or broadcast list and send. The verification line is already
              included.
            </p>

            {/* Image / PDF assets from the publish call */}
            {assets && assets.some((a) => a.storageUrl) ? (
              <div className="flex flex-col gap-2 border-t border-border pt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Attach manually in WhatsApp
                </p>
                {assets
                  .filter((a) => a.storageUrl)
                  .map((a) => (
                    <Button
                      key={a.id}
                      variant="outline"
                      className="self-start"
                      render={
                        <a
                          href={assetUrl(a.storageUrl!)}
                          target="_blank"
                          rel="noopener noreferrer"
                          download
                        >
                          Download{" "}
                          {a.format === CommunicationDtoFormat.PDF
                            ? "PDF"
                            : "image"}
                        </a>
                      }
                    >
                      <Download className="size-4" />
                      Download{" "}
                      {a.format === CommunicationDtoFormat.PDF ? "PDF" : "image"}
                    </Button>
                  ))}
                <p className="text-xs text-muted-foreground">
                  Deep links cannot attach files. Download, then attach it in
                  WhatsApp alongside the pre-filled caption.
                </p>
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
