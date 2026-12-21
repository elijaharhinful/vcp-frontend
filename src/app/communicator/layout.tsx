import type { Metadata } from "next";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { SiteHeader } from "@/components/brand";
import { getOrganization, listMyOffices } from "@/server/accounts";
import { requireActor } from "@/server/actor";
import { AccountMenu } from "@/components/account-menu";
import { NotificationBell } from "@/components/notification-bell";
import { NavTabs } from "./nav";

export const metadata: Metadata = { title: "Communicator", robots: { index: false, follow: false } };

export default async function CommunicatorLayout({ children }: { children: React.ReactNode }) {
  const actor = await requireActor();
  const [org, offices] = await Promise.all([
    getOrganization(actor.orgId),
    actor.memberOrgIds.length > 1 ? listMyOffices(actor) : Promise.resolve([]),
  ]);
  const runsOffices = actor.isAdmin || actor.managerOrgIds.length > 0;
  const tabs = [
    { href: "/communicator", label: "Communications" },
    ...(runsOffices
      ? [
          { href: "/communicator/admin/accounts", label: "Accounts" },
          { href: "/communicator/admin/organizations", label: "Organisations" },
        ]
      : []),
    ...(actor.isAdmin ? [{ href: "/communicator/admin/audit", label: "Audit log" }] : []),
    { href: "/communicator/profile", label: "Profile" },
  ];

  return (
    <div className="flex min-h-dvh flex-col bg-slate-50">
      <SiteHeader
        wide
        right={
          <div className="flex items-center gap-2">
            <NotificationBell />
            <AccountMenu
              name={actor.name}
              subtitle={org?.name ?? "No organisation"}
              isAdmin={actor.isAdmin}
              offices={offices.map((o) => ({ id: o.id, name: o.name }))}
              activeOrgId={actor.orgId}
              links={[
                { href: "/communicator/profile", label: "Profile and password" },
                { href: "/", label: "Verify a message" },
              ]}
            />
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
            <Link href="/communicator/profile#authenticator" className="shrink-0 font-semibold text-npp-blue underline-offset-4 hover:underline">
              Set it up now
            </Link>
          </div>
        </div>
      )}
      <div className="flex-1">{children}</div>
    </div>
  );
}
