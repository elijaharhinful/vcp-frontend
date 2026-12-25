"use client";

import {
  Copy,
  Download,
  ExternalLink,
  FileText,
  ImageIcon,
  MessageCircle,
  MoreHorizontal,
  Plus,
  Type,
  X,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { btn } from "@/components/brand";
import {
  DateRangeFilter,
  FacetFilter,
  Pagination,
  ResetFilters,
  SearchBox,
  SortHeader,
  ViewOptions,
} from "@/components/data-table/controls";
import { DataTable, downloadCsv, useTablePrefs, type Column } from "@/components/data-table/data-table";
import { Popover } from "@/components/data-table/popover";
import { useTableUrl } from "@/components/data-table/use-table-url";
import { StatusBadge, STATUS_META } from "@/components/status-badge";
import { COMM_STATUSES, FORMAT_LABEL, LEVEL_LABEL, type CommStatus } from "@/lib/enums";
import { formatDateTime, formatShortDate, verifyLine, whatsappUrl } from "@/lib/share";
import { cn } from "@/lib/utils";
import { plainText } from "@/lib/wa-format";
import type { CommunicationRow } from "@/server/comms";

type Data = {
  rows: CommunicationRow[];
  total: number;
  totalAll: number;
  page: number;
  pageSize: number;
  pageCount: number;
  statusCounts: Partial<Record<CommStatus, number>>;
};

const FORMAT_ICON = { TEXT: Type, IMAGE: ImageIcon, PDF: FileText } as const;

const TABS: { id: CommStatus | "ALL"; label: string }[] = [
  { id: "ALL", label: "All" },
  { id: "DRAFT", label: "Drafts" },
  { id: "PENDING_APPROVAL", label: "Pending approval" },
  { id: "APPROVED", label: "Approved" },
  { id: "PUBLISHED", label: "Published" },
  { id: "REVOKED", label: "Revoked" },
];

export function CommsTable({
  data,
  isAdmin,
  orgs,
  host,
}: {
  data: Data;
  isAdmin: boolean;
  orgs: { value: string; label: string }[];
  host: string;
}) {
  const url = useTableUrl();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const statusSel = url.getList("status");
  const activeTab = statusSel.length === 1 ? statusSel[0] : statusSel.length === 0 ? "ALL" : null;

  const columns: Column<CommunicationRow>[] = [
    {
      id: "id",
      header: "ID",
      head: <SortHeader url={url} id="id">ID</SortHeader>,
      cell: (r) => (
        <span className="group/id inline-flex items-center gap-1">
          <span className="font-mono text-[13px] text-slate-700">{r.id}</span>
          <CopyIcon text={r.id} label={`Copy ID ${r.id}`} />
        </span>
      ),
    },
    {
      id: "title",
      header: "Title",
      hideable: false,
      head: <SortHeader url={url} id="title">Title</SortHeader>,
      cell: (r) => (
        <div className="w-[230px] xl:w-[245px]">
          <Link
            href={`/communicator/${r.id}`}
            className="font-semibold leading-snug text-ink underline-offset-4 hover:text-npp-blue hover:underline"
          >
            {r.title}
          </Link>
          <p className="mt-0.5 line-clamp-1 text-[13px] text-slate-600">{plainText(r.excerpt)}</p>
        </div>
      ),
    },
    {
      id: "status",
      header: "Status",
      head: <SortHeader url={url} id="status">Status</SortHeader>,
      cell: (r) => <StatusBadge status={r.status} />,
    },
    {
      id: "format",
      header: "Format",
      cell: (r) => {
        const Icon = FORMAT_ICON[r.format];
        return (
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-slate-700">
            <Icon className="h-4 w-4 text-slate-500" aria-hidden="true" />
            {r.format === "TEXT" ? "Text" : r.format === "IMAGE" ? "Image" : "PDF"}
          </span>
        );
      },
    },
    {
      id: "org",
      header: "Organisation",
      defaultHidden: !isAdmin,
      cell: (r) => (
        <div className="leading-tight">
          <p className="max-w-[190px] text-[13px] text-ink">{r.orgName}</p>
          <p className="text-[12px] text-slate-600">{LEVEL_LABEL[r.orgLevel]}</p>
        </div>
      ),
    },
    { id: "author", header: "Author", cell: (r) => <span className="block max-w-[130px]">{r.authorName}</span> },
    {
      id: "approver",
      header: "Approver",
      defaultHidden: true,
      cell: (r) => <span className="whitespace-nowrap text-slate-700">{r.approverName ?? "None"}</span>,
    },
    {
      id: "createdAt",
      header: "Created",
      head: <SortHeader url={url} id="createdAt">Created</SortHeader>,
      cell: (r) => (
        <time dateTime={new Date(r.createdAt).toISOString()} title={formatDateTime(r.createdAt)} className="whitespace-nowrap tabular-nums text-slate-700">
          {formatShortDate(r.createdAt)}
        </time>
      ),
    },
    {
      id: "publishedAt",
      header: "Published",
      head: <SortHeader url={url} id="publishedAt">Published</SortHeader>,
      cell: (r) =>
        r.publishedAt ? (
          <time dateTime={new Date(r.publishedAt).toISOString()} title={formatDateTime(r.publishedAt)} className="whitespace-nowrap tabular-nums text-slate-700">
            {formatShortDate(r.publishedAt)}
          </time>
        ) : (
          <span className="text-slate-400">Not yet</span>
        ),
    },
    {
      id: "actions",
      header: "Actions",
      hideable: false,
      headClassName: "sr-only",
      className: "w-12 text-right",
      cell: (r) => <RowMenu row={r} host={host} />,
    },
  ];

  const prefs = useTablePrefs("comms", columns);
  const filterParams = ["q", "status", "format", "org", "from", "to"];
  const anyFilter = filterParams.some((p) => url.get(p));
  const selectedRows = data.rows.filter((r) => selected.has(r.id));

  const csvRows = (rows: CommunicationRow[]) =>
    rows.map((r) => [
      r.id,
      r.title,
      STATUS_META[r.status].label,
      FORMAT_LABEL[r.format],
      r.orgName,
      r.authorName,
      r.approverName ?? "",
      formatDateTime(r.createdAt),
      formatDateTime(r.publishedAt),
    ]);
  const CSV_HEADER = ["ID", "Title", "Status", "Format", "Organisation", "Author", "Approver", "Created", "Published"];

  return (
    <section className="mt-8" aria-label="Communications table">
      {/* Status tabs with live counts (counts follow every filter except status) */}
      <div className="-mx-5 flex gap-1 overflow-x-auto px-5 md:mx-0 md:px-0" role="tablist" aria-label="Status">
        {TABS.map((t) => {
          const count = t.id === "ALL" ? data.totalAll : (data.statusCounts[t.id] ?? 0);
          const on = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => url.set({ status: t.id === "ALL" ? null : t.id })}
              className={cn(
                "inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-md px-3 py-2 text-xs font-semibold uppercase tracking-[0.14em] transition-colors duration-150",
                on ? "bg-ink text-white" : "text-slate-600 hover:bg-white hover:text-ink",
              )}
            >
              {t.label}
              <span
                className={cn(
                  "rounded-full px-1.5 py-px font-mono text-xs tabular-nums tracking-normal",
                  on ? "bg-white/20 text-white" : "bg-slate-200/70 text-slate-700",
                )}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {/* Toolbar */}
        <div className="flex flex-col gap-3 border-b border-slate-200 p-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <SearchBox url={url} placeholder="Search ID, title or wording" />
            <FacetFilter
              url={url}
              param="status"
              title="Status"
              options={COMM_STATUSES.map((s) => ({
                value: s,
                label: STATUS_META[s].label,
                count: data.statusCounts[s] ?? 0,
              }))}
            />
            <FacetFilter
              url={url}
              param="format"
              title="Format"
              options={(["TEXT", "IMAGE", "PDF"] as const).map((f) => ({ value: f, label: FORMAT_LABEL[f] }))}
            />
            {isAdmin && orgs.length > 0 && (
              <FacetFilter url={url} param="org" title="Organisation" options={orgs} single />
            )}
            <DateRangeFilter url={url} />
            <ResetFilters url={url} params={filterParams} />
          </div>
          <div className="flex items-center gap-2">
            <a
              href={`/communicator/export?${url.searchParams.toString()}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-[13px] font-medium text-slate-700 hover:border-slate-400 hover:text-ink"
            >
              <Download className="h-4 w-4" aria-hidden="true" /> Export CSV
            </a>
            <ViewOptions columns={columns} {...prefs} />
          </div>
        </div>

        {/* Bulk bar */}
        {selectedRows.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-blue-50/60 px-3 py-2 text-[13px]">
            <span className="font-semibold text-ink">{selectedRows.length} selected</span>
            <span className="h-4 w-px bg-slate-300" aria-hidden="true" />
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-medium text-npp-blue hover:bg-white"
              onClick={() => downloadCsv("communications-selected.csv", CSV_HEADER, csvRows(selectedRows))}
            >
              <Download className="h-4 w-4" aria-hidden="true" /> Export selected
            </button>
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-medium text-npp-blue hover:bg-white"
              onClick={() => navigator.clipboard.writeText(selectedRows.map((r) => r.id).join("\n"))}
            >
              <Copy className="h-4 w-4" aria-hidden="true" /> Copy IDs
            </button>
            <button
              type="button"
              className="ml-auto inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium text-slate-600 hover:bg-white hover:text-ink"
              onClick={() => setSelected(new Set())}
            >
              <X className="h-4 w-4" aria-hidden="true" /> Clear
            </button>
          </div>
        )}

        <DataTable
          caption="Communications"
          rows={data.rows}
          columns={columns}
          rowKey={(r) => r.id}
          hidden={prefs.hidden}
          dense={prefs.dense}
          pending={url.pending}
          selection={{ selected, setSelected }}
          empty={
            anyFilter ? (
              <div>
                <p className="text-lg font-bold text-ink">No communications match these filters</p>
                <p className="mx-auto mt-2 max-w-sm text-sm text-slate-600">Try a wider date range or clear a filter.</p>
                <button type="button" onClick={() => url.reset()} className={`${btn.outline} mt-5`}>
                  Clear all filters
                </button>
              </div>
            ) : (
              <div>
                <p className="text-lg font-bold text-ink">Nothing here yet</p>
                <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-slate-600">
                  Draft your first notice. Once published it gets its own verify ID.
                </p>
                <Link href="/communicator/new" className={`${btn.primary} mt-6`}>
                  <Plus className="h-4 w-4" aria-hidden="true" /> New communication
                </Link>
              </div>
            )
          }
        />

        <Pagination
          url={url}
          page={data.page}
          pageCount={data.pageCount}
          pageSize={data.pageSize}
          total={data.total}
          selected={selectedRows.length}
        />
      </div>
    </section>
  );
}

function CopyIcon({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      aria-label={label}
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
      className="rounded p-1 text-slate-400 opacity-0 transition-opacity duration-150 hover:text-ink focus:opacity-100 group-hover/id:opacity-100"
    >
      {done ? <span className="text-xs font-semibold text-ok">Copied</span> : <Copy className="h-3.5 w-3.5" />}
    </button>
  );
}

function RowMenu({ row, host }: { row: CommunicationRow; host: string }) {
  const item =
    "flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-left text-[14px] text-ink hover:bg-slate-100";
  const isPublic = row.status === "PUBLISHED" || row.status === "REVOKED";
  return (
    <Popover
      align="end"
      label={`Actions for ${row.title}`}
      triggerClassName="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-ink"
      trigger={<MoreHorizontal className="h-4 w-4" />}
    >
      {(close) => (
        <div role="menu">
          <Link href={`/communicator/${row.id}`} className={item} role="menuitem">
            <ExternalLink className="h-4 w-4 text-slate-500" aria-hidden="true" />
            {row.status === "DRAFT" ? "Open and edit" : "Open"}
          </Link>
          <button
            type="button"
            role="menuitem"
            className={item}
            onClick={() => {
              navigator.clipboard.writeText(row.id);
              close();
            }}
          >
            <Copy className="h-4 w-4 text-slate-500" aria-hidden="true" /> Copy ID
          </button>
          {isPublic && (
            <a href={`/verify/${row.id}`} target="_blank" rel="noopener" className={item} role="menuitem">
              <ExternalLink className="h-4 w-4 text-slate-500" aria-hidden="true" /> Public result page
            </a>
          )}
          {row.status === "PUBLISHED" && (
            <>
              <a
                href={whatsappUrl(`Check this NPP notice is genuine.\n${verifyLine(row.id, host)}`)}
                target="_blank"
                rel="noopener noreferrer"
                className={item}
                role="menuitem"
              >
                <MessageCircle className="h-4 w-4 text-wa" aria-hidden="true" /> Share verify link
              </a>
              {row.format !== "TEXT" && (
                <a href={`/communicator/${row.id}/download/${row.format.toLowerCase()}`} className={item} role="menuitem">
                  <Download className="h-4 w-4 text-slate-500" aria-hidden="true" /> Download {row.format === "PDF" ? "PDF" : "image"}
                </a>
              )}
            </>
          )}
        </div>
      )}
    </Popover>
  );
}
