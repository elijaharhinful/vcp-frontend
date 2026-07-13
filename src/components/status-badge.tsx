import { Badge } from "@/components/ui/badge";
import { CommunicationDtoStatus } from "@/lib/api/generated/model";

const MAP: Record<
  string,
  { label: string; variant: "default" | "secondary" | "success" | "destructive" | "outline" }
> = {
  [CommunicationDtoStatus.DRAFT]: { label: "Draft", variant: "outline" },
  [CommunicationDtoStatus.PENDING_APPROVAL]: {
    label: "Pending approval",
    variant: "secondary",
  },
  [CommunicationDtoStatus.APPROVED]: { label: "Approved", variant: "default" },
  [CommunicationDtoStatus.PUBLISHED]: { label: "Published", variant: "success" },
  [CommunicationDtoStatus.REVOKED]: { label: "Revoked", variant: "destructive" },
};

export function StatusBadge({ status }: { status: string }) {
  const entry = MAP[status] ?? { label: status, variant: "outline" as const };
  return <Badge variant={entry.variant}>{entry.label}</Badge>;
}
