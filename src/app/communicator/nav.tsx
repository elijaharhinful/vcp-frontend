"use client";

import { LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { btn } from "@/components/brand";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

export function NavTabs({ tabs }: { tabs: { href: string; label: string }[] }) {
  const path = usePathname();
  const isActive = (href: string) =>
    href === "/communicator"
      ? path === "/communicator" || /^\/communicator\/(new|[A-Za-z0-9]{6,24})(\/|$)/.test(path)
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

export function SignOutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await authClient.signOut();
        router.replace("/login");
        router.refresh();
      }}
      className={`${btn.ghost} -mr-3 text-slate-600`}
    >
      <LogOut className="h-4 w-4" aria-hidden="true" /> {busy ? "Signing out" : "Sign out"}
    </button>
  );
}
