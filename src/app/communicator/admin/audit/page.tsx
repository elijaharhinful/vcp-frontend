import type { Metadata } from "next";
import { Brush } from "@/components/brand";
import { AUDIT_ACTIONS } from "@/lib/enums";
import { dateParam, int, list, one, type RawSearchParams } from "@/lib/table-params";
import { listAudit } from "@/server/accounts";
import { requireAdmin } from "@/server/actor";
import { AuditTable } from "./audit-table";

export const metadata: Metadata = { title: "Audit log" };

export default async function AuditPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const actor = await requireAdmin();
  const sp = await searchParams;
  const data = await listAudit(actor, {
    q: one(sp, "q"),
    action: list(sp, "action", AUDIT_ACTIONS),
    from: dateParam(sp, "from"),
    to: dateParam(sp, "to", true),
    page: int(sp, "page", 1),
    pageSize: int(sp, "size", 25),
  });
  return (
    <main className="mx-auto max-w-7xl px-5 pb-16 pt-8 md:px-8 md:pt-10">
      <h1 className="text-4xl font-black uppercase leading-none tracking-tight sm:text-5xl">Audit log</h1>
      <Brush className="mt-2 w-32" />
      <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-slate-600">
        Every draft, approval, publication and revocation, and every account change. Entries cannot be edited or
        deleted.
      </p>
      <AuditTable data={data} />
    </main>
  );
}
