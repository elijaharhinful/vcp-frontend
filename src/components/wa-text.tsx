import { Fragment } from "react";
import { parseMessage, type Span } from "@/lib/wa-format";
import { cn } from "@/lib/utils";

function Spans({ spans }: { spans: Span[] }) {
  return (
    <>
      {spans.map((s, i) => {
        let node: React.ReactNode = s.text;
        if (s.mono) node = <code className="rounded bg-black/[0.06] px-1 font-mono text-[0.92em]">{node}</code>;
        if (s.strike) node = <s>{node}</s>;
        if (s.italic) node = <em>{node}</em>;
        if (s.bold) node = <strong className="font-bold">{node}</strong>;
        return <Fragment key={i}>{node}</Fragment>;
      })}
    </>
  );
}

/**
 * Shows a message the way WhatsApp shows it: *bold*, _italic_, ~strike~,
 * monospace, lists and quotes. The stored text keeps the markers.
 */
export function WaText({ text, className }: { text: string; className?: string }) {
  const blocks = parseMessage(text);
  return (
    <div className={cn("break-words", className)}>
      {blocks.map((b, i) => {
        switch (b.kind) {
          case "blank":
            return <div key={i} className="h-[1lh]" aria-hidden="true" />;
          case "code":
            return (
              <pre key={i} className="whitespace-pre-wrap font-mono text-[0.92em]">
                {b.text}
              </pre>
            );
          case "bullet":
            return (
              <div key={i} className="flex gap-2 whitespace-pre-wrap">
                <span aria-hidden="true">•</span>
                <span className="min-w-0 flex-1">
                  <Spans spans={b.spans} />
                </span>
              </div>
            );
          case "number":
            return (
              <div key={i} className="flex gap-2 whitespace-pre-wrap">
                <span className="tabular-nums">{b.n}.</span>
                <span className="min-w-0 flex-1">
                  <Spans spans={b.spans} />
                </span>
              </div>
            );
          case "quote":
            return (
              <div key={i} className="whitespace-pre-wrap border-l-[3px] border-current/30 pl-2.5 opacity-80">
                <Spans spans={b.spans} />
              </div>
            );
          default:
            return (
              <div key={i} className="whitespace-pre-wrap">
                <Spans spans={b.spans} />
              </div>
            );
        }
      })}
    </div>
  );
}
