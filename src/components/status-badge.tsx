import type { CommStatus } from "@/lib/enums";

export const STATUS_META: Record<CommStatus, { label: string; cls: string; dot: string }> = {
  DRAFT: { label: "Draft", cls: "bg-slate-100 text-slate-700", dot: "bg-slate-400" },
  PENDING_APPROVAL: { label: "Pending approval", cls: "bg-warn-soft text-warn", dot: "bg-gh-gold" },
  APPROVED: { label: "Approved", cls: "bg-blue-50 text-npp-deep", dot: "bg-npp-blue" },
  PUBLISHED: { label: "Published", cls: "bg-ok-soft text-ok", dot: "bg-ok" },
  REVOKED: { label: "Revoked", cls: "bg-red-50 text-npp-red", dot: "bg-npp-red" },
};

export function StatusBadge({ status }: { status: CommStatus }) {
  const s = STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${s.cls}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} aria-hidden="true" />
      {s.label}
    </span>
  );
}
