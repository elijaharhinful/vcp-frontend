"use client";

import { Check, Copy } from "lucide-react";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { formatDateTime } from "@/lib/share";
import { cn } from "@/lib/utils";

export function CopyButton({
  text,
  className,
  label = "Copy",
  copiedLabel = "Copied",
  icon = true,
}: {
  text: string;
  className?: string;
  label?: ReactNode;
  copiedLabel?: ReactNode;
  icon?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          setCopied(false);
        }
      }}
    >
      {icon && (copied ? <Check className="h-3.5 w-3.5 text-ok" /> : <Copy className="h-3.5 w-3.5" />)}
      <span aria-live="polite">{copied ? copiedLabel : label}</span>
    </button>
  );
}

const noSubscribe = () => () => {};

/** The time this visitor checked. Rendered in the browser so cached pages stay honest. */
export function CheckedNow({ className }: { className?: string }) {
  const now = useSyncExternalStore(
    noSubscribe,
    () => formatDateTime(new Date()),
    () => null,
  );
  return <span className={cn(className)}>{now ? `Checked ${now}` : "Checked just now"}</span>;
}
