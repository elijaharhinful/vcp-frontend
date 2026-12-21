"use client";

import { Check, Copy, FileDown, ImageDown, Loader2, MessageCircle, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { btn, inputCls } from "@/components/brand";
import { whatsappUrl } from "@/lib/share";
import {
  approveAction,
  deleteDraftAction,
  publishAction,
  requestApproversAction,
  revokeAction,
  type ActionResult,
} from "../actions";

function useAction() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const runIt = (fn: () => Promise<ActionResult>) =>
    start(async () => {
      setError(null);
      const res = await fn();
      if (!res.ok) setError(res.error);
      else router.refresh();
    });
  return { pending, error, runIt };
}

function ErrorLine({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <p role="alert" className="mt-3 text-sm font-medium text-npp-red">
      {error}
    </p>
  );
}

export function ApproveButton({ id }: { id: string }) {
  const a = useAction();
  return (
    <div>
      <button type="button" disabled={a.pending} onClick={() => a.runIt(() => approveAction(id))} className={btn.primary}>
        {a.pending && <Loader2 className="h-4 w-4 animate-spin" />} Approve
      </button>
      <ErrorLine error={a.error} />
    </div>
  );
}

export function PublishButton({ id }: { id: string }) {
  const a = useAction();
  return (
    <div>
      <button
        type="button"
        disabled={a.pending}
        onClick={() => {
          if (confirm("Publish now? The wording is locked once published.")) a.runIt(() => publishAction(id));
        }}
        className={btn.primary}
      >
        {a.pending && <Loader2 className="h-4 w-4 animate-spin" />} {a.pending ? "Publishing" : "Publish now"}
      </button>
      <ErrorLine error={a.error} />
    </div>
  );
}

export function PublishedActions({
  id,
  text,
  hasImage,
  hasPdf,
}: {
  id: string;
  text: string;
  hasImage: boolean;
  hasPdf: boolean;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-col gap-3">
      <a
        href={whatsappUrl(text)}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center justify-center gap-2 rounded-md bg-wa px-5 py-4 text-[13px] font-semibold uppercase tracking-[0.16em] text-white transition-colors duration-150 hover:bg-wa-hover"
      >
        <MessageCircle className="h-4 w-4" aria-hidden="true" /> Share to WhatsApp
      </a>
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
        className={btn.outline}
      >
        {copied ? <Check className="h-4 w-4 text-ok" /> : <Copy className="h-4 w-4" />}
        <span aria-live="polite">{copied ? "Text copied" : "Copy text"}</span>
      </button>
      {(hasImage || hasPdf) && (
        <div className={`grid gap-3 ${hasImage && hasPdf ? "grid-cols-2" : "grid-cols-1"}`}>
          {hasImage && (
            <a href={`/communicator/${id}/download/image`} className={btn.outline}>
              <ImageDown className="h-4 w-4" aria-hidden="true" /> Image
            </a>
          )}
          {hasPdf && (
            <a href={`/communicator/${id}/download/pdf`} className={btn.outline}>
              <FileDown className="h-4 w-4" aria-hidden="true" /> PDF
            </a>
          )}
        </div>
      )}
    </div>
  );
}

type Approver = { id: string; name: string; role: string | null; commsRole: string | null; orgId: string | null; orgName: string | null };

/**
 * The author picks who should approve. Picked people see it first in their
 * bell, marked "Asked you"; anyone else allowed can still approve. The link
 * lets the author chase it on WhatsApp; it grants nothing by itself.
 */
