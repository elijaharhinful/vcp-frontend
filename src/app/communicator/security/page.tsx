import type { Metadata } from "next";
import { Brush } from "@/components/brand";
import { requireActor } from "@/server/actor";
import { TwoFactorPanel } from "./two-factor-panel";

export const metadata: Metadata = { title: "Security" };

export default async function SecurityPage() {
  const actor = await requireActor();
  return (
    <main className="mx-auto max-w-3xl px-5 pb-16 pt-8 md:px-8 md:pt-10">
      <h1 className="text-4xl font-black uppercase leading-none tracking-tight sm:text-5xl">Security</h1>
      <Brush className="mt-2 w-32" />
      <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-slate-600">
        An authenticator app (Google Authenticator, Microsoft Authenticator, Authy) adds a 6-digit code to every
        sign-in. A stolen password alone is then not enough to publish in the party&apos;s name.
      </p>
      <TwoFactorPanel enabled={actor.twoFactorEnabled} />
    </main>
  );
}
