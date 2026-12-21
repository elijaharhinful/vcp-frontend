"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useTransition } from "react";

type Patch = Record<string, string | string[] | number | null | undefined>;

// Every filter, sort and page lives in the URL, so a filtered view can be
// bookmarked, shared with a colleague, or restored with the back button.
export function useTableUrl() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [pending, startTransition] = useTransition();

  const get = useCallback((k: string) => sp.get(k) ?? "", [sp]);
  const getList = useCallback((k: string) => (sp.get(k) ?? "").split(",").filter(Boolean), [sp]);

  const set = useCallback(
    (patch: Patch, opts: { keepPage?: boolean } = {}) => {
      const next = new URLSearchParams(sp.toString());
      for (const [k, v] of Object.entries(patch)) {
        const s = Array.isArray(v) ? v.join(",") : v == null ? "" : String(v);
        if (s) next.set(k, s);
        else next.delete(k);
      }
      if (!opts.keepPage) next.delete("page");
      const qs = next.toString();
      startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
    },
    [sp, pathname, router],
  );

  const reset = useCallback(
    (keep: string[] = []) => {
      const next = new URLSearchParams();
      for (const k of keep) {
        const v = sp.get(k);
        if (v) next.set(k, v);
      }
      const qs = next.toString();
      startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
    },
    [sp, pathname, router],
  );

  return { get, getList, set, reset, pending, searchParams: sp };
}
