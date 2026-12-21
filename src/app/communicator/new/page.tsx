import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { btn } from "@/components/brand";
import { verifyHost } from "@/lib/site";
import { getOrganization } from "@/server/accounts";
import { requireActor } from "@/server/actor";
import { ComposeForm } from "../compose-form";

export const metadata: Metadata = { title: "New communication" };

export default async function NewCommunicationPage() {
  const actor = await requireActor();
  const org = await getOrganization(actor.orgId);
  return (
    <main className="mx-auto max-w-6xl px-5 pb-16 pt-6 md:px-8 md:pt-8">
      <Link href="/communicator" className={`${btn.ghost} -ml-3`}>
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Communications
      </Link>
      <h1 className="mt-3 text-3xl font-black uppercase leading-none tracking-tight sm:text-5xl">New communication</h1>
      <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-slate-600">
        Write it exactly as it should be read. After publishing, the wording is locked and the verify line is added to
        the end.
      </p>
      {org ? (
        <ComposeForm host={verifyHost()} org={org} />
      ) : (
        <p className="mt-8 rounded-lg border border-npp-red/30 bg-red-50 p-4 text-sm text-ink">
          Your account is not linked to an organisation, so you cannot issue messages. Ask an admin to fix it.
        </p>
      )}
    </main>
  );
}
