"use client";

import { usePathname } from "next/navigation";

export function CurrentPath({ className }: { className?: string }) {
  const path = usePathname();
  return <span className={className}>{path || "this address"}</span>;
}
