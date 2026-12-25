"use client";

import { Check, ChevronDown, Loader2, LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { switchOfficeAction } from "@/app/communicator/actions";
import { useInstallMode } from "@/components/install-app";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

type MenuLink = { href: string; label: string };

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1][0] ?? "") : "";
  return (first + last).toUpperCase();
}

/**
 * Avatar button with the officer's name. Opens a small menu: a link or two
 * and Sign out. Closes on outside click, Escape and navigation.
 */
export function AccountMenu({
  name,
  subtitle,
  isAdmin = false,
  links,
  offices = [],
  activeOrgId = null,
}: {
  name: string;
  subtitle?: string;
  isAdmin?: boolean;
  links: MenuLink[];
  /** Offices this person belongs to; with two or more they can switch. */
  offices?: { id: string; name: string }[];
  activeOrgId?: string | null;
}) {
  const router = useRouter();
  const path = usePathname();
  const menuId = useId();
  // Remember the path the menu was opened on, so it closes when the route changes.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === path;
  const setOpen = (next: boolean) => setOpenAt(next ? path : null);
  const installMode = useInstallMode();
  const [busy, setBusy] = useState(false);
  const [switching, setSwitching] = useState<string | null>(null);

  async function switchTo(id: string) {
    if (id === activeOrgId) return setOpen(false);
    setSwitching(id);
    const res = await switchOfficeAction(id);
    setSwitching(null);
    setOpen(false);
    if (res.ok) {
      // Messages of the old office may be out of reach now: start from the list.
      router.push("/communicator");
      router.refresh();
    }
  }
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector<HTMLElement>("[role^=menuitem]")?.focus();
    const onPointer = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpenAt(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenAt(null);
        button.current?.focus();
        return;
      }
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      const items = Array.from(menu.current?.querySelectorAll<HTMLElement>("[role^=menuitem]") ?? []);
      if (items.length === 0) return;
      e.preventDefault();
      const at = items.indexOf(document.activeElement as HTMLElement);
      const next = e.key === "ArrowDown" ? (at + 1) % items.length : (at - 1 + items.length) % items.length;
      items[next]?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function signOut() {
    setBusy(true);
    await authClient.signOut();
    setOpen(false);
    router.replace("/login");
    router.refresh();
  }

  const itemCls =
    "flex w-full items-center gap-2.5 rounded-md px-3 py-2.5 text-left text-sm font-medium text-ink outline-none transition-colors duration-150 hover:bg-slate-100 focus-visible:bg-slate-100";

  return (
    <div ref={wrap} className="relative">
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen(!open)}
        className="-mr-2 flex items-center gap-2.5 rounded-full py-1 pl-1 pr-2 transition-colors duration-150 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-npp-blue"
      >
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-npp-blue text-[13px] font-bold tracking-wide text-white"
          aria-hidden="true"
        >
          {initials(name)}
        </span>
        <span className="hidden max-w-[12rem] truncate text-sm font-semibold text-ink sm:block">{name}</span>
        <span className="sr-only sm:hidden">Account menu for {name}</span>
        <ChevronDown
          className={cn("h-4 w-4 text-slate-500 transition-transform duration-150", open && "rotate-180")}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          ref={menu}
          id={menuId}
          role="menu"
          aria-label="Account"
          className="absolute right-0 top-full z-40 mt-2 w-64 rounded-lg border border-slate-200 bg-white p-1.5 shadow-[0_16px_40px_-16px_rgba(15,23,43,0.35)]"
        >
          <div className="px-3 pb-2.5 pt-2">
            <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-ink">
              <span className="truncate">{name}</span>
              {isAdmin && (
                <span className="shrink-0 rounded bg-ink px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.1em] text-white">
                  Admin
                </span>
              )}
            </p>
            {subtitle && <p className="mt-0.5 text-xs leading-snug text-slate-600">{subtitle}</p>}
          </div>
          {offices.length > 1 && (
            <div className="border-t border-slate-200 py-1.5" role="group" aria-label="Act as office">
              <p className="px-3 pb-1 pt-1 text-xs font-semibold text-slate-500">Act as</p>
              {offices.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={o.id === activeOrgId}
                  disabled={switching !== null}
                  onClick={() => switchTo(o.id)}
                  className={cn(itemCls, "items-start font-normal")}
                >
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center" aria-hidden="true">
                    {switching === o.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      o.id === activeOrgId && <Check className="h-4 w-4 text-npp-blue" />
                    )}
                  </span>
                  <span className={cn("leading-snug", o.id === activeOrgId && "font-semibold")}>{o.name}</span>
                </button>
              ))}
            </div>
          )}
          <div className="border-t border-slate-200 pt-1.5">
            {links.map((l) => (
              <Link key={l.href} href={l.href} role="menuitem" className={itemCls} onClick={() => setOpen(false)}>
                {l.label}
              </Link>
            ))}
            {installMode !== "none" && (
              <Link href="/#install" role="menuitem" className={itemCls} onClick={() => setOpen(false)}>
                Install the app
              </Link>
            )}
            <button type="button" role="menuitem" disabled={busy} onClick={signOut} className={cn(itemCls, "text-npp-red")}>
              <LogOut className="h-4 w-4" aria-hidden="true" />
              {busy ? "Signing out" : "Sign out"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Right side of the public header. Read on the client so public pages stay
 * static and cached: a login link when signed out, the account menu when signed in.
 */
export function HeaderAuth() {
  const { data, isPending } = authClient.useSession();
  if (isPending) return <span className="h-9 w-9" aria-hidden="true" />;
  if (data?.user) {
    const role = (data.user as { role?: string | null }).role;
    return (
      <AccountMenu
        name={data.user.name || "Communicator"}
        isAdmin={role === "admin"}
        links={[
          { href: "/communicator", label: "Open dashboard" },
          { href: "/communicator/profile", label: "Profile and password" },
        ]}
      />
    );
  }
  return (
    <Link
      href="/login"
      className="whitespace-nowrap rounded-md px-2 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-slate-600 transition-colors duration-150 hover:text-npp-blue"
    >
      <span className="sm:hidden">Log in</span>
      <span className="hidden sm:inline">Communicator login</span>
    </Link>
  );
}

/** Home page call-to-action: log in, or straight back to the dashboard. */
export function CommunicatorCta({ className }: { className: string }) {
  const { data } = authClient.useSession();
  return (
    <Link href={data?.user ? "/communicator" : "/login"} className={className}>
      {data?.user ? "Open dashboard" : "Communicator login"}
    </Link>
  );
}
