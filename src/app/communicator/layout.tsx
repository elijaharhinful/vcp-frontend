import type { Metadata } from "next";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { SiteHeader } from "@/components/brand";
import { getOrganization } from "@/server/accounts";
import { requireActor } from "@/server/actor";
import { NavTabs, SignOutButton } from "./nav";

export const metadata: Metadata = { title: "Communicator", robots: { index: false, follow: false } };

export default async function CommunicatorLayout({ children }: { children: React.ReactNode }) {
  const actor = await requireActor();
  const org = await getOrganization(actor.orgId);
  const tabs = [
    { href: "/communicator", label: "Communications" },
    ...(actor.isAdmin
      ? [
          { href: "/communicator/admin/accounts", label: "Accounts" },
          { href: "/communicator/admin/organizations", label: "Organisations" },
          { href: "/communicator/admin/audit", label: "Audit log" },
        ]
      : []),
    { href: "/communicator/security", label: "Security" },
  ];

  return (
    <div className="flex min-h-dvh flex-col bg-slate-50">
      <SiteHeader
        wide
        right={
          <div className="flex items-center gap-3">
            <span className="hidden text-right text-sm leading-tight sm:block">
              <span className="block font-semibold text-ink">
                {actor.name}
                {actor.isAdmin && (
                  <span className="ml-1.5 rounded bg-ink px-1.5 py-0.5 align-middle text-xs font-bold uppercase tracking-[0.1em] text-white">
                    Admin
                  </span>
                )}
              </span>
              <span className="block text-xs text-slate-600">{org?.name ?? "No organisation"}</span>
            </span>
            <SignOutButton />
          </div>
        }
      />
      <div className="border-b border-slate-200 bg-white">
        <NavTabs tabs={tabs} />
      </div>
      {!actor.twoFactorEnabled && (
        <div className="border-b border-gh-gold/60 bg-warn-soft">
          <div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-3 text-sm text-ink sm:flex-row sm:items-center sm:justify-between md:px-8">
            <p className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0 text-warn" aria-hidden="true" />
              Your account has no authenticator app yet. Anyone with your password can publish in the party&apos;s name.
            </p>
            <Link href="/communicator/security" className="shrink-0 font-semibold text-npp-blue underline-offset-4 hover:underline">
              Set it up now
            </Link>
          </div>
        </div>
      )}
      <div className="flex-1">{children}</div>
    </div>
  );
}