export function AskForApproval({
  id,
  link,
  title,
  approvers,
  requested,
}: {
  id: string;
  link: string;
  title: string;
  approvers: Approver[];
  requested: string[];
}) {
  const a = useAction();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState(false);
  const [sent, setSent] = useState<number | null>(null);
  const asked = new Set(requested);
  const message = `Please review and approve "${title}" on NPP Verify. Sign in and it opens the message:\n${link}`;
  const roleOf = (p: Approver) =>
    p.role === "admin" ? "Admin" : p.commsRole === "HQ" ? "HQ" : (p.orgName ?? "Officer");

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <p className="text-sm font-semibold text-ink">Ask someone to approve it</p>
      <p className="mt-1 text-sm leading-relaxed text-slate-600">
        The people you pick get it at the top of their notifications. Anyone else listed can still approve it.
      </p>
      {approvers.length === 0 ? (
        <p className="mt-3 text-sm font-medium text-npp-red">Nobody can approve this yet. Ask an admin to add a second officer.</p>
      ) : (
        <ul className="mt-3 max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-md border border-slate-200">
          {approvers.map((p) => {
            const already = asked.has(p.id);
            return (
              <li key={p.id}>
                <label className={`flex items-center gap-3 px-3 py-2.5 text-sm ${already ? "text-slate-500" : "cursor-pointer hover:bg-slate-50"}`}>
                  <input
                    type="checkbox"
                    disabled={already}
                    checked={already || picked.has(p.id)}
                    onChange={(e) =>
                      setPicked((s) => {
                        const n = new Set(s);
                        if (e.target.checked) n.add(p.id);
                        else n.delete(p.id);
                        return n;
                      })
                    }
                    className="h-4 w-4 shrink-0 accent-npp-blue"
                  />
                  <span className="min-w-0 flex-1 truncate font-medium text-ink">{p.name}</span>
                  <span className="shrink-0 truncate text-xs text-slate-500">{already ? "Asked" : roleOf(p)}</span>
                </label>
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={a.pending || picked.size === 0}
          onClick={() =>
            a.runIt(async () => {
              const res = await requestApproversAction(id, [...picked]);
              if (res.ok) {
                setSent(res.data);
                setPicked(new Set());
              }
              return res.ok ? { ok: true, data: null } : res;
            })
          }
          className={btn.primary}
        >
          {a.pending && <Loader2 className="h-4 w-4 animate-spin" />}
          {picked.size > 1 ? `Notify ${picked.size} people` : "Notify"}
        </button>
        {sent !== null && (
          <span className="inline-flex items-center gap-1.5 text-sm text-ok" aria-live="polite">
            <Check className="h-4 w-4" aria-hidden="true" /> {sent === 1 ? "Notified" : `${sent} notified`}
          </span>
        )}
      </div>
      <ErrorLine error={a.error} />

      <div className="mt-4 border-t border-slate-200 pt-4">
        <p className="text-sm text-slate-600">Or chase it outside the app. They still sign in to approve.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <a
            href={whatsappUrl(message)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-md bg-wa px-4 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-white transition-colors duration-150 hover:bg-wa-hover"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" /> Ask on WhatsApp
          </a>
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(link);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
            className={btn.outline}
          >
            {copied ? <Check className="h-4 w-4 text-ok" /> : <Copy className="h-4 w-4" />}
            <span aria-live="polite">{copied ? "Link copied" : "Copy link"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
export function RevokeButton({ id }: { id: string }) {
  const a = useAction();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-4 text-sm font-medium text-npp-red underline-offset-4 hover:underline"
      >
        Revoke this communication
      </button>
    );
  }
  return (
    <form
      className="mt-4 rounded-lg border border-npp-red/40 bg-red-50 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        a.runIt(() => revokeAction(id, reason));
      }}
    >
      <label htmlFor="reason" className="text-sm font-semibold text-ink">
        Why is it withdrawn? This shows on the public result page.
      </label>
      <textarea
        id="reason"
        required
        minLength={5}
        maxLength={300}
        rows={3}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="e.g. Date changed. See the new notice from the constituency secretariat."
        className={`${inputCls} mt-2`}
      />
      <ErrorLine error={a.error} />
      <div className="mt-3 flex gap-3">
        <button type="submit" disabled={a.pending} className={btn.red}>
          {a.pending && <Loader2 className="h-4 w-4 animate-spin" />} Revoke
        </button>
        <button type="button" onClick={() => setOpen(false)} className={btn.outline}>
          Cancel
        </button>
      </div>
    </form>
  );
}

/** Never-published messages can go for good; published ones are revoked instead. */
export function DeleteDraftButton({ id, label = "Delete draft" }: { id: string; label?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="mt-6 border-t border-slate-200 pt-4">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!confirm("Delete it for good? It was never published, so no one outside has seen it.")) return;
          setError(null);
          start(async () => {
            const res = await deleteDraftAction(id);
            if (!res.ok) return setError(res.error);
            router.push("/communicator");
            router.refresh();
          });
        }}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-npp-red underline-offset-4 hover:underline disabled:opacity-60"
      >
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" aria-hidden="true" />} {label}
      </button>
      <ErrorLine error={error} />
    </div>
  );
}