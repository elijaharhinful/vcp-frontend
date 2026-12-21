"use client";

import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CalendarRange,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Columns3,
  PlusCircle,
  Rows3,
  Search,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { Popover } from "./popover";
import type { useTableUrl } from "./use-table-url";

type Url = ReturnType<typeof useTableUrl>;

const chip =
  "inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md border border-dashed border-slate-300 bg-white px-3 text-[13px] font-medium text-slate-700 transition-colors duration-150 hover:border-slate-400 hover:text-ink";

// ---- Search ------------------------------------------------------------------

export function SearchBox({ url, param = "q", placeholder }: { url: Url; param?: string; placeholder: string }) {
  const current = url.get(param);
  const [value, setValue] = useState(current);
  // Follow the URL when it changes from outside (Reset, back button).
  const [seen, setSeen] = useState(current);
  if (seen !== current) {
    setSeen(current);
    setValue(current);
  }
  useEffect(() => {
    if (value === current) return;
    const t = setTimeout(() => url.set({ [param]: value }), 300);
    return () => clearTimeout(t);
  }, [value, current, param, url]);

  return (
    <div className="relative w-full sm:w-72">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
      <input
        type="search"
        aria-label={placeholder}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        className="h-9 w-full rounded-md border border-slate-300 bg-white pl-9 pr-8 text-[14px] text-ink outline-none transition-colors duration-150 placeholder:text-slate-400 focus:border-npp-blue"
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => setValue("")}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-ink"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

// ---- Faceted multi-select filter (with counts) -------------------------------

export interface FacetOption {
  value: string;
  label: string;
  count?: number;
}

export function FacetFilter({
  url,
  param,
  title,
  options,
  single = false,
}: {
  url: Url;
  param: string;
  title: string;
  options: FacetOption[];
  single?: boolean;
}) {
  const selected = url.getList(param);
  const toggle = (v: string) => {
    if (single) return url.set({ [param]: selected.includes(v) ? null : v });
    const next = selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v];
    url.set({ [param]: next });
  };
  const labels = options.filter((o) => selected.includes(o.value)).map((o) => o.label);

  return (
    <Popover
      triggerClassName={cn(chip, selected.length && "border-solid border-slate-400 text-ink")}
      trigger={
        <>
          <PlusCircle className="h-4 w-4" aria-hidden="true" />
          {title}
          {selected.length > 0 && (
            <>
              <span className="mx-0.5 h-4 w-px bg-slate-300" aria-hidden="true" />
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[12px] font-semibold text-ink">
                {labels.length > 2 ? `${labels.length} selected` : labels.join(", ")}
              </span>
            </>
          )}
        </>
      }
    >
      <div role="listbox" aria-multiselectable={!single} aria-label={title} className="max-h-72 overflow-y-auto">
        {options.map((o) => {
          const on = selected.includes(o.value);
          return (
            <button
              key={o.value}
              type="button"
              role="option"
              aria-selected={on}
              onClick={() => toggle(o.value)}
              className="flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-left text-[14px] text-ink hover:bg-slate-100"
            >
              <span
                className={cn(
                  "flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                  on ? "border-npp-blue bg-npp-blue text-white" : "border-slate-300",
                )}
                aria-hidden="true"
              >
                {on && <Check className="h-3 w-3" strokeWidth={3} />}
              </span>
              <span className="flex-1">{o.label}</span>
              {o.count !== undefined && (
                <span className="font-mono text-[12px] tabular-nums text-slate-500">{o.count}</span>
              )}
            </button>
          );
        })}
      </div>
      {selected.length > 0 && (
        <button
          type="button"
          onClick={() => url.set({ [param]: null })}
          className="mt-1 w-full border-t border-slate-100 px-2 pt-2 pb-1 text-center text-[13px] font-medium text-slate-600 hover:text-ink"
        >
          Clear filter
        </button>
      )}
    </Popover>
  );
}

// ---- Date range ----------------------------------------------------------------

const PRESETS: { label: string; days: number }[] = [
  { label: "Today", days: 0 },
  { label: "Last 7 days", days: 6 },
  { label: "Last 30 days", days: 29 },
  { label: "Last 90 days", days: 89 },
];

function ymd(d: Date) {
  return d.toISOString().slice(0, 10);
}

