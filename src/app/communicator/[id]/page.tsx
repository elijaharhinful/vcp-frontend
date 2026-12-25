import { ArrowLeft, Ban, Check, Clock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Brush, btn } from "@/components/brand";
import { WaText } from "@/components/wa-text";
import { CopyButton } from "@/components/client-bits";
import { StatusBadge } from "@/components/status-badge";
import { AUDIT_LABEL, FORMAT_LABEL, LEVEL_LABEL } from "@/lib/enums";
import { approvalLink, formatDateTime, shareBody, verifyLine } from "@/lib/share";
import { siteOrigin, verifyHost } from "@/lib/site";
import { ActionError, requireActor } from "@/server/actor";
import { getCommunicationDetail, listApprovers, listRequestedApprovers } from "@/server/comms";
import { ComposeForm } from "../compose-form";
import { ApproveButton, AskForApproval, DeleteDraftButton, PublishButton, PublishedActions, RevokeButton } from "./detail-actions";

export const metadata: Metadata = { title: "Communication" };

export default async function CommunicationPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireActor();
  const { id } = await params;
  let detail: Awaited<ReturnType<typeof getCommunicationDetail>>;
  try {
    detail = await getCommunicationDetail(id, actor);
  } catch (e) {
    if (e instanceof ActionError) notFound();
    throw e;
  }
  const { comm, org, authorName, assets, history } = detail;
  const host = verifyHost();
  // Built fresh, not read from the stored copy, so older messages also get the link.
  const text = shareBody(comm.canonicalContent, comm.id, host);
  // Loading the page already checked this officer may see it; anyone but the author may approve.
  const canApprove = comm.authorId !== actor.id;
  const isAuthorOrg = actor.isAdmin || comm.orgId === actor.orgId;

  return (
    <main className="mx-auto max-w-6xl px-5 pb-16 pt-6 md:px-8 md:pt-8">
      <Link href="/communicator" className={`${btn.ghost} -ml-3`}>
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Communications
      </Link>

      {comm.status === "DRAFT" && isAuthorOrg ? (
        <>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <StatusBadge status="DRAFT" />
            <span className="font-mono text-sm text-slate-600">{comm.id}</span>
          </div>
          <h1 className="mt-3 text-3xl font-black uppercase leading-none tracking-tight sm:text-5xl">Edit draft</h1>
          <ComposeForm
            host={host}
            org={org}
            initial={{ id: comm.id, title: comm.title, format: comm.format, content: comm.canonicalContent }}
          />
          <DeleteDraftButton id={comm.id} />
        </>
      ) : (
        <div className="mt-3 grid grid-cols-1 gap-8 lg:grid-cols-[1fr_1.05fr] lg:gap-14">
          <div>
            {comm.status === "PUBLISHED" ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-ok-soft px-2.5 py-1 text-xs font-semibold text-ok">
                <Check className="h-3.5 w-3.5" aria-hidden="true" /> Published {formatDateTime(comm.publishedAt)}
              </span>
            ) : (
              <StatusBadge status={comm.status} />
            )}
            <h1 className="mt-4 text-4xl font-black uppercase leading-[0.95] tracking-tight sm:text-5xl">
              {comm.status === "PUBLISHED"
                ? "Ready to share"
                : comm.status === "PENDING_APPROVAL"
                  ? "Waiting for approval"
                  : comm.status === "APPROVED"
                    ? "Approved"
                    : "Revoked"}
            </h1>
            <Brush className="mt-2 w-40" />
            <p className="mt-5 text-[15px] leading-relaxed text-slate-600">
              {comm.status === "PUBLISHED" &&
                "Anyone can now check this ID. Share the text exactly as shown, including the ID and link at the end."}
              {comm.status === "PENDING_APPROVAL" &&
                (canApprove
                  ? "Read it word for word. Approving lets the author publish it under the party's name."
                  : "A second officer must approve it before it can be published.")}
              {comm.status === "APPROVED" && "Approved and ready. Publishing locks the wording and issues the verify ID."}
              {comm.status === "REVOKED" &&
                "This message has been withdrawn. Its result page now tells everyone not to act on it."}
            </p>

            {(comm.status === "PUBLISHED" || comm.status === "REVOKED") && (
              <div className="mt-6 rounded-lg border border-slate-200 bg-white px-4 py-3">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-600">Verify ID</p>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                  <p className="font-mono text-3xl font-semibold tracking-[0.06em] text-ink">{comm.id}</p>
                  <CopyButton text={comm.id} className={btn.small} label="Copy ID" />
                </div>
              </div>
            )}

            <div className="mt-6">
              {comm.status === "PUBLISHED" && (
                <PublishedActions
                  id={comm.id}
                  text={text}
                  hasImage={assets.some((a) => a.format === "IMAGE")}
                  hasPdf={assets.some((a) => a.format === "PDF")}
                />
              )}
              {comm.status === "PENDING_APPROVAL" && canApprove && <ApproveButton id={comm.id} />}
              {comm.status === "PENDING_APPROVAL" && !canApprove && isAuthorOrg && (
                <AskForApproval
                  id={comm.id}
                  link={approvalLink(siteOrigin(), comm.id)}
                  title={comm.title}
                  approvers={await listApprovers(comm)}
                  requested={(await listRequestedApprovers(comm.id)).map((r) => r.id)}
                />
              )}
              {comm.status === "APPROVED" && isAuthorOrg && <PublishButton id={comm.id} />}
              {(comm.status === "PENDING_APPROVAL" || comm.status === "APPROVED") && isAuthorOrg && (
                <DeleteDraftButton id={comm.id} label="Delete, it was never published" />
              )}
            </div>

            <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-4 rounded-lg border border-slate-200 bg-white p-4 text-sm">
              <Fact label="Title" value={comm.title} wide />
              <Fact label="Format" value={FORMAT_LABEL[comm.format]} />
              <Fact label="Author" value={authorName} />
              <Fact label="Issued by" value={`${org.name} (${LEVEL_LABEL[org.level]})`} wide />
              <Fact label="Scope" value={org.jurisdictionLabel} wide />
              <Fact label="Created" value={formatDateTime(comm.createdAt)} />
              <Fact label="Published" value={formatDateTime(comm.publishedAt) || "Not yet"} />
              {comm.contentHash && <Fact label="SHA-256 of wording" value={comm.contentHash} wide mono />}
            </dl>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-600">
              {comm.status === "PUBLISHED" || comm.status === "REVOKED" ? "Final text" : "Wording"}
            </p>
            <div className="mt-3 rounded-xl bg-[#EFEAE2] p-4 sm:p-5">
              <div
                className={`ml-auto max-w-md whitespace-pre-wrap [overflow-wrap:anywhere] rounded-lg rounded-tr-none bg-[#D9FDD3] px-3.5 py-3 text-[14px] leading-relaxed text-[#111B21] shadow-sm ${
                  comm.status === "REVOKED" ? "opacity-70" : ""
                }`}
              >
                <WaText text={comm.canonicalContent} />
                {"\n"}
                <span className="font-semibold">
                  {verifyLine(
                    comm.status === "PUBLISHED" || comm.status === "REVOKED" ? comm.id : "············",
                    host,
                  )}
                </span>
              </div>
            </div>
            {comm.status === "PUBLISHED" && <RevokeButton id={comm.id} />}
            {comm.status === "REVOKED" && (
              <p className="mt-4 inline-flex items-center gap-2 text-sm text-slate-600">
                <Ban className="h-4 w-4 text-npp-red" aria-hidden="true" /> Revoked. This cannot be undone.
              </p>
            )}

            <section className="mt-10" aria-labelledby="history">
              <h2 id="history" className="text-lg font-black uppercase tracking-tight">
                History
              </h2>
              <ol className="mt-4 space-y-4 border-l border-slate-200 pl-5">
                {history.map((h) => {
                  const reason = typeof h.metadata?.reason === "string" ? h.metadata.reason : null;
                  return (
                    <li key={h.id} className="relative">
                      <span className="absolute -left-[25px] top-1 flex h-2.5 w-2.5 rounded-full bg-npp-blue ring-4 ring-slate-50" aria-hidden="true" />
                      <p className="text-[14px] text-ink">
                        <span className="font-semibold">{AUDIT_LABEL[h.action]}</span> by {h.actorName ?? "System"}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 text-[12px] text-slate-600">
                        <Clock className="h-3 w-3" aria-hidden="true" /> {formatDateTime(h.timestamp)}
                      </p>
                      {reason && <p className="mt-1 text-[13px] text-slate-700">&ldquo;{reason}&rdquo;</p>}
                    </li>
                  );
                })}
              </ol>
            </section>
          </div>
        </div>
      )}
    </main>
  );
}

function Fact({ label, value, wide, mono }: { label: string; value: string; wide?: boolean; mono?: boolean }) {
  return (
    <div className={wide ? "col-span-2" : undefined}>
      <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-600">{label}</dt>
      <dd className={`mt-0.5 break-words text-ink ${mono ? "font-mono text-[12px]" : ""}`}>{value}</dd>
    </div>
  );
}
