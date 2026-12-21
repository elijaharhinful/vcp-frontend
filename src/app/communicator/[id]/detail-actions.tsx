"use client";

import { Check, Copy, FileDown, ImageDown, Loader2, MessageCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { btn, inputCls } from "@/components/brand";
import { whatsappUrl } from "@/lib/share";
import { approveAction, publishAction, revokeAction, type ActionResult } from "../actions";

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
        <div className="grid grid-cols-2 gap-3">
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
