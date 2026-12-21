"use client";

import { ArrowLeft, Loader2, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Brush, btn } from "@/components/brand";
import { PasswordInput } from "@/components/password-input";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

type Mode = "phone" | "email";

// Ghana numbers typed as 024..., 24..., or +233... all become +233XXXXXXXXX.
function toE164(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("233")) return `+${digits}`;
  return `+233${digits.replace(/^0/, "")}`;
}

function friendly(message: string | undefined, status?: number): string {
  if (status === 429) return "Too many attempts. Wait five minutes and try again.";
  const m = (message ?? "").toLowerCase();
  if (m.includes("banned")) return "This account has been revoked. Contact your constituency secretary.";
  if (m.includes("invalid") && m.includes("code")) return "That code is wrong or has expired. Codes change every 30 seconds.";
  if (m.includes("invalid")) return "That phone number or email and password do not match an account.";
  return message || "Sign-in failed. Try again.";
}

export function LoginForm({ returnTo = "/communicator" }: { returnTo?: string }) {
  const router = useRouter();
  const [step, setStep] = useState<"credentials" | "code">("credentials");
  const [mode, setMode] = useState<Mode>("phone");
  const [who, setWho] = useState("");
  const [password, setPassword] = useState("");
  const [digits, setDigits] = useState(["", "", "", "", "", ""]);
  const [trust, setTrust] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const codeRefs = useRef<(HTMLInputElement | null)[]>([]);

  const done = () => {
    router.replace(returnTo);
    router.refresh();
  };

  async function submitCredentials(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const res =
      mode === "phone"
        ? await authClient.signIn.phoneNumber({ phoneNumber: toE164(who), password })
        : await authClient.signIn.email({ email: who.trim(), password });
    setBusy(false);
    if (res.error) return setError(friendly(res.error.message, res.error.status));
    const data = res.data as { twoFactorRedirect?: boolean } | null;
    if (data?.twoFactorRedirect) {
      setStep("code");
      setTimeout(() => codeRefs.current[0]?.focus(), 0);
      return;
    }
    done();
  }

  async function submitCode(code: string) {
    if (code.length !== 6) return;
    setError(null);
    setBusy(true);
    const res = await authClient.twoFactor.verifyTotp({ code, trustDevice: trust });
    setBusy(false);
    if (res.error) {
      setDigits(["", "", "", "", "", ""]);
      codeRefs.current[0]?.focus();
      return setError(friendly(res.error.message, res.error.status));
    }
    done();
  }

  if (step === "code") {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitCode(digits.join(""));
        }}
      >
        <button type="button" onClick={() => setStep("credentials")} className={`${btn.ghost} -ml-3 -mt-2`}>
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
        <ShieldCheck className="mt-3 h-8 w-8 text-npp-blue" aria-hidden="true" />
        <h1 className="mt-3 text-2xl font-black uppercase leading-none tracking-tight">Authenticator code</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-slate-600">
          Enter the 6-digit code from your authenticator app for{" "}
          <span className="font-semibold text-ink">{mode === "phone" ? toE164(who) : who}</span>.
        </p>
        <fieldset className="mt-6 grid grid-cols-6 gap-2">
          <legend className="sr-only">6-digit code</legend>
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => {
                codeRefs.current[i] = el;
              }}
              value={d}
              inputMode="numeric"
              autoComplete={i === 0 ? "one-time-code" : "off"}
              maxLength={6}
              aria-label={`Digit ${i + 1}`}
              onPaste={(e) => {
                const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
                if (pasted.length === 6) {
                  e.preventDefault();
                  setDigits(pasted.split(""));
                  submitCode(pasted);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Backspace" && !digits[i] && i > 0) codeRefs.current[i - 1]?.focus();
              }}
              onChange={(e) => {
                const v = e.target.value.replace(/\D/g, "");
                const next = [...digits];
                if (v.length > 1) {
                  v.slice(0, 6 - i)
                    .split("")
                    .forEach((c, k) => (next[i + k] = c));
                } else next[i] = v;
                setDigits(next);
                const firstEmpty = next.findIndex((x) => !x);
                if (firstEmpty === -1) submitCode(next.join(""));
                else if (v) codeRefs.current[Math.min(firstEmpty, 5)]?.focus();
              }}
              className={cn(
                "h-14 w-full min-w-0 rounded-md border-2 text-center font-mono text-2xl font-semibold outline-none focus:border-npp-blue",
                error ? "border-npp-red" : "border-slate-300",
              )}
            />
          ))}
        </fieldset>
        <label className="mt-4 flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={trust} onChange={(e) => setTrust(e.target.checked)} className="h-4 w-4" />
          Trust this device for 30 days
        </label>
        {error && (
          <p role="alert" className="mt-3 text-sm font-medium text-npp-red">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy} className={`${btn.primary} mt-6 w-full`}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          {busy ? "Signing in" : "Sign in"}
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={submitCredentials}>
      <h1 className="text-3xl font-black uppercase leading-none tracking-tight">Communicator login</h1>
      <Brush className="mt-2 w-36" />
      <p className="mt-4 text-[15px] leading-relaxed text-slate-600">
        For HQ, constituency and polling-station officers with an issued account.
      </p>

      <div role="tablist" className="mt-6 grid grid-cols-2 rounded-md bg-slate-100 p-1 text-xs font-semibold uppercase tracking-[0.14em]">
        {(["phone", "email"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => {
              setMode(m);
              setWho("");
              setError(null);
            }}
            className={cn(
              "rounded py-2 transition-colors duration-150",
              mode === m ? "bg-white text-ink shadow-sm" : "text-slate-600 hover:text-ink",
            )}
          >
            {m === "phone" ? "Phone" : "Email"}
          </button>
        ))}
      </div>

      <label className="mt-5 block text-sm font-medium text-ink" htmlFor="who">
        {mode === "phone" ? "Phone number" : "Email address"}
      </label>
      <div className="mt-1.5 flex rounded-md border border-slate-300 focus-within:border-npp-blue">
        {mode === "phone" && (
          <span className="flex items-center border-r border-slate-200 px-3 text-slate-600" aria-hidden="true">
            +233
          </span>
        )}
        <input
          id="who"
          required
          type={mode === "phone" ? "tel" : "email"}
          inputMode={mode === "phone" ? "tel" : "email"}
          autoComplete={mode === "phone" ? "tel-national" : "username"}
          placeholder={mode === "phone" ? "24 555 0192" : "name@example.org"}
          value={who}
          onChange={(e) => setWho(e.target.value)}
          className="min-w-0 flex-1 rounded-md px-3 py-3 text-[16px] outline-none"
        />
      </div>

      <label className="mt-4 block text-sm font-medium text-ink" htmlFor="pw">
        Password
      </label>
      <PasswordInput
        id="pw"
        wrapperClassName="mt-1.5"
        required
        autoComplete="current-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        className={cn(
          "w-full rounded-md border px-3 py-3 text-[16px] outline-none focus:border-npp-blue",
          error ? "border-npp-red" : "border-slate-300",
        )}
      />
      {error && (
        <p role="alert" className="mt-2 text-sm font-medium text-npp-red">
          {error}
        </p>
      )}

      <button type="submit" disabled={busy} className={`${btn.primary} mt-6 w-full`}>
        {busy && <Loader2 className="h-4 w-4 animate-spin" />}
        {busy ? "Checking" : "Continue"}
      </button>
      <p className="mt-4 text-center text-sm text-slate-600">Lost access? Contact your constituency secretary.</p>
    </form>
  );
}
