import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Brush, btn, HandNote, SiteFooter, SiteHeader } from "@/components/brand";
import { CurrentPath } from "@/components/current-path";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="bg-grid flex-1 border-b border-slate-200">
        <div className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-24">
          <HandNote>Wrong turn</HandNote>
          <p className="mt-2 text-[120px] font-black leading-[0.8] tracking-tighter text-npp-blue sm:text-[180px]" aria-hidden="true">
            404
          </p>
          <h1 className="mt-6 text-3xl font-black uppercase leading-none tracking-tight sm:text-5xl">
            Page not found
            <span className="block text-2xl font-light normal-case italic text-npp-deep sm:text-4xl">
              but you can still check a message.
            </span>
          </h1>
          <Brush className="mt-3 w-48" />
          <p className="mt-6 max-w-md text-[15px] leading-relaxed text-slate-600">
            There is nothing at <CurrentPath className="break-all font-mono text-ink" />. If someone sent you this link
            as proof a message is genuine, be careful: real results only appear after you type the ID yourself.
          </p>
          <Link href="/" className={`${btn.primary} mt-8`}>
            Verify a message <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
