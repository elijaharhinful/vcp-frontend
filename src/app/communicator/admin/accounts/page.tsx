import type { Metadata } from "next";
import { Brush } from "@/components/brand";
import { COMMS_ROLES } from "@/lib/auth";
import { int, list, one, pick, type RawSearchParams } from "@/lib/table-params";
import { listAccounts, listOrganizations } from "@/server/accounts";
import { requireAdmin } from "@/server/actor";
import { AccountsTable } from "./accounts-table";

export const metadata: Metadata = { title: "Accounts" };

export default async function AccountsPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const actor = await requireAdmin();
  const sp = await searchParams;
  const [data, orgs] = await Promise.all([
    listAccounts(actor, {
      q: one(sp, "q"),
      orgId: one(sp, "org"),
      status: list(sp, "status", ["ACTIVE", "REVOKED"] as const),
      role: list(sp, "role", COMMS_ROLES),
      sort: pick(one(sp, "sort"), ["name", "createdAt"] as const, "createdAt"),
      dir: pick(one(sp, "dir"), ["asc", "desc"] as const, "desc"),
      page: int(sp, "page", 1),
      pageSize: int(sp, "size", 20),
    }),
    listOrganizations(),
  ]);
  return (
    <main className="mx-auto max-w-7xl px-5 pb-16 pt-8 md:px-8 md:pt-10">
      <h1 className="text-4xl font-black uppercase leading-none tracking-tight sm:text-5xl">Accounts</h1>
      <Brush className="mt-2 w-32" />
      <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-slate-600">
        Officers cannot sign up. Create each account here and give them the temporary password in person. Revoking an
        account signs it out everywhere and can also withdraw everything it published.
      </p>
      <AccountsTable
        data={data}
        selfId={actor.id}
        orgs={orgs.map((o) => ({ value: o.id, label: o.name, level: o.level }))}
      />
    </main>
  );
}
