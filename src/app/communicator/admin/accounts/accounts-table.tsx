"use client";

import { Ban, Download, Loader2, MoreHorizontal, Plus, ShieldCheck, ShieldOff, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { btn, inputCls } from "@/components/brand";
import { FacetFilter, Pagination, ResetFilters, SearchBox, SortHeader, ViewOptions } from "@/components/data-table/controls";
import { DataTable, downloadCsv, useTablePrefs, type Column } from "@/components/data-table/data-table";
import { Popover } from "@/components/data-table/popover";
import { useTableUrl } from "@/components/data-table/use-table-url";
import { LEVEL_LABEL, type OrgLevel } from "@/lib/enums";
import { formatDateTime, formatShortDate as formatDate } from "@/lib/share";
import type { listAccounts } from "@/server/accounts";
import { createAccountAction, revokeAccountAction } from "../../actions";

type Data = Awaited<ReturnType<typeof listAccounts>>;
type Row = Data["rows"][number];
type Org = { value: string; label: string; level: OrgLevel };

const ROLE_LABEL: Record<string, string> = { HQ: "HQ officer", CONSTITUENCY: "Constituency", POLLING_STATION: "Polling station" };

export function AccountsTable({ data, orgs, selfId }: { data: Data; orgs: Org[]; selfId: string }) {
  const url = useTableUrl();
  const [creating, setCreating] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const columns: Column<Row>[] = [
    {
      id: "name",
      header: "Name",
      hideable: false,
      head: <SortHeader url={url} id="name">Name</SortHeader>,
      cell: (r) => (
        <div className="leading-tight">
          <p className="font-semibold text-ink">
            {r.name}
            {r.role === "admin" && (
              <span className="ml-1.5 rounded bg-ink px-1.5 py-0.5 align-middle text-xs font-bold uppercase tracking-[0.1em] text-white">
                Admin
              </span>
            )}
          </p>
          {r.email && <p className="text-[13px] text-slate-600">{r.email}</p>}
        </div>
      ),
    },
    { id: "phone", header: "Phone", cell: (r) => <span className="whitespace-nowrap font-mono text-[13px]">{r.phone ?? ""}</span> },
    { id: "org", header: "Organisation", className: "min-w-[200px]", cell: (r) => r.orgName ?? <span className="text-slate-400">None</span> },
    { id: "role", header: "Role", cell: (r) => <span className="whitespace-nowrap">{ROLE_LABEL[r.commsRole ?? ""] ?? "None"}</span> },
    {
      id: "2fa",
      header: "Authenticator",
      cell: (r) =>
        r.twoFactorEnabled ? (
          <span className="inline-flex items-center gap-1 text-ok"><ShieldCheck className="h-4 w-4" aria-hidden="true" /> On</span>
        ) : (
          <span className="inline-flex items-center gap-1 text-warn"><ShieldOff className="h-4 w-4" aria-hidden="true" /> Off</span>
        ),
    },
    {
      id: "status",
      header: "Status",
      cell: (r) =>
        r.banned ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-npp-red">
            <span className="h-1.5 w-1.5 rounded-full bg-npp-red" aria-hidden="true" /> Revoked
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-ok-soft px-2.5 py-1 text-xs font-semibold text-ok">
            <span className="h-1.5 w-1.5 rounded-full bg-ok" aria-hidden="true" /> Active
          </span>
        ),
    },
    {
      id: "createdAt",
      header: "Created",
      head: <SortHeader url={url} id="createdAt">Created</SortHeader>,
      cell: (r) => <span className="whitespace-nowrap tabular-nums text-slate-700" title={formatDateTime(r.createdAt)}>{formatDate(r.createdAt)}</span>,
    },
    {
      id: "actions",
      header: "Actions",
      hideable: false,
      headClassName: "sr-only",
      className: "w-12 text-right",
      cell: (r) => (r.banned || r.id === selfId ? null : <RevokeMenu row={r} />),
    },
  ];
  const prefs = useTablePrefs("accounts", columns);
  const filters = ["q", "org", "status", "role"];
  const sel = data.rows.filter((r) => selected.has(r.id));

  return (
    <section className="mt-8">
      <div className="flex justify-end">
        <button type="button" onClick={() => setCreating((c) => !c)} className={creating ? btn.outline : btn.primary}>
          {creating ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />} {creating ? "Close" : "New account"}
        </button>
      </div>
      {creating && <CreateAccount orgs={orgs} onDone={() => setCreating(false)} />}

      <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <SearchBox url={url} placeholder="Search name, phone or email" />
            <FacetFilter url={url} param="org" title="Organisation" options={orgs} single />
            <FacetFilter
              url={url}
              param="role"
              title="Role"
              options={Object.entries(ROLE_LABEL).map(([value, label]) => ({ value, label }))}
            />
            <FacetFilter
              url={url}
              param="status"
              title="Status"
              single
              options={[
                { value: "ACTIVE", label: "Active" },
                { value: "REVOKED", label: "Revoked" },
              ]}
            />
            <ResetFilters url={url} params={filters} />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                downloadCsv(
                  "accounts.csv",
                  ["Name", "Phone", "Email", "Organisation", "Role", "Admin", "Authenticator", "Status", "Created"],
                  (sel.length ? sel : data.rows).map((r) => [
                    r.name,
                    r.phone,
                    r.email,
                    r.orgName,
                    ROLE_LABEL[r.commsRole ?? ""] ?? "",
                    r.role === "admin" ? "Yes" : "No",
                    r.twoFactorEnabled ? "On" : "Off",
                    r.banned ? "Revoked" : "Active",
                    formatDateTime(r.createdAt),
                  ]),
                )
              }
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-[13px] font-medium text-slate-700 hover:border-slate-400 hover:text-ink"
            >
              <Download className="h-4 w-4" aria-hidden="true" /> {sel.length ? `Export ${sel.length}` : "Export page"}
            </button>
            <ViewOptions columns={columns} {...prefs} />
          </div>
        </div>
        <DataTable
          caption="Accounts"
          rows={data.rows}
          columns={columns}
          rowKey={(r) => r.id}
          hidden={prefs.hidden}
          dense={prefs.dense}
          pending={url.pending}
          selection={{ selected, setSelected }}
          empty={<p className="text-[15px] font-semibold text-ink">No accounts match.</p>}
        />
        <Pagination url={url} page={data.page} pageCount={data.pageCount} pageSize={data.pageSize} total={data.total} selected={sel.length} />
      </div>
    </section>
  );
}