export function DateRangeFilter({ url, title = "Created" }: { url: Url; title?: string }) {
  const from = url.get("from");
  const to = url.get("to");
  const active = Boolean(from || to);
  const summary = from && to ? `${from} to ${to}` : from ? `from ${from}` : to ? `until ${to}` : "";

  return (
    <Popover
      triggerClassName={cn(chip, active && "border-solid border-slate-400 text-ink")}
      panelClassName="w-72 p-3"
      trigger={
        <>
          <CalendarRange className="h-4 w-4" aria-hidden="true" />
          {title}
          {active && (
            <>
              <span className="mx-0.5 h-4 w-px bg-slate-300" aria-hidden="true" />
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[12px] font-semibold text-ink">{summary}</span>
            </>
          )}
        </>
      }
    >
      {(close) => (
        <div>
          <div className="grid grid-cols-2 gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  const now = new Date();
                  const start = new Date(now);
                  start.setUTCDate(now.getUTCDate() - p.days);
                  url.set({ from: ymd(start), to: ymd(now) });
                  close();
                }}
                className="rounded-md border border-slate-200 px-2 py-1.5 text-[13px] text-ink hover:border-slate-400"
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <label className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-600">
              From
              <input
                type="date"
                value={from}
                max={to || undefined}
                onChange={(e) => url.set({ from: e.target.value })}
                className="mt-1 h-9 w-full rounded-md border border-slate-300 px-2 text-[13px] font-normal normal-case tracking-normal text-ink outline-none focus:border-npp-blue"
              />
            </label>
            <label className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-600">
              To
              <input
                type="date"
                value={to}
                min={from || undefined}
                onChange={(e) => url.set({ to: e.target.value })}
                className="mt-1 h-9 w-full rounded-md border border-slate-300 px-2 text-[13px] font-normal normal-case tracking-normal text-ink outline-none focus:border-npp-blue"
              />
            </label>
          </div>
          {active && (
            <button
              type="button"
              onClick={() => {
                url.set({ from: null, to: null });
                close();
              }}
              className="mt-3 w-full text-center text-[13px] font-medium text-slate-600 hover:text-ink"
            >
              Clear dates
            </button>
          )}
        </div>
      )}
    </Popover>
  );
}

export function ResetFilters({ url, params }: { url: Url; params: string[] }) {
  const any = params.some((p) => url.get(p));
  if (!any) return null;
  return (
    <button
      type="button"
      onClick={() => url.reset(["sort", "dir", "size"])}
      className="inline-flex h-9 items-center gap-1 rounded-md px-2.5 text-[13px] font-medium text-slate-600 hover:bg-slate-100 hover:text-ink"
    >
      Reset <X className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}

// ---- View options: columns + density -------------------------------------------

export function ViewOptions({
  columns,
  hidden,
  toggle,
  dense,
  setDense,
}: {
  columns: { id: string; header: string; hideable?: boolean }[];
  hidden: Set<string>;
  toggle: (id: string) => void;
  dense: boolean;
  setDense: (d: boolean) => void;
}) {
  return (
    <Popover
      align="end"
      label="View options"
      triggerClassName="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-[13px] font-medium text-slate-700 hover:border-slate-400 hover:text-ink"
      trigger={
        <>
          <Columns3 className="h-4 w-4" aria-hidden="true" /> View <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
        </>
      }
    >
      <p className="px-2 pb-1 pt-1 text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">Columns</p>
      {columns
        .filter((c) => c.hideable !== false)
        .map((c) => {
          const on = !hidden.has(c.id);
          return (
            <button
              key={c.id}
              type="button"
              role="menuitemcheckbox"
              aria-checked={on}
              onClick={() => toggle(c.id)}
              className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-[14px] text-ink hover:bg-slate-100"
            >
              <span className="flex h-4 w-4 items-center justify-center" aria-hidden="true">
                {on && <Check className="h-4 w-4 text-npp-blue" />}
              </span>
              {c.header}
            </button>
          );
        })}
      <div className="mt-1 border-t border-slate-100 pt-1">
        <button
          type="button"
          role="menuitemcheckbox"
          aria-checked={dense}
          onClick={() => setDense(!dense)}
          className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-[14px] text-ink hover:bg-slate-100"
        >
          <Rows3 className="h-4 w-4 text-slate-500" aria-hidden="true" />
          Compact rows
          {dense && <Check className="ml-auto h-4 w-4 text-npp-blue" aria-hidden="true" />}
        </button>
      </div>
    </Popover>
  );
}

// ---- Sortable header ------------------------------------------------------------

export function SortHeader({ url, id, children }: { url: Url; id: string; children: React.ReactNode }) {
  const sort = url.get("sort");
  const dir = url.get("dir") === "asc" ? "asc" : "desc";
  const active = sort === id;
  const Icon = !active ? ArrowUpDown : dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <button
      type="button"
      onClick={() => url.set({ sort: id, dir: active && dir === "desc" ? "asc" : "desc" }, { keepPage: true })}
      className={cn(
        "-ml-2 inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-semibold uppercase tracking-[0.12em] hover:bg-slate-100",
        active && "text-ink",
      )}
      aria-label={`Sort by ${typeof children === "string" ? children : id}`}
    >
      {children}
      <Icon className={cn("h-3.5 w-3.5", active ? "text-npp-blue" : "text-slate-400")} aria-hidden="true" />
    </button>
  );
}

