"use client";

import { Ban, Building2, Download, KeyRound, Loader2, MoreHorizontal, Plus, RotateCcw, ShieldCheck, ShieldOff, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { btn, inputCls } from "@/components/brand";
import { PasswordInput } from "@/components/password-input";
import { FacetFilter, Pagination, ResetFilters, SearchBox, SortHeader, ViewOptions } from "@/components/data-table/controls";
import { DataTable, downloadCsv, useTablePrefs, type Column } from "@/components/data-table/data-table";
import { Popover } from "@/components/data-table/popover";
import { useTableUrl } from "@/components/data-table/use-table-url";
import { LEVEL_LABEL, type OrgLevel } from "@/lib/enums";
import { formatDateTime, formatShortDate as formatDate } from "@/lib/share";
import type { listAccounts } from "@/server/accounts";
import {
  createAccountAction,
  removeMembershipAction,
  restoreAccountAction,
  revokeAccountAction,
  setAccountPasswordAction,
  setMembershipAction,
} from "../../actions";

type Data = Awaited<ReturnType<typeof listAccounts>>;
type Row = Data["rows"][number];
type Org = { value: string; label: string; level: OrgLevel };

const ROLE_LABEL: Record<string, string> = { ...LEVEL_LABEL, HQ: "HQ officer" };

export function AccountsTable({ data, orgs, selfId, isAdmin }: { data: Data; orgs: Org[]; selfId: string; isAdmin: boolean }) {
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
    {
      id: "org",
      header: "Offices",
      className: "min-w-[220px]",
      cell: (r) =>
        r.offices.length ? (
          <ul className="space-y-0.5 leading-tight">
            {r.offices.map((o) => (
              <li key={o.orgId}>
                <span className={r.offices.length > 1 && o.orgId === r.activeOrgId ? "font-semibold text-ink" : undefined}>{o.name}</span>
                {o.isManager && (
                  <span className="ml-1.5 rounded bg-npp-blue/10 px-1.5 py-0.5 align-middle text-[11px] font-bold uppercase tracking-[0.08em] text-npp-blue">
                    Manager
                  </span>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <span className="text-slate-400">None</span>
        ),
    },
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
      cell: (r) =>
        !r.manageable ? null : r.banned ? (
          <RestoreMenu row={r} />
        ) : (
          <RevokeMenu row={r} self={r.id === selfId} orgs={orgs} />
        ),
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
      {creating && <CreateAccount orgs={orgs} isAdmin={isAdmin} onDone={() => setCreating(false)} />}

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
                  ["Name", "Phone", "Email", "Offices", "Role", "Admin", "Authenticator", "Status", "Created"],
                  (sel.length ? sel : data.rows).map((r) => [
                    r.name,
                    r.phone,
                    r.email,
                    r.offices.map((o) => (o.isManager ? `${o.name} (manager)` : o.name)).join("; "),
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

function RevokeMenu({ row, self, orgs }: { row: Row; self: boolean; orgs: Org[] }) {
  const [open, setOpen] = useState<"revoke" | "password" | "offices" | null>(null);
  return (
    <>
      <Popover
        align="end"
        label={`Actions for ${row.name}`}
        triggerClassName="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-ink"
        trigger={<MoreHorizontal className="h-4 w-4" />}
      >
        {(close) => (
          <>
            <button
              type="button"
              role="menuitem"
              className="flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-left text-[14px] text-ink hover:bg-slate-100"
              onClick={() => {
                close();
                setOpen("offices");
              }}
            >
              <Building2 className="h-4 w-4" aria-hidden="true" /> Offices and manager
            </button>
            {!self && (
            <>
            <button
              type="button"
              role="menuitem"
              className="flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-left text-[14px] text-ink hover:bg-slate-100"
              onClick={() => {
                close();
                setOpen("password");
              }}
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" /> Set new password
            </button>
            <button
              type="button"
              role="menuitem"
              className="flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-left text-[14px] text-npp-red hover:bg-red-50"
              onClick={() => {
                close();
                setOpen("revoke");
              }}
            >
              <Ban className="h-4 w-4" aria-hidden="true" /> Revoke account
            </button>
            </>
            )}
          </>
        )}
      </Popover>
      {open === "offices" && <OfficesDialog row={row} orgs={orgs} onClose={() => setOpen(null)} />}
      {open === "revoke" && <RevokeDialog row={row} onClose={() => setOpen(null)} />}
      {open === "password" && <PasswordDialog row={row} onClose={() => setOpen(null)} />}
    </>
  );
}

function PasswordDialog({ row, onClose }: { row: Row; onClose: () => void }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const titleId = `pw-title-${row.id}`;

  return (
    <dialog
      ref={(el) => {
        if (el && !el.open) el.showModal();
      }}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget && !pending) e.currentTarget.close();
      }}
      className="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-xl border border-slate-200 bg-white p-0 text-left text-ink shadow-xl backdrop:bg-ink/50"
    >
      <form
        className="p-6"
        onSubmit={(e) => {
          e.preventDefault();
          const pw = String(new FormData(e.currentTarget).get("newPassword") ?? "");
          setError(null);
          start(async () => {
            const res = await setAccountPasswordAction(row.id, pw);
            if (!res.ok) return setError(res.error);
            setDone(true);
          });
        }}
      >
        <h2 id={titleId} className="text-xl font-black uppercase tracking-tight">
          New password for {row.name}
        </h2>
        {done ? (
          <p className="mt-3 text-[15px] leading-relaxed text-slate-600" role="status">
            Done. They were signed out everywhere and can sign in with the new password. Tell them in person or by
            phone, and ask them to change it on their Profile page.
          </p>
        ) : (
          <>
            <p className="mt-2 text-[15px] leading-relaxed text-slate-600">
              For an officer who forgot theirs. It signs them out on every device.
            </p>
            <label htmlFor={`pw-new-${row.id}`} className="mt-5 block text-sm font-medium text-ink">
              New password (at least 10 characters)
            </label>
            <PasswordInput
              id={`pw-new-${row.id}`}
              name="newPassword"
              required
              minLength={10}
              autoComplete="new-password"
              wrapperClassName="mt-1.5"
              className={inputCls}
            />
            {error && (
              <p role="alert" className="mt-3 text-sm font-medium text-npp-red">
                {error}
              </p>
            )}
          </>
        )}
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button
            type="button"
            disabled={pending}
            onClick={(e) => e.currentTarget.closest("dialog")?.close()}
            className={btn.outline}
          >
            {done ? "Close" : "Cancel"}
          </button>
          {!done && (
            <button type="submit" disabled={pending} className={btn.primary}>
              {pending && <Loader2 className="h-4 w-4 animate-spin" />} Set password
            </button>
          )}
        </div>
      </form>
    </dialog>
  );
}

function RevokeDialog({ row, onClose }: { row: Row; onClose: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [withdraw, setWithdraw] = useState(true);
  const n = row.publishedCount;
  const titleId = `revoke-title-${row.id}`;

  return (
    <dialog
      ref={(el) => {
        if (el && !el.open) el.showModal();
      }}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget && !pending) e.currentTarget.close();
      }}
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-xl text-left border border-slate-200 bg-white p-0 text-ink shadow-xl backdrop:bg-ink/50"
    >
      <form
        className="p-6"
        onSubmit={(e) => {
          e.preventDefault();
          const reason = String(new FormData(e.currentTarget).get("reason") ?? "");
          const dialog = e.currentTarget.closest("dialog");
          setError(null);
          start(async () => {
            const res = await revokeAccountAction(row.id, reason, withdraw && n > 0);
            if (!res.ok) return setError(res.error);
            dialog?.close();
            router.refresh();
          });
        }}
      >
        <h2 id={titleId} className="text-xl font-black uppercase tracking-tight">
          Revoke {row.name}?
        </h2>
        <p className="mt-2 text-[15px] leading-relaxed text-slate-600">
          They are signed out on every device at once and can no longer sign in.
        </p>

        <label htmlFor={`revoke-reason-${row.id}`} className="mt-5 block text-sm font-medium text-ink">
          Reason (kept in the audit log)
        </label>
        <textarea
          id={`revoke-reason-${row.id}`}
          name="reason"
          rows={2}
          placeholder="Phone reported stolen"
          className={`${inputCls} mt-1.5 resize-none`}
        />

        <label
          className={`mt-5 flex gap-3 rounded-lg border p-3.5 ${n > 0 ? "cursor-pointer border-slate-200 hover:bg-slate-50" : "border-slate-100 text-slate-500"}`}
        >
          <input
            type="checkbox"
            checked={withdraw && n > 0}
            disabled={n === 0}
            onChange={(e) => setWithdraw(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-npp-red"
          />
          <span className="text-[15px] leading-snug">
            <span className="font-semibold">
              {n === 0
                ? "Nothing published to withdraw"
                : `Also withdraw ${n === 1 ? "the 1 message" : `all ${n} messages`} they published`}
            </span>
            <span className="mt-0.5 block text-sm text-slate-600">
              {n === 0
                ? "This officer has no live published messages."
                : "Tick this if the account was compromised. Withdrawn messages show as REVOKED to anyone who checks them. Untick it if the officer simply left and their messages still stand."}
            </span>
          </span>
        </label>

        {error && (
          <p role="alert" className="mt-4 text-sm font-medium text-npp-red">
            {error}
          </p>
        )}

        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button
            type="button"
            disabled={pending}
            onClick={(e) => e.currentTarget.closest("dialog")?.close()}
            className={btn.outline}
          >
            Cancel
          </button>
          <button type="submit" disabled={pending} className={btn.red}>
            {pending && <Loader2 className="h-4 w-4 animate-spin" />} Revoke account
          </button>
        </div>
      </form>
    </dialog>
  );
}

function RestoreMenu({ row }: { row: Row }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Popover
        align="end"
        label={`Actions for ${row.name}`}
        triggerClassName="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-ink"
        trigger={<MoreHorizontal className="h-4 w-4" />}
      >
        {(close) => (
          <button
            type="button"
            role="menuitem"
            className="flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-left text-[14px] text-ink hover:bg-slate-100"
            onClick={() => {
              close();
              setOpen(true);
            }}
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" /> Restore account
          </button>
        )}
      </Popover>
      {open && <RestoreDialog row={row} onClose={() => setOpen(false)} />}
    </>
  );
}

function RestoreDialog({ row, onClose }: { row: Row; onClose: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const titleId = `restore-title-${row.id}`;

  return (
    <dialog
      ref={(el) => {
        if (el && !el.open) el.showModal();
      }}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget && !pending) e.currentTarget.close();
      }}
      className="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-xl border border-slate-200 bg-white p-0 text-left text-ink shadow-xl backdrop:bg-ink/50"
    >
      <form
        className="p-6"
        onSubmit={(e) => {
          e.preventDefault();
          const dialog = e.currentTarget.closest("dialog");
          setError(null);
          start(async () => {
            const res = await restoreAccountAction(row.id);
            if (!res.ok) return setError(res.error);
            dialog?.close();
            router.refresh();
          });
        }}
      >
        <h2 id={titleId} className="text-xl font-black uppercase tracking-tight">
          Restore {row.name}?
        </h2>
        <p className="mt-2 text-[15px] leading-relaxed text-slate-600">
          They can sign in again with their old password and publish for{" "}
          <span className="font-semibold text-ink">{row.orgName ?? "their organisation"}</span>.
        </p>
        <p className="mt-3 text-[15px] leading-relaxed text-slate-600">
          Messages withdrawn when the account was revoked stay withdrawn, so anyone who already checked them is not
          misled. Issue them again if they still stand.
        </p>
        {error && (
          <p role="alert" className="mt-4 text-sm font-medium text-npp-red">
            {error}
          </p>
        )}
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button
            type="button"
            disabled={pending}
            onClick={(e) => e.currentTarget.closest("dialog")?.close()}
            className={btn.outline}
          >
            Cancel
          </button>
          <button type="submit" disabled={pending} className={btn.primary}>
            {pending && <Loader2 className="h-4 w-4 animate-spin" />} Restore account
          </button>
        </div>
      </form>
    </dialog>
  );
}

function CreateAccount({ orgs, isAdmin, onDone }: { orgs: Org[]; isAdmin: boolean; onDone: () => void }) {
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
            isManager: f.get("isManager") === "on",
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
        <PasswordInput id="acc-pw" name="password" required minLength={10} autoComplete="new-password" className={inputCls} />
      </Labeled>
      <div className="flex flex-col justify-end gap-2 pb-1 text-sm text-ink">
        <label className="flex items-center gap-2">
          <input type="checkbox" name="isManager" className="h-4 w-4 accent-npp-blue" /> Office manager (adds officers and
          sub-offices in this branch)
        </label>
        {isAdmin && (
          <label className="flex items-center gap-2">
            <input type="checkbox" name="isAdmin" className="h-4 w-4 accent-npp-blue" /> Platform admin (runs everything)
          </label>
        )}
      </div>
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

function OfficesDialog({ row, orgs, onClose }: { row: Row; orgs: Org[]; onClose: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const choices = orgs.filter((o) => !row.offices.some((m) => m.orgId === o.value));
  const [addPick, setAddId] = useState(choices[0]?.value ?? "");
  // After an add, the picked office leaves the list: fall back to the first left.
  const addId = choices.some((o) => o.value === addPick) ? addPick : (choices[0]?.value ?? "");
  const [addManager, setAddManager] = useState(false);
  const titleId = `offices-title-${row.id}`;
  const canTouch = (orgId: string) => orgs.some((o) => o.value === orgId);
  const act = (fn: () => Promise<{ ok: boolean; error?: string }>) => {
    setError(null);
    start(async () => {
      const res = await fn();
      if (!res.ok) return setError(res.error ?? "Could not save that.");
      router.refresh();
    });
  };

  return (
    <dialog
      ref={(el) => {
        if (el && !el.open) el.showModal();
      }}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget && !pending) e.currentTarget.close();
      }}
      className="m-auto w-[min(34rem,calc(100vw-2rem))] rounded-xl border border-slate-200 bg-white p-0 text-left text-ink shadow-xl backdrop:bg-ink/50"
    >
      <div className="p-6">
        <h2 id={titleId} className="text-xl font-black uppercase tracking-tight">
          Offices for {row.name}
        </h2>
        <p className="mt-2 text-[15px] leading-relaxed text-slate-600">
          They can publish for any office here by switching to it from their avatar menu, and approve for all of them. A
          manager adds officers and sub-offices in that office&apos;s branch.
        </p>
        <ul className="mt-4 divide-y divide-slate-100 rounded-md border border-slate-200">
          {row.offices.map((o) => (
            <li key={o.orgId} className="flex flex-wrap items-center gap-3 px-3 py-2.5 text-sm">
              <span className="min-w-0 flex-1">
                <span className="font-medium text-ink">{o.name}</span>
                {o.orgId === row.activeOrgId && <span className="ml-2 text-xs text-slate-500">acting as now</span>}
              </span>
              <label className="flex items-center gap-1.5 text-[13px]">
                <input
                  type="checkbox"
                  checked={o.isManager}
                  disabled={pending || !canTouch(o.orgId)}
                  onChange={(e) =>
                    act(() => setMembershipAction({ accountId: row.id, orgId: o.orgId, isManager: e.target.checked }))
                  }
                  className="h-4 w-4 accent-npp-blue"
                />
                Manager
              </label>
              <button
                type="button"
                disabled={pending || row.offices.length < 2 || !canTouch(o.orgId)}
                onClick={() => act(() => removeMembershipAction(row.id, o.orgId))}
                aria-label={`Remove ${o.name}`}
                title={row.offices.length < 2 ? "Their only office: revoke the account instead" : "Remove from this office"}
                className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-npp-red disabled:opacity-40 disabled:hover:bg-transparent"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>

        {choices.length > 0 && (
          <div className="mt-5">
            <label htmlFor={`add-office-${row.id}`} className="text-sm font-medium text-ink">
              Add to another office
            </label>
            <div className="mt-1.5 flex flex-wrap items-center gap-3">
              <select
                id={`add-office-${row.id}`}
                value={addId}
                onChange={(e) => setAddId(e.target.value)}
                className={`${inputCls} min-w-0 flex-1`}
              >
                {choices.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label} ({LEVEL_LABEL[o.level]})
                  </option>
                ))}
              </select>
              <label className="flex items-center gap-1.5 text-sm">
                <input
                  type="checkbox"
                  checked={addManager}
                  onChange={(e) => setAddManager(e.target.checked)}
                  className="h-4 w-4 accent-npp-blue"
                />
                Manager
              </label>
              <button
                type="button"
                disabled={pending || !addId}
                onClick={() => act(() => setMembershipAction({ accountId: row.id, orgId: addId, isManager: addManager }))}
                className={btn.primary}
              >
                {pending && <Loader2 className="h-4 w-4 animate-spin" />} Add
              </button>
            </div>
          </div>
        )}
        {error && (
          <p role="alert" className="mt-4 text-sm font-medium text-npp-red">
            {error}
          </p>
        )}
        <div className="mt-6 flex justify-end">
          <button type="button" onClick={(e) => e.currentTarget.closest("dialog")?.close()} className={btn.outline}>
            Done
          </button>
        </div>
      </div>
    </dialog>
  );
}