import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { btn, SiteHeader } from "@/components/brand";
import { safeNext } from "@/lib/share";
import { PILOT_LINE } from "@/lib/site";
import { getActor } from "@/server/actor";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Communicator login", robots: { index: false, follow: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  if (await getActor()) redirect(next);
  return (
    <div className="bg-grid flex min-h-dvh flex-col">
      <SiteHeader
        right={
          <Link href="/" className={`${btn.ghost} -mr-3`}>
            Verify a message
          </Link>
        }
      />
      <main className="flex flex-1 items-start justify-center px-5 py-10 sm:items-center">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-[0_12px_32px_-16px_rgba(15,23,43,0.25)] sm:p-8">
          <LoginForm returnTo={next} />
        </div>
      </main>
      <p className="px-5 pb-6 text-center text-xs text-slate-600">{PILOT_LINE}</p>
    </div>
  );
}