// ---- Pagination -------------------------------------------------------------------

function pageList(page: number, count: number): (number | "gap")[] {
  if (count <= 7) return Array.from({ length: count }, (_, i) => i + 1);
  const out: (number | "gap")[] = [1];
  const start = Math.max(2, page - 1);
  const end = Math.min(count - 1, page + 1);
  if (start > 2) out.push("gap");
  for (let i = start; i <= end; i++) out.push(i);
  if (end < count - 1) out.push("gap");
  out.push(count);
  return out;
}

export function Pagination({
  url,
  page,
  pageCount,
  pageSize,
  total,
  sizes = [10, 20, 50, 100],
  selected = 0,
}: {
  url: Url;
  page: number;
  pageCount: number;
  pageSize: number;
  total: number;
  sizes?: number[];
  selected?: number;
}) {
  const go = (p: number) => url.set({ page: p === 1 ? null : p }, { keepPage: true });
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const nav =
    "inline-flex h-8 min-w-8 items-center justify-center rounded-md border border-slate-300 bg-white px-2 text-[13px] text-ink hover:border-slate-400 disabled:pointer-events-none disabled:opacity-40";

  return (
    <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-3 text-[13px] text-slate-600 lg:flex-row lg:items-center lg:justify-between">
      <p className="tabular-nums">
        {selected > 0 && <span className="mr-2 font-semibold text-ink">{selected} selected ·</span>}
        Showing <span className="font-semibold text-ink">{from}</span>-<span className="font-semibold text-ink">{to}</span> of{" "}
        <span className="font-semibold text-ink">{total}</span>
      </p>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <label className="flex items-center gap-2">
          Rows per page
          <select
            value={pageSize}
            onChange={(e) => url.set({ size: e.target.value })}
            className="h-8 rounded-md border border-slate-300 bg-white px-2 text-[13px] text-ink outline-none focus:border-npp-blue"
          >
            {sizes.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <span className="tabular-nums">
          Page {page} of {pageCount}
        </span>
        <nav className="flex items-center gap-1" aria-label="Pagination">
          <button type="button" className={nav} onClick={() => go(1)} disabled={page <= 1} aria-label="First page">
            <ChevronsLeft className="h-4 w-4" />
          </button>
          <button type="button" className={nav} onClick={() => go(page - 1)} disabled={page <= 1} aria-label="Previous page">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="hidden items-center gap-1 sm:flex">
            {pageList(page, pageCount).map((p, i) =>
              p === "gap" ? (
                <span key={`g${i}`} className="px-1 text-slate-400">
                  …
                </span>
              ) : (
                <button
                  key={p}
                  type="button"
                  onClick={() => go(p)}
                  aria-current={p === page ? "page" : undefined}
                  className={cn(nav, p === page && "border-ink bg-ink text-white hover:border-ink")}
                >
                  {p}
                </button>
              ),
            )}
          </span>
          <button
            type="button"
            className={nav}
            onClick={() => go(page + 1)}
            disabled={page >= pageCount}
            aria-label="Next page"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            className={nav}
            onClick={() => go(pageCount)}
            disabled={page >= pageCount}
            aria-label="Last page"
          >
            <ChevronsRight className="h-4 w-4" />
          </button>
        </nav>
      </div>
    </div>
  );
}
