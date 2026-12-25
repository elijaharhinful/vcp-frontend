"use client";

import { FileText, ImageIcon, Loader2, Type } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { btn, HandNote, inputCls } from "@/components/brand";
import type { CommFormat } from "@/lib/enums";
import { cn } from "@/lib/utils";
import { composeAction } from "./actions";
import { FormatPreview } from "./format-preview";
import { MessageEditor } from "./message-editor";

const FORMATS: { id: CommFormat; label: string; hint: string; Icon: typeof Type }[] = [
  { id: "TEXT", label: "Text", hint: "WhatsApp message", Icon: Type },
  { id: "IMAGE", label: "Image flyer", hint: "Square image with QR", Icon: ImageIcon },
  { id: "PDF", label: "PDF letter", hint: "A4 release with QR", Icon: FileText },
];

export function ComposeForm({
  host,
  org,
  initial,
}: {
  host: string;
  org: { name: string; jurisdictionLabel: string; approvalRequired: boolean };
  initial?: { id: string; title: string; format: CommFormat; content: string };
}) {
  const router = useRouter();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [format, setFormat] = useState<CommFormat>(initial?.format ?? "TEXT");
  const [content, setContent] = useState(initial?.content ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [doing, setDoing] = useState<"save" | "submit" | "publish" | null>(null);
  const mainAction = org.approvalRequired ? "submit" : "publish";

  const go = (then: "save" | "submit" | "publish") => {
    setError(null);
    setDoing(then);
    startTransition(async () => {
      const res = await composeAction({ id: initial?.id, title, format, content, then });
      if (!res.ok) {
        setError(res.error);
        setDoing(null);
        return;
      }
      router.push(`/communicator/${res.data}`);
    });
  };

  return (
    <div className="mt-8 grid gap-8 lg:grid-cols-[1.2fr_1fr]">
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (mainAction === "publish" && !confirm("Publish now? The wording is locked once published.")) return;
          go(mainAction);
        }}
      >
        <Field label="Internal title" hint="Only communicators see this." htmlFor="title">
          <input
            id="title"
            required
            maxLength={140}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Polling station elections moved to 28 March"
            className={inputCls}
          />
        </Field>

        <fieldset>
          <legend className="text-sm font-medium text-ink">Format</legend>
          <div className="mt-1.5 grid grid-cols-3 gap-2">
            {FORMATS.map((f) => (
              <label
                key={f.id}
                className={cn(
                  "flex cursor-pointer flex-col gap-1 rounded-md border bg-white px-3 py-2.5 transition-colors duration-150",
                  format === f.id ? "border-npp-blue ring-1 ring-npp-blue" : "border-slate-300 hover:border-slate-400",
                )}
              >
                <input
                  type="radio"
                  name="format"
                  value={f.id}
                  checked={format === f.id}
                  onChange={() => setFormat(f.id)}
                  className="sr-only"
                />
                <span className="flex items-center gap-1.5 text-[14px] font-semibold text-ink">
                  <f.Icon className="h-4 w-4 text-slate-500" aria-hidden="true" /> {f.label}
                </span>
                <span className="text-[12px] text-slate-600">{f.hint}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Issued by">
            <p className="rounded-md border border-slate-200 bg-slate-100 px-3 py-2.5 text-[15px] text-ink">{org.name}</p>
          </Field>
          <Field label="Scope">
            <p className="rounded-md border border-slate-200 bg-slate-100 px-3 py-2.5 text-[15px] text-ink">
              {org.jurisdictionLabel}
            </p>
          </Field>
        </div>

        <Field
          label="Message"
          htmlFor="content"
          hint={`${content.length.toLocaleString()} / 4,000${format === "IMAGE" && content.length > 600 ? " · long for a flyer" : ""}`}
        >
          <MessageEditor
            id="content"
            maxLength={4000}
            value={content}
            onChange={setContent}
            placeholder="Write it exactly as it should be read."
          />
        </Field>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-sm leading-relaxed text-slate-600">
            {org.approvalRequired ? (
              <>
                <span className="font-semibold text-ink">{org.name}</span> needs a second officer to approve before
                anything is published. You cannot approve your own draft.
              </>
            ) : (
              <>
                Publishing makes this verifiable immediately under{" "}
                <span className="font-semibold text-ink">{org.name}</span>. The wording is then locked.
              </>
            )}
          </p>
          {error && (
            <p role="alert" className="mt-3 text-sm font-medium text-npp-red">
              {error}
            </p>
          )}
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <button type="submit" disabled={pending} className={btn.primary}>
              {pending && doing === mainAction && <Loader2 className="h-4 w-4 animate-spin" />}
              {mainAction === "submit" ? "Send for approval" : pending && doing === "publish" ? "Publishing" : "Publish now"}
            </button>
            <button type="button" disabled={pending} onClick={() => go("save")} className={btn.outline}>
              {pending && doing === "save" && <Loader2 className="h-4 w-4 animate-spin" />}
              Save draft
            </button>
          </div>
        </div>
      </form>

      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="flex items-baseline justify-between">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-600">As it will appear</p>
          <HandNote className="text-lg">ID added on publish</HandNote>
        </div>
        <div className="mt-3">
          <FormatPreview
            format={format}
            content={content}
            host={host}
            issuer={org.name}
            jurisdiction={org.jurisdictionLabel}
          />
        </div>
        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          {format === "TEXT"
            ? "Sent from your own WhatsApp as a text message. The ID and a tap-to-check link go at the end."
            : format === "IMAGE"
              ? "A square image for WhatsApp. The ID sits at the top, at the bottom and inside the QR code, so cropping one edge does not remove it. You also get the same wording as an A4 PDF."
              : "An A4 letter on party letterhead. Long messages carry on to a second page; the verify line and QR code close the last page. You also get a square image of it for WhatsApp."}
        </p>
      </aside>
    </div>
  );
}

function Field({
  label,
  hint,
  htmlFor,
  children,
}: {
  label: string;
  hint?: string;
  htmlFor?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={htmlFor} className="text-sm font-medium text-ink">
          {label}
        </label>
        {hint && <span className="text-xs text-slate-600">{hint}</span>}
      </div>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}