function RevokeMenu({ row }: { row: Row }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Popover
      align="end"
      label={`Actions for ${row.name}`}
      triggerClassName="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-ink"
      trigger={pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <MoreHorizontal className="h-4 w-4" />}
    >
      {(close) => (
        <button
          type="button"
          role="menuitem"
          className="flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-left text-[14px] text-npp-red hover:bg-red-50"
          onClick={() => {
            close();
            const reason = prompt(
              `Revoke ${row.name}? They are signed out at once and everything they published stops verifying.\n\nReason:`,
            );
            if (reason === null) return;
            start(async () => {
              const res = await revokeAccountAction(row.id, reason);
              if (!res.ok) alert(res.error);
              else router.refresh();
            });
          }}
        >
          <Ban className="h-4 w-4" aria-hidden="true" /> Revoke account
        </button>
      )}
    </Popover>
  );
}

function CreateAccount({ orgs, onDone }: { orgs: Org[]; onDone: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [orgId, setOrgId] = useState(orgs[0]?.value ?? "");
  const level = orgs.find((o) => o.value === orgId)?.level ?? "CONSTITUENCY";

  return (
    <form
      className="mt-4 grid gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2 lg:grid-cols-3"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setError(null);
        start(async () => {
          const res = await createAccountAction({
            name: String(f.get("name")),
            phone: String(f.get("phone")),
            email: String(f.get("email") ?? ""),
            password: String(f.get("password")),
            orgId,
            commsRole: level,
            isAdmin: f.get("isAdmin") === "on",
          });
          if (!res.ok) return setError(res.error);
          router.refresh();
          onDone();
        });
      }}
    >
      <Labeled label="Full name" id="acc-name">
        <input id="acc-name" name="name" required className={inputCls} />
      </Labeled>
      <Labeled label="Phone (sign-in)" id="acc-phone">
        <input id="acc-phone" name="phone" required type="tel" placeholder="024 555 0192" className={inputCls} />
      </Labeled>
      <Labeled label="Email (optional)" id="acc-email">
        <input id="acc-email" name="email" type="email" className={inputCls} />
      </Labeled>
      <Labeled label="Organisation" id="acc-org">
        <select id="acc-org" value={orgId} onChange={(e) => setOrgId(e.target.value)} className={inputCls}>
          {orgs.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label} ({LEVEL_LABEL[o.level]})
            </option>
          ))}
        </select>
      </Labeled>
      <Labeled label="Temporary password" id="acc-pw">
        <input id="acc-pw" name="password" required minLength={10} autoComplete="new-password" className={inputCls} />
      </Labeled>
      <label className="flex items-center gap-2 self-end pb-3 text-sm text-ink">
        <input type="checkbox" name="isAdmin" className="h-4 w-4 accent-npp-blue" /> Admin (can manage accounts)
      </label>
      <div className="sm:col-span-2 lg:col-span-3">
        <p className="text-sm text-slate-600">
          Role follows the organisation: <span className="font-semibold text-ink">{ROLE_LABEL[level]}</span>.
        </p>
        {error && (
          <p role="alert" className="mt-2 text-sm font-medium text-npp-red">
            {error}
          </p>
        )}
        <button type="submit" disabled={pending} className={`${btn.primary} mt-4`}>
          {pending && <Loader2 className="h-4 w-4 animate-spin" />} Create account
        </button>
      </div>
    </form>
  );
}

function Labeled({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}
