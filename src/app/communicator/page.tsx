import { Plus } from "lucide-react";
import Link from "next/link";
import { Brush, btn } from "@/components/brand";
import { COMM_FORMATS, COMM_STATUSES } from "@/lib/enums";
import { verifyHost } from "@/lib/site";
import { dateParam, int, list, one, pick, type RawSearchParams } from "@/lib/table-params";
import { getOrganization, listOrganizations } from "@/server/accounts";
import { requireActor } from "@/server/actor";
import { listCommunications, SORTABLE } from "@/server/comms";
import { CommsTable } from "./comms-table";

export default async function DashboardPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const actor = await requireActor();
  const sp = await searchParams;
  const params = {
    q: one(sp, "q"),
    status: list(sp, "status", COMM_STATUSES),
    format: list(sp, "format", COMM_FORMATS),
    orgId: one(sp, "org"),
    from: dateParam(sp, "from"),
    to: dateParam(sp, "to", true),
    sort: pick(one(sp, "sort"), SORTABLE, "createdAt"),
    dir: pick(one(sp, "dir"), ["asc", "desc"] as const, "desc"),
    page: int(sp, "page", 1),
    pageSize: int(sp, "size", 20),
  };
  const [data, orgs, org] = await Promise.all([
    listCommunications(actor, params),
    actor.isAdmin ? listOrganizations() : Promise.resolve([]),
    getOrganization(actor.orgId),
  ]);
  const totalAll = Object.values(data.statusCounts).reduce((a, b) => a + (b ?? 0), 0);

  return (
    <main className="mx-auto max-w-7xl px-5 pb-16 pt-8 md:px-8 md:pt-10">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-slate-600">{actor.isAdmin ? "All organisations" : org?.name}</p>
          <h1 className="mt-1 text-4xl font-black uppercase leading-none tracking-tight sm:text-5xl">Communications</h1>
          <Brush className="mt-2 w-40" />
        </div>
        <Link href="/communicator/new" className={btn.primary}>
          <Plus className="h-4 w-4" aria-hidden="true" /> New communication
        </Link>
      </div>

      <CommsTable
        data={{ ...data, totalAll }}
        isAdmin={actor.isAdmin}
        orgs={orgs.map((o) => ({ value: o.id, label: o.name }))}
        host={verifyHost()}
      />
    </main>
  );
}
