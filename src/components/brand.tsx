import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { PILOT_LINE } from "@/lib/site";
import { cn } from "@/lib/utils";

export const btn = {
  primary:
    "inline-flex items-center justify-center gap-2 rounded-md bg-npp-blue px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-white transition-colors duration-150 hover:bg-npp-blue-hover active:bg-npp-deep disabled:pointer-events-none disabled:opacity-60",
  red: "inline-flex items-center justify-center gap-2 rounded-md bg-npp-red px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-white transition-colors duration-150 hover:bg-npp-red-hover disabled:pointer-events-none disabled:opacity-60",
  outline:
    "inline-flex items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-ink transition-colors duration-150 hover:border-ink disabled:pointer-events-none disabled:opacity-60",
  ghost:
    "inline-flex items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-npp-blue transition-colors duration-150 hover:text-npp-deep",
  small:
    "inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-ink transition-colors duration-150 hover:border-ink disabled:pointer-events-none disabled:opacity-50",
};

export const inputCls =
  "w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-[15px] text-ink outline-none transition-colors duration-150 placeholder:text-slate-400 focus:border-npp-blue";

export function FlagStrip({ className = "h-1 w-12" }: { className?: string }) {
  return (
    <span className={cn("flex overflow-hidden rounded-full", className)} aria-hidden="true">
      <span className="flex-1 bg-gh-red" />
      <span className="flex-1 bg-gh-gold" />
      <span className="flex-1 bg-gh-green" />
    </span>
  );
}

/** Hand-drawn red brush stroke that sits under a heading. */
export function Brush({ className = "w-40" }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 18" preserveAspectRatio="none" className={cn("block h-3", className)} aria-hidden="true">
      <path
        d="M3 11.5C40 6.5 92 4 140 5.2c34 .8 66 2.6 95 5.4-28-.6-60-1.4-96-.6C96 11 52 13.2 6 15.8c-3 .2-5-3.6-3-4.3z"
        fill="#E40014"
      />
    </svg>
  );
}

/** Small red rotated handwritten note. Once per screen at most. */
export function HandNote({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-block -rotate-3 font-hand text-xl leading-none text-npp-red", className)}>
      {children}
    </span>
  );
}

export function Logo({ inverted = false }: { inverted?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2.5 text-left">
      <span className={cn("flex h-10 w-10 items-center justify-center rounded-md", inverted && "bg-white")}>
        <Image src="/brand/npp-logo.png" alt="" width={36} height={34} priority />
      </span>
      <span className="leading-none">
        <span className={cn("block text-[15px] font-black uppercase tracking-tight", inverted ? "text-white" : "text-ink")}>
          NPP Verify
        </span>
        <span
          className={cn(
            "mt-1 hidden text-xs font-medium uppercase tracking-[0.12em] sm:block",
            inverted ? "text-slate-300" : "text-slate-600",
          )}
        >
          Verified communications
        </span>
      </span>
    </Link>
  );
}

export function SiteHeader({ right, wide = false }: { right?: ReactNode; wide?: boolean }) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className={cn("mx-auto flex h-16 items-center", wide ? "max-w-7xl" : "max-w-6xl", "justify-between gap-4 px-5 md:px-8")}>
        <Logo />
        {right ?? (
          <Link
            href="/login"
            className="whitespace-nowrap rounded-md px-2 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-slate-600 transition-colors duration-150 hover:text-npp-blue"
          >
            <span className="sm:hidden">Log in</span>
            <span className="hidden sm:inline">Communicator login</span>
          </Link>
        )}
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-auto bg-navy text-slate-300">
      <div className="mx-auto max-w-6xl px-5 py-10 md:px-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <Logo inverted />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">
              New Patriotic Party · National Headquarters, Asylum Down, Accra, Ghana
            </p>
          </div>
          <FlagStrip className="h-1.5 w-20" />
        </div>
        <div className="mt-8 flex flex-col gap-3 border-t border-white/10 pt-5 text-xs leading-relaxed text-slate-400 md:flex-row md:justify-between">
          <div>
            <p>{PILOT_LINE}</p>
            <p className="mt-1">© {new Date().getFullYear()} New Patriotic Party. Development in Freedom.</p>
          </div>
          <Link href="/privacy" className="self-start underline-offset-4 hover:text-white hover:underline">
            Privacy notice
          </Link>
        </div>
      </div>
    </footer>
  );
}

export function PilotNote({ className = "" }: { className?: string }) {
  return <p className={cn("text-xs leading-relaxed text-slate-600", className)}>{PILOT_LINE}</p>;
}
