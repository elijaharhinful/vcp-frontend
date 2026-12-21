"use client";

import { Ban, Bell, Check, CheckCheck, CircleCheck, Send } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { Notifications, NotificationUpdate } from "@/server/notifications";

const POLL_MS = 60_000;

function ago(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  const d = Math.floor(s / 86400);
  return d === 1 ? "yesterday" : `${d} days ago`;
}

const UPDATE_TEXT: Record<NotificationUpdate["action"], { verb: string; Icon: typeof Check; tone: string }> = {
  APPROVED: { verb: "approved", Icon: CircleCheck, tone: "text-ok" },
  PUBLISHED: { verb: "published", Icon: Send, tone: "text-npp-blue" },
  REVOKED: { verb: "withdrew", Icon: Ban, tone: "text-npp-red" },
};

function post(body: { all: true } | { id: string }) {
  return fetch("/api/notifications", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).catch(() => undefined);
}

/**
 * Bell in the communicator header.
 * "To do" is live work: messages you can approve (the ones you were asked
 * about first) and your approved messages waiting to be published. It clears
 * itself as the work gets done. "Updates" are things other people did to your
 * messages; they stay unread until you open one, tick it, or mark all as read.
 */
export function NotificationBell() {
  const path = usePathname();
  const panelId = useId();
  const [data, setData] = useState<Notifications | null>(null);
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === path;
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/notifications", { cache: "no-store" });
      if (r.ok) setData((await r.json()) as Notifications);
    } catch {
      // Offline or signed out: keep what we had.
    }
  }, []);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const timer = setInterval(load, POLL_MS);
    const onFocus = () => load();
    window.addEventListener("focus", onFocus);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [load, path]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpenAt(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenAt(null);
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function markRead(key: string) {
    setData((d) =>
      d
        ? {
            ...d,
            updates: d.updates.map((u) => (u.key === key ? { ...u, unread: false } : u)),
            unread: d.updates.filter((u) => u.unread && u.key !== key).length,
          }
        : d,
    );
    void post({ id: key });
  }

  function markAllRead() {
    setData((d) =>
      d
        ? {
            ...d,
            todos: d.todos.map((t) => ({ ...t, unread: false })),
            todoUnread: 0,
            updates: d.updates.map((u) => ({ ...u, unread: false })),
            unread: 0,
          }
        : d,
    );
    void post({ all: true });
  }

  // The badge counts what is new; to-dos stay listed until they are done.
  const count = (data?.todoUnread ?? 0) + (data?.unread ?? 0);
  const label = count === 0 ? "Notifications" : `Notifications, ${count} new`;
  const close = () => setOpenAt(null);

  return (
    <div ref={wrap} className="relative">
      <button
        ref={button}
        type="button"
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          if (open) return close();
          setOpenAt(path);
          void load();
        }}
        className={cn(
          "relative flex h-10 w-10 items-center justify-center rounded-full text-slate-600 transition-colors duration-150 hover:bg-slate-100 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-npp-blue",
          open && "bg-slate-100 text-ink",
        )}
      >
        <Bell className="h-5 w-5" aria-hidden="true" />
        {count > 0 && (
          <span
            className="absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-npp-red px-1 text-[11px] font-bold leading-none text-white ring-2 ring-white"
            aria-hidden="true"
          >
            {count > 99 ? "99+" : count}
          </span>
        )}
      </button>

      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-label="Notifications"
          className="absolute right-0 top-full z-40 mt-2 flex w-[min(25rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-[0_16px_40px_-16px_rgba(15,23,43,0.35)] max-sm:fixed max-sm:inset-x-3 max-sm:top-16 max-sm:w-auto"
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
            <h2 className="text-[15px] font-bold text-ink">Notifications</h2>
            <button
              type="button"
              onClick={markAllRead}
              disabled={count === 0}
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold text-npp-blue transition-colors duration-150 hover:bg-npp-blue/5 disabled:pointer-events-none disabled:text-slate-400"
            >
              <CheckCheck className="h-4 w-4" aria-hidden="true" /> Mark all as read
            </button>
          </div>

          <div className="max-h-[min(30rem,65vh)] overflow-y-auto">
            {!data ? (
              <p className="px-4 py-6 text-sm text-slate-500">Loading</p>
            ) : (
              <>
                <section aria-labelledby={`${panelId}-todo`}>
                  <h3
                    id={`${panelId}-todo`}
                    className="flex items-center gap-2 px-4 pb-1 pt-3 text-xs font-semibold text-slate-600"
                  >
                    To do
                    {data.todoCount > 0 && (
                      <span className="rounded-full bg-npp-red/10 px-1.5 py-0.5 text-[11px] font-bold text-npp-red">
                        {data.todoCount}
                      </span>
                    )}
                  </h3>
                  {data.todos.length === 0 ? (
                    <p className="px-4 pb-3 text-sm text-slate-600">You are all caught up.</p>
                  ) : (
                    <ul className="pb-1">
                      {data.todos.map((t) => (
                        <li key={`${t.kind}-${t.id}`}>
                          <Link
                            href={`/communicator/${t.id}`}
                            onClick={close}
                            className="flex gap-3 px-4 py-2.5 transition-colors duration-150 hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-none"
                          >
                            <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", t.unread ? "bg-gh-gold" : "bg-slate-300")} aria-hidden="true" />
                            <span className="min-w-0 flex-1 text-sm leading-snug">
                              <span className="block font-medium text-ink">
                                {t.kind === "approve" ? "Approve" : "Publish"}: {t.title}
                              </span>
                              <span className="block text-xs text-slate-600">
                                {t.kind === "approve" ? `From ${t.who ?? "an officer"}` : "Approved and ready to publish"} ·{" "}
                                {ago(t.at)}
                              </span>
                            </span>
                            {t.asked && (
                              <span className="h-fit shrink-0 rounded-full bg-npp-blue px-2 py-0.5 text-[11px] font-semibold text-white">
                                Asked you
                              </span>
                            )}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                  {data.todoCount > data.todos.length && (
                    <Link
                      href="/communicator?status=PENDING_APPROVAL"
                      onClick={close}
                      className="block px-4 pb-3 text-xs font-semibold text-npp-blue hover:underline"
                    >
                      See all {data.todoCount}
                    </Link>
                  )}
                </section>

                <section aria-labelledby={`${panelId}-updates`} className="border-t border-slate-200">
                  <h3 id={`${panelId}-updates`} className="px-4 pb-1 pt-3 text-xs font-semibold text-slate-600">
                    Updates on your messages
                  </h3>
                  {data.updates.length === 0 ? (
                    <p className="px-4 pb-4 text-sm text-slate-600">
                      Nothing yet. Approvals, publishing and withdrawals of your messages show up here.
                    </p>
                  ) : (
                    <ul className="pb-1.5">
                      {data.updates.map((u) => {
                        const t = UPDATE_TEXT[u.action];
                        return (
                          <li key={u.key} className={cn("group relative", u.unread && "bg-npp-blue/[0.04]")}>
                            <Link
                              href={`/communicator/${u.id}`}
                              onClick={() => {
                                if (u.unread) markRead(u.key);
                                close();
                              }}
                              className="flex gap-3 py-2.5 pl-4 pr-12 transition-colors duration-150 hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-none"
                            >
                              <t.Icon className={cn("mt-0.5 h-4 w-4 shrink-0", t.tone)} aria-hidden="true" />
                              <span className="min-w-0 flex-1 text-sm leading-snug">
                                <span className={cn("block", u.unread ? "text-ink" : "text-slate-700")}>
                                  <span className="font-medium">{u.who ?? "Someone"}</span> {t.verb}{" "}
                                  <span className={u.unread ? "font-semibold" : "font-medium"}>{u.title}</span>
                                </span>
                                {u.reason && (
                                  <span className="block truncate text-xs text-slate-600">&ldquo;{u.reason}&rdquo;</span>
                                )}
                                <span className="block text-xs text-slate-500">{ago(u.at)}</span>
                              </span>
                            </Link>
                            {u.unread && (
                              <button
                                type="button"
                                onClick={() => markRead(u.key)}
                                title="Mark as read"
                                aria-label={`Mark "${u.title}" as read`}
                                className="absolute right-3 top-2.5 flex h-7 w-7 items-center justify-center rounded-full text-npp-blue transition-colors duration-150 hover:bg-npp-blue/10"
                              >
                                <span className="h-2 w-2 rounded-full bg-npp-blue group-hover:hidden group-focus-within:hidden" aria-hidden="true" />
                                <Check className="hidden h-4 w-4 group-hover:block group-focus-within:block" aria-hidden="true" />
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              </>
            )}
          </div>

          <Link
            href="/communicator"
            onClick={close}
            className="border-t border-slate-200 px-4 py-2.5 text-center text-xs font-semibold text-npp-blue transition-colors duration-150 hover:bg-slate-50"
          >
            Open all communications
          </Link>
        </div>
      )}
    </div>
  );
}
