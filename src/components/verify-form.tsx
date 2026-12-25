"use client";

import { ArrowRight, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { btn, HandNote } from "@/components/brand";
import { cn } from "@/lib/utils";

// Accepts the bare ID, a pasted verify link, or the whole ending of a message.
// Only the ID is taken from a link, so a link to a fake site is still checked here.
export function cleanId(raw: string): string {
  const link = raw.match(/\/verify\/([A-Za-z0-9]{12})(?![A-Za-z0-9])/);
  if (link) return link[1];
  return raw
    .replace(/^\s*verify:\s*/i, "")
    .split(/[\s·]/)[0]
    .replace(/[^A-Za-z0-9]/g, "");
}

export function VerifyForm({ initial = "", note = true }: { initial?: string; note?: boolean }) {
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const [touched, setTouched] = useState(false);
  const [pending, startTransition] = useTransition();
  const id = cleanId(value);
  const invalid = touched && id.length !== 12;

  return (
    <form
      className="relative rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_0_rgba(15,23,43,0.04),0_12px_32px_-16px_rgba(15,23,43,0.25)] sm:p-6"
      onSubmit={(e) => {
        e.preventDefault();
        setTouched(true);
        if (id.length === 12) startTransition(() => router.push(`/verify/${id}`));
      }}
    >
      {note && <HandNote className="absolute -top-4 right-4 bg-white px-1">Check before you forward!</HandNote>}
      <label htmlFor="vid" className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-600">
        Verification ID
      </label>
      <input
        id="vid"
        name="id"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={() => value && setTouched(true)}
        placeholder="e.g. 6XJQ6qsiVRxm"
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        maxLength={300}
        aria-invalid={invalid}
        aria-describedby="vid-help"
        className={cn(
          "mt-2 w-full rounded-md border-2 bg-white px-3 py-4 font-mono text-xl tracking-[0.04em] sm:px-4 sm:text-2xl sm:tracking-[0.08em] text-ink outline-none transition-colors duration-150 placeholder:text-slate-300 focus:border-npp-blue",
          invalid ? "border-npp-red" : "border-slate-300",
        )}
      />
      {invalid ? (
        <p id="vid-help" role="alert" className="mt-2 text-sm font-medium text-npp-red">
          An ID is exactly 12 letters and numbers. Look for &ldquo;Verify:&rdquo; at the end of the message.
        </p>
      ) : (
        <p id="vid-help" className="mt-2 text-sm text-slate-600">
          Capitals matter. You can also paste the whole link.
        </p>
      )}
      <button type="submit" disabled={pending} className={cn(btn.primary, "mt-5 w-full py-4 text-[13px]")}>
        {pending && <Loader2 className="h-4 w-4 animate-spin" />}
        {pending ? "Checking" : "Verify message"}
        {!pending && <ArrowRight className="h-4 w-4" />}
      </button>
    </form>
  );
}
