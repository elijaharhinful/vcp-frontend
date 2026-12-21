"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function NavTabs({ tabs }: { tabs: { href: string; label: string }[] }) {
  const path = usePathname();
  const isActive = (href: string) =>
    href === "/communicator"
      ? path === "/communicator" || /^\/communicator\/(new|[A-Za-z0-9]{12})(\/|$)/.test(path)
      : path.startsWith(href);
  return (
    <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-5 md:px-8" aria-label="Communicator">
      {tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={isActive(t.href) ? "page" : undefined}
          className={cn(
            "relative shrink-0 whitespace-nowrap px-3 py-3 text-xs font-semibold uppercase tracking-[0.14em] transition-colors duration-150",
            isActive(t.href)
              ? "text-ink after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:bg-npp-red"
              : "text-slate-600 hover:text-ink",
          )}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
