"use client";

import { Download } from "lucide-react";
import Link from "next/link";
import { DateRangeFilter, FacetFilter, Pagination, ResetFilters, SearchBox, ViewOptions } from "@/components/data-table/controls";
import { DataTable, downloadCsv, useTablePrefs, type Column } from "@/components/data-table/data-table";
import { useTableUrl } from "@/components/data-table/use-table-url";
import { AUDIT_ACTIONS, AUDIT_LABEL, type AuditAction } from "@/lib/enums";
import { formatDateTime } from "@/lib/share";
import { cn } from "@/lib/utils";
import type { listAudit } from "@/server/accounts";

type Data = Awaited<ReturnType<typeof listAudit>>;
type Row = Data["rows"][number];

const TONE: Record<AuditAction, string> = {
  DRAFTED: "bg-slate-100 text-slate-700",
  SUBMITTED: "bg-warn-soft text-warn",
  APPROVED: "bg-blue-50 text-npp-deep",
  PUBLISHED: "bg-ok-soft text-ok",
  REVOKED: "bg-red-50 text-npp-red",
  ACCOUNT_CREATED: "bg-slate-100 text-ink",
  ACCOUNT_DISABLED: "bg-red-50 text-npp-red",
  ACCOUNT_RESTORED: "bg-ok-soft text-ok",
  PASSWORD_RESET: "bg-warn-soft text-ink",
  ORG_CREATED: "bg-slate-100 text-ink",
  ORG_UPDATED: "bg-slate-100 text-ink",
  MEMBERSHIP_CHANGED: "bg-slate-100 text-ink",
  DRAFT_DELETED: "bg-slate-100 text-ink",
};

function details(m: Record<string, unknown> | null): string {
  if (!m) return "";
  const parts: string[] = [];
  if (typeof m.reason === "string" && m.reason) parts.push(`Reason: ${m.reason}`);
  if (typeof m.format === "string") parts.push(`Format: ${m.format}`);
  if (typeof m.communicationsFlagged === "number") parts.push(`${m.communicationsFlagged} messages withdrawn`);
  if (typeof m.contentHash === "string") parts.push(`Hash ${m.contentHash.slice(0, 12)}…`);
  return parts.join(" · ");
}

export function AuditTable({ data }: { data: Data }) {
  const url = useTableUrl();
  const columns: Column<Row>[] = [
    {
      id: "time",
      header: "Time",
      hideable: false,
      cell: (r) => <span className="whitespace-nowrap tabular-nums text-slate-700">{formatDateTime(r.timestamp)}</span>,
    },
    {
      id: "action",
      header: "Action",
      cell: (r) => (
        <span className={cn("whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold", TONE[r.action])}>
          {AUDIT_LABEL[r.action]}
        </span>
      ),
    },
    { id: "actor", header: "By", cell: (r) => <span className="whitespace-nowrap">{r.actorName ?? "System"}</span> },
    {
      id: "comm",
      header: "Communication",
      cell: (r) =>
        r.communicationId ? (
          <Link href={`/communicator/${r.communicationId}`} className="font-mono text-[13px] text-npp-blue hover:underline">
            {r.communicationId}
          </Link>
        ) : (
          <span className="text-slate-400">None</span>
        ),
    },
    { id: "details", header: "Details", className: "min-w-[240px] text-[13px] text-slate-700", cell: (r) => details(r.metadata) },
  ];
  const prefs = useTablePrefs("audit", columns);

  return (
    <div className="mt-8 overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-col gap-3 border-b border-slate-200 p-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <SearchBox url={url} placeholder="Search ID or officer name" />
          <FacetFilter url={url} param="action" title="Action" options={AUDIT_ACTIONS.map((a) => ({ value: a, label: AUDIT_LABEL[a] }))} />
          <DateRangeFilter url={url} title="Date" />
          <ResetFilters url={url} params={["q", "action", "from", "to"]} />
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                "audit-log.csv",
                ["Time", "Action", "By", "Communication", "Details"],
                data.rows.map((r) => [formatDateTime(r.timestamp), AUDIT_LABEL[r.action], r.actorName ?? "System", r.communicationId, details(r.metadata)]),
              )
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-[13px] font-medium text-slate-700 hover:border-slate-400 hover:text-ink"
          >
            <Download className="h-4 w-4" aria-hidden="true" /> Export page
          </button>
          <ViewOptions columns={columns} {...prefs} />
        </div>
      </div>
      <DataTable
        caption="Audit log"
        rows={data.rows}
        columns={columns}
        rowKey={(r) => r.id}
        hidden={prefs.hidden}
        dense={prefs.dense}
        pending={url.pending}
        empty={<p className="text-[15px] font-semibold text-ink">No entries match.</p>}
      />
      <Pagination url={url} page={data.page} pageCount={data.pageCount} pageSize={data.pageSize} total={data.total} sizes={[25, 50, 100]} />
    </div>
  );
}
