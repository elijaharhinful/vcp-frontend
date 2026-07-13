import { ShieldCheck } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/utils";

// NPP VCP wordmark. Shield reads as verification/trust without leaning on the
// party logo (which we do not have licensed assets for).
export function Wordmark({
  className,
  href = "/",
}: {
  className?: string;
  href?: string;
}) {
  return (
    <Link
      href={href}
      className={cn("inline-flex items-center gap-2 font-heading", className)}
    >
      <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
        <ShieldCheck className="size-5" />
      </span>
      <span className="flex flex-col leading-none">
        <span className="text-sm font-bold tracking-tight text-foreground">
          NPP Verify
        </span>
        <span className="text-[10px] font-medium uppercase tracking-widest text-muted-foreground">
          Verified Comms
        </span>
      </span>
    </Link>
  );
}
