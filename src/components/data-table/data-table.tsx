"use client";

import { Loader2 } from "lucide-react";
import { useCallback, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface Column<T> {
  id: string;
  header: string;
  /** Rendered in place of the plain header text, e.g. a SortHeader. */
  head?: ReactNode;
  cell: (row: T) => ReactNode;
  hideable?: boolean;
  defaultHidden?: boolean;
  className?: string;
  headClassName?: string;
}

// Column visibility and density are personal preferences, kept per table in localStorage.
const PREFS_EVENT = "vcp-table-prefs";

function subscribePrefs(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(PREFS_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(PREFS_EVENT, cb);
  };
}

export function useTablePrefs(tableId: string, columns: { id: string; defaultHidden?: boolean }[]) {
  const key = `vcp.table.${tableId}`;
  const raw = useSyncExternalStore(
    subscribePrefs,
    () => {
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    () => null,
  );
  const defaults = columns
    .filter((c) => c.defaultHidden)
    .map((c) => c.id)
    .join(",");

  const { hidden, dense } = useMemo(() => {
    try {
      const saved = raw ? (JSON.parse(raw) as { hidden?: string[]; dense?: boolean }) : {};
      return {
        hidden: new Set(saved.hidden ?? defaults.split(",").filter(Boolean)),
        dense: saved.dense === true,
      };
    } catch {
      return { hidden: new Set(defaults.split(",").filter(Boolean)), dense: false };
    }
  }, [raw, defaults]);

  const save = useCallback(
    (h: Set<string>, d: boolean) => {
      try {
        localStorage.setItem(key, JSON.stringify({ hidden: [...h], dense: d }));
        window.dispatchEvent(new Event(PREFS_EVENT));
      } catch {
        // Private mode: preferences simply do not persist.
      }
    },
    [key],
  );

  const toggle = (id: string) => {
    const next = new Set(hidden);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    save(next, dense);
  };
  const setDense = (d: boolean) => save(hidden, d);
  return { hidden, toggle, dense, setDense };
}

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  hidden,
  dense,
  pending,
  empty,
  selection,
  caption,
}: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  hidden: Set<string>;
  dense: boolean;
  pending?: boolean;
  empty: ReactNode;
  caption: string;
  selection?: { selected: Set<string>; setSelected: (s: Set<string>) => void };
}) {
  const visible = columns.filter((c) => !hidden.has(c.id));
  const keys = rows.map(rowKey);
  const allOn = selection && keys.length > 0 && keys.every((k) => selection.selected.has(k));
  const someOn = selection && keys.some((k) => selection.selected.has(k));
  const cellPad = dense ? "px-3 py-2" : "px-3 py-3.5";

  return (
    <div className="relative">
      {pending && (
        <div className="absolute inset-0 z-10 flex items-start justify-center bg-white/50 pt-16" aria-live="polite">
          <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-[13px] font-medium text-slate-700 shadow">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading
          </span>
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-left text-[14px]">
          <caption className="sr-only">{caption}</caption>
          <thead className="sticky top-0 z-[5] bg-slate-50">
            <tr className="border-b border-slate-200">
              {selection && (
                <th scope="col" className={cn("w-10", cellPad)}>
                  <input
                    type="checkbox"
                    aria-label="Select all rows on this page"
                    className="h-4 w-4 accent-npp-blue"
                    checked={Boolean(allOn)}
                    ref={(el) => {
                      if (el) el.indeterminate = Boolean(someOn && !allOn);
                    }}
                    onChange={() => {
                      const next = new Set(selection.selected);
                      if (allOn) keys.forEach((k) => next.delete(k));
                      else keys.forEach((k) => next.add(k));
                      selection.setSelected(next);
                    }}
                  />
                </th>
              )}
              {visible.map((c) => (
                <th
                  key={c.id}
                  scope="col"
                  className={cn(
                    "whitespace-nowrap text-xs font-semibold uppercase tracking-[0.12em] text-slate-600",
                    cellPad,
                    c.headClassName,
                  )}
                >
                  {c.head ?? c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={visible.length + (selection ? 1 : 0)} className="px-4 py-14 text-center">
                  {empty}
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const k = rowKey(row);
                const on = selection?.selected.has(k);
                return (
                  <tr
                    key={k}
                    className={cn(
                      "border-b border-slate-100 transition-colors duration-100 last:border-0 hover:bg-slate-50",
                      on && "bg-blue-50/60 hover:bg-blue-50",
                    )}
                  >
                    {selection && (
                      <td className={cellPad}>
                        <input
                          type="checkbox"
                          aria-label={`Select row ${k}`}
                          className="h-4 w-4 accent-npp-blue"
                          checked={Boolean(on)}
                          onChange={() => {
                            const next = new Set(selection.selected);
                            if (on) next.delete(k);
                            else next.add(k);
                            selection.setSelected(next);
                          }}
                        />
                      </td>
                    )}
                    {visible.map((c) => (
                      <td key={c.id} className={cn("align-middle", cellPad, c.className)}>
                        {c.cell(row)}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// CSV for the rows currently selected or shown. Quotes every field.
export function downloadCsv(filename: string, header: string[], rows: (string | number | null | undefined)[][]) {
  const esc = (v: string | number | null | undefined) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const body = [header, ...rows].map((r) => r.map(esc).join(",")).join("\r\n");
  const blob = new Blob([`\uFEFF${body}`], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
