// Server-side parsing of the table URL state written by useTableUrl.

export type RawSearchParams = Record<string, string | string[] | undefined>;

export function one(sp: RawSearchParams, key: string): string | undefined {
  const v = sp[key];
  const s = Array.isArray(v) ? v[0] : v;
  return s && s.trim() ? s.trim() : undefined;
}

export function list<T extends string>(sp: RawSearchParams, key: string, allowed: readonly T[]): T[] {
  const raw = one(sp, key);
  if (!raw) return [];
  return raw.split(",").filter((x): x is T => (allowed as readonly string[]).includes(x));
}

export function int(sp: RawSearchParams, key: string, fallback: number): number {
  const n = Number.parseInt(one(sp, key) ?? "", 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

// yyyy-mm-dd from a date input. "to" is inclusive, so it runs to the end of that day (Accra is UTC).
export function dateParam(sp: RawSearchParams, key: string, endOfDay = false): Date | undefined {
  const raw = one(sp, key);
  if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return undefined;
  const d = new Date(`${raw}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}Z`);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

export function pick<T extends string>(value: string | undefined, allowed: readonly T[], fallback: T): T {
  return value && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}
