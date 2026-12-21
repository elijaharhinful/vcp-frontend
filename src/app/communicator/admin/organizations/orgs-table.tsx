"use client";

import { Loader2, Pencil, Plus, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { btn, inputCls } from "@/components/brand";
import { ViewOptions } from "@/components/data-table/controls";
import { DataTable, useTablePrefs, type Column } from "@/components/data-table/data-table";
import { canBeParent, LEVEL_LABEL, LEVEL_SCOPE_HINT, ORG_LEVELS, type OrgLevel } from "@/lib/enums";
import { formatDate } from "@/lib/share";
import { cn } from "@/lib/utils";
import type { listOrganizationsWithCounts } from "@/server/accounts";
import { createOrganizationAction, updateOrganizationAction } from "../../actions";

type Row = Awaited<ReturnType<typeof listOrganizationsWithCounts>>[number];

export function OrgsTable({ orgs, isAdmin }: { orgs: Row[]; isAdmin: boolean }) {
  const [q, setQ] = useState("");
  const [level, setLevel] = useState<OrgLevel | "ALL">("ALL");
  // null: closed; "new": the create form; a row: editing that office.
  const [panel, setPanel] = useState<Row | "new" | null>(null);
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
    {
      id: "edit",
      header: "Actions",
      hideable: false,
      headClassName: "sr-only",
      className: "w-px text-right",
      cell: (o) =>
        o.editable && (
        <button
          type="button"
          onClick={() => {
            setPanel(o);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-semibold text-npp-blue hover:bg-npp-blue/10"
          aria-label={`Edit ${o.name}`}
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Edit
        </button>
        ),
    },
  ];
  const prefs = useTablePrefs("orgs", columns);

  return (
    <section className="mt-8">
      <div className="flex justify-end">
        <button type="button" onClick={() => setPanel((c) => (c ? null : "new"))} className={panel ? btn.outline : btn.primary}>
          {panel ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />} {panel ? "Close" : "New organisation"}
        </button>
      </div>
      {panel && (
        <OrgForm
          key={panel === "new" ? "new" : panel.id}
          orgs={orgs}
          isAdmin={isAdmin}
          editing={panel === "new" ? null : panel}
          onDone={() => setPanel(null)}
        />
      )}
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
            <select
              aria-label="Filter by level"
              value={level}
              onChange={(e) => setLevel(e.target.value as OrgLevel | "ALL")}
              className={cn(
                "h-9 rounded-md border bg-white px-3 text-[14px] outline-none focus:border-npp-blue",
                level === "ALL" ? "border-slate-300 text-slate-700" : "border-npp-blue text-ink",
              )}
            >
              <option value="ALL">All levels</option>
              {ORG_LEVELS.map((l) => (
                <option key={l} value={l}>{LEVEL_LABEL[l]}</option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-3">
            <span className="whitespace-nowrap text-[13px] text-slate-600">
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

function OrgForm({ orgs, isAdmin, editing, onDone }: { orgs: Row[]; isAdmin: boolean; editing: Row | null; onDone: () => void }) {
  // Managers add offices below their own, never a new national HQ.
  // and only levels that have somewhere to sit inside their branch.
  const levels = isAdmin
    ? ORG_LEVELS
    : ORG_LEVELS.filter(
        (l) => l === editing?.level || (l !== "HQ" && orgs.some((o) => o.id !== editing?.id && canBeParent(o.level, l))),
      );
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [level, setLevel] = useState<OrgLevel>(
    () =>
      editing?.level ??
      (levels.includes("CONSTITUENCY") && orgs.some((o) => canBeParent(o.level, "CONSTITUENCY"))
        ? "CONSTITUENCY"
        : (levels.find((l) => l !== "WING" && orgs.some((o) => canBeParent(o.level, l))) ?? "WING")),
  );
  const [parentPick, setParentPick] = useState<string>(editing?.parentId ?? "");
  const options = orgs.filter((o) => o.id !== editing?.id && canBeParent(o.level, level));
  // Keep the pick if it still fits the chosen level, else fall back to the first fit.
  const parentId = level === "HQ" ? "" : options.some((o) => o.id === parentPick) ? parentPick : (options[0]?.id ?? "");
  const groups = ORG_LEVELS.map((l) => ({ level: l, items: options.filter((o) => o.level === l) })).filter((g) => g.items.length);

  return (
    <form
      className="mt-4 grid gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setError(null);
        const input = {
          name: String(f.get("name")),
          level,
          parentId: parentId || null,
          jurisdictionLabel: String(f.get("scope")),
          approvalRequired: f.get("approval") === "on",
        };
        start(async () => {
          const res = editing ? await updateOrganizationAction(editing.id, input) : await createOrganizationAction(input);
          if (!res.ok) return setError(res.error);
          router.refresh();
          onDone();
        });
      }}
    >
      {editing && (
        <div className="sm:col-span-2">
          <h2 className="text-lg font-black uppercase tracking-tight">Edit {editing.name}</h2>
          <p className="mt-1 text-sm text-slate-600">
            Verify pages of its published messages show the new name and scope line straight away. Flyers and PDFs
            already made keep the old wording.
          </p>
        </div>
      )}
      <div>
        <label htmlFor="org-name" className="text-sm font-medium text-ink">Name</label>
        <input
          id="org-name"
          name="name"
          required
          defaultValue={editing?.name}
          placeholder="e.g. Ablekuma South Constituency Executive"
          className={`${inputCls} mt-1.5`}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="org-level" className="text-sm font-medium text-ink">Level</label>
          <select id="org-level" value={level} onChange={(e) => setLevel(e.target.value as OrgLevel)} className={`${inputCls} mt-1.5`}>
            {levels.map((l) => (
              <option key={l} value={l}>{LEVEL_LABEL[l]}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="org-parent" className="text-sm font-medium text-ink">Sits under</label>
          <select
            id="org-parent"
            value={parentId}
            onChange={(e) => setParentPick(e.target.value)}
            disabled={level === "HQ" || !options.length}
            className={`${inputCls} mt-1.5`}
          >
            {(level === "HQ" || !options.length) && <option value="">{level === "HQ" ? "Nothing (top)" : "No office fits"}</option>}
            {groups.map((g) => (
              <optgroup key={g.level} label={LEVEL_LABEL[g.level]}>
                {g.items.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="org-scope" className="text-sm font-medium text-ink">Scope line (shown on every verified result)</label>
        <input
          id="org-scope"
          name="scope"
          required
          defaultValue={editing?.jurisdictionLabel}
          placeholder={LEVEL_SCOPE_HINT[level]}
          className={`${inputCls} mt-1.5`}
        />
      </div>
      <label className="flex items-center gap-2 text-sm text-ink sm:col-span-2">
        <input type="checkbox" name="approval" defaultChecked={editing?.approvalRequired} className="h-4 w-4 accent-npp-blue" /> A
        second officer must approve before publishing
      </label>
      {level === "WING" && (
        <p className="text-sm text-slate-600 sm:col-span-2">
          Wings and directorates (Women&apos;s wing, Youth wing, TESCON, Nasara, Communications) can sit under any office.
        </p>
      )}
      <div className="flex flex-wrap gap-3 sm:col-span-2">
        {error && <p role="alert" className="basis-full text-sm font-medium text-npp-red">{error}</p>}
        <button type="submit" disabled={pending} className={btn.primary}>
          {pending && <Loader2 className="h-4 w-4 animate-spin" />} {editing ? "Save changes" : "Create organisation"}
        </button>
        {editing && (
          <button type="button" onClick={onDone} className={btn.outline}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}