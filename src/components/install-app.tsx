"use client";

import { Download } from "lucide-react";
import { useSyncExternalStore } from "react";
import { btn } from "@/components/brand";

// Not in TypeScript's DOM types: only Chromium browsers have it.
type InstallPromptEvent = Event & { prompt: () => Promise<{ outcome: "accepted" | "dismissed" }> };

/** prompt: one-tap install. ios / android: the steps by hand. none: installed already, or not a phone. */
type InstallMode = "prompt" | "ios" | "android" | "none";

let promptEvent: InstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    promptEvent = e as InstallPromptEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    promptEvent = null;
    installed = true;
    notify();
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function currentMode(): InstallMode {
  if (installed || window.matchMedia("(display-mode: standalone)").matches) return "none";
  if (promptEvent) return "prompt";
  const ua = navigator.userAgent;
  // iPads report themselves as Macs; only they have a touch screen.
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  if (/Android/.test(ua)) return "android";
  return "none";
}

export function useInstallMode(): InstallMode {
  return useSyncExternalStore(subscribe, currentMode, () => "none");
}

async function install() {
  const event = promptEvent;
  if (!event) return;
  await event.prompt();
  // The browser allows one use per event; the written steps take over if declined.
  promptEvent = null;
  notify();
}

const STEPS: Record<"ios" | "android", string[]> = {
  ios: [
    "Tap the Share button, the square with an arrow. On newer iPhones it is behind the three dots.",
    "Scroll down and tap Add to Home Screen.",
    "Tap Add.",
  ],
  android: ["Open the browser menu, the three dots.", "Tap Install app or Add to Home screen.", "Tap Install."],
};

export function InstallSection() {
  const mode = useInstallMode();
  if (mode === "none") return null;
  return (
    <section id="install" className="scroll-mt-16 border-t border-slate-200" aria-labelledby="install-title">
      <div className="mx-auto flex max-w-6xl flex-col gap-5 px-5 py-10 md:flex-row md:items-center md:justify-between md:px-8">
        <div>
          <h2 id="install-title" className="text-2xl font-black uppercase leading-none tracking-tight">
            Install NPP Verify
          </h2>
          <p className="mt-3 max-w-md text-[16px] leading-relaxed text-slate-600">
            Put it on your home screen and check a message in one tap. No app store needed.
          </p>
        </div>
        {mode === "prompt" ? (
          <button type="button" onClick={install} className={`${btn.primary} md:self-center`}>
            <Download className="h-4 w-4" aria-hidden="true" /> Install app
          </button>
        ) : (
          <ol className="max-w-md list-decimal space-y-2 pl-5 text-[16px] leading-relaxed text-slate-700 marker:font-bold marker:text-ink">
            {STEPS[mode].map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
