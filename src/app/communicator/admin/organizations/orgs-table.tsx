"use client";

import { Loader2, Plus, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { btn, inputCls } from "@/components/brand";
import { ViewOptions } from "@/components/data-table/controls";
import { DataTable, useTablePrefs, type Column } from "@/components/data-table/data-table";
import { LEVEL_LABEL, ORG_LEVELS, type OrgLevel } from "@/lib/enums";
import { formatDate } from "@/lib/share";
import { cn } from "@/lib/utils";
import type { listOrganizationsWithCounts } from "@/server/accounts";
import { createOrganizationAction } from "../../actions";

type Row = Awaited<ReturnType<typeof listOrganizationsWithCounts>>[number];

export function OrgsTable({ orgs }: { orgs: Row[] }) {
  const [q, setQ] = useState("");
  const [level, setLevel] = useState<OrgLevel | "ALL">("ALL");
  const [creating, setCreating] = useState(false);
  const rows = useMemo(
    () =>
      orgs.filter(
        (o) =>
          (level === "ALL" || o.level === level) &&
          (!q || `${o.name} ${o.jurisdictionLabel} ${o.parentName ?? ""}`.toLowerCase().includes(q.toLowerCase())),
      ),
    [orgs, q, level],
  );

  const columns: Column<Row>[] = [
    {
      id: "name",
      header: "Name",
      hideable: false,
      className: "min-w-[240px]",
      cell: (o) => (
        <div className="leading-tight">
          <p className="font-semibold text-ink">{o.name}</p>
          {o.parentName && <p className="text-[13px] text-slate-600">Under {o.parentName}</p>}
        </div>
      ),
    },
    { id: "level", header: "Level", cell: (o) => <span className="whitespace-nowrap">{LEVEL_LABEL[o.level]}</span> },
    { id: "scope", header: "Scope line", className: "min-w-[240px] text-slate-700", cell: (o) => o.jurisdictionLabel },
    {
      id: "approval",
      header: "Approval",
      cell: (o) => (o.approvalRequired ? "Second officer" : <span className="text-slate-600">Not needed</span>),
    },
    { id: "officers", header: "Officers", className: "tabular-nums", cell: (o) => o.officers },
    { id: "published", header: "Published", className: "tabular-nums", cell: (o) => `${o.published} of ${o.total}` },
    { id: "created", header: "Created", defaultHidden: true, cell: (o) => formatDate(o.createdAt) },
  ];
  const prefs = useTablePrefs("orgs", columns);

  return (
    <section className="mt-8">
      <div className="flex justify-end">
        <button type="button" onClick={() => setCreating((c) => !c)} className={creating ? btn.outline : btn.primary}>
          {creating ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />} {creating ? "Close" : "New organisation"}
        </button>
      </div>
      {creating && <CreateOrg orgs={orgs} onDone={() => setCreating(false)} />}
      <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input
                type="search"
                aria-label="Search organisations"
                placeholder="Search organisations"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="h-9 w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 text-[14px] outline-none focus:border-npp-blue"
              />
            </div>
            {(["ALL", ...ORG_LEVELS] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLevel(l)}
                aria-pressed={level === l}
                className={cn(
                  "h-9 rounded-md px-3 text-[13px] font-medium",
                  level === l ? "bg-ink text-white" : "text-slate-600 hover:bg-slate-100 hover:text-ink",
                )}
              >
                {l === "ALL" ? "All levels" : LEVEL_LABEL[l]}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[13px] text-slate-600">
              {rows.length} of {orgs.length}
            </span>
            <ViewOptions columns={columns} {...prefs} />
          </div>
        </div>
        <DataTable
          caption="Organisations"
          rows={rows}
          columns={columns}
          rowKey={(o) => o.id}
          hidden={prefs.hidden}
          dense={prefs.dense}
          empty={<p className="text-[15px] font-semibold text-ink">No organisations match.</p>}
        />
      </div>
    </section>
  );
}

function CreateOrg({ orgs, onDone }: { orgs: Row[]; onDone: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [level, setLevel] = useState<OrgLevel>("CONSTITUENCY");
  const parents = orgs.filter((o) => (level === "CONSTITUENCY" ? o.level === "HQ" : level === "POLLING_STATION" ? o.level === "CONSTITUENCY" : false));

  return (
    <form
      className="mt-4 grid gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setError(null);
        start(async () => {
          const res = await createOrganizationAction({
            name: String(f.get("name")),
            level,
            parentId: (f.get("parentId") as string) || null,
            jurisdictionLabel: String(f.get("scope")),
            approvalRequired: f.get("approval") === "on",
          });
          if (!res.ok) return setError(res.error);
          router.refresh();
          onDone();
        });
      }}
    >
      <div>
        <label htmlFor="org-name" className="text-sm font-medium text-ink">Name</label>
        <input id="org-name" name="name" required placeholder="e.g. Ablekuma South Constituency Executive" className={`${inputCls} mt-1.5`} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="org-level" className="text-sm font-medium text-ink">Level</label>
          <select id="org-level" value={level} onChange={(e) => setLevel(e.target.value as OrgLevel)} className={`${inputCls} mt-1.5`}>
            {ORG_LEVELS.map((l) => (
              <option key={l} value={l}>{LEVEL_LABEL[l]}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="org-parent" className="text-sm font-medium text-ink">Parent</label>
          <select id="org-parent" name="parentId" disabled={!parents.length} className={`${inputCls} mt-1.5`}>
            {!parents.length && <option value="">None</option>}
            {parents.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="org-scope" className="text-sm font-medium text-ink">Scope line (shown on every verified result)</label>
        <input id="org-scope" name="scope" required placeholder="Valid for local constituency matters only." className={`${inputCls} mt-1.5`} />
      </div>
      <label className="flex items-center gap-2 text-sm text-ink sm:col-span-2">
        <input type="checkbox" name="approval" className="h-4 w-4 accent-npp-blue" /> A second officer must approve before publishing
      </label>
      <div className="sm:col-span-2">
        {error && <p role="alert" className="mb-3 text-sm font-medium text-npp-red">{error}</p>}
        <button type="submit" disabled={pending} className={btn.primary}>
          {pending && <Loader2 className="h-4 w-4 animate-spin" />} Create organisation
        </button>
      </div>
    </form>
  );
}
