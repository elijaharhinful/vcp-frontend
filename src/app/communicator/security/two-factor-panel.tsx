"use client";

import { Loader2, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { useState } from "react";
import { btn, inputCls } from "@/components/brand";
import { PasswordInput } from "@/components/password-input";
import { CopyButton } from "@/components/client-bits";
import { authClient } from "@/lib/auth-client";

export function TwoFactorPanel({ enabled }: { enabled: boolean }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [setup, setSetup] = useState<{ qr: string; secret: string; backupCodes: string[] } | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  if (enabled || done) {
    return (
      <div className="mt-8 rounded-xl border border-ok/40 bg-ok-soft p-5">
        <p className="flex items-center gap-2 font-semibold text-ok">
          <ShieldCheck className="h-5 w-5" aria-hidden="true" /> Authenticator app is on
        </p>
        <p className="mt-2 text-sm text-slate-700">
          Every sign-in now asks for a code. Lost your phone? An admin can reset your account.
        </p>
        {setup && (
          <BackupCodes codes={setup.backupCodes} />
        )}
      </div>
    );
  }

  if (!setup) {
    return (
      <form
        className="mt-8 rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          const res = await authClient.twoFactor.enable({ password });
          setBusy(false);
          if (res.error || !res.data) return setError(res.error?.message ?? "Could not start setup.");
          if (res.data.method !== "totp") return setError("Authenticator setup is not available.");
          const uri = res.data.totpURI;
          const secret = new URL(uri).searchParams.get("secret") ?? "";
          const qr = await QRCode.toDataURL(uri, { margin: 1, width: 220 });
          setSetup({ qr, secret, backupCodes: res.data.backupCodes });
        }}
      >
        <h2 className="text-lg font-black uppercase tracking-tight">Turn on authenticator app</h2>
        <label htmlFor="pw" className="mt-4 block text-sm font-medium text-ink">
          Confirm your password
        </label>
        <PasswordInput
          id="pw"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          wrapperClassName="mt-1.5 max-w-sm"
          className={inputCls}
        />
        {error && (
          <p role="alert" className="mt-2 text-sm font-medium text-npp-red">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy} className={`${btn.primary} mt-5`}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} Continue
        </button>
      </form>
    );
  }

  return (
    <form
      className="mt-8 rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        const res = await authClient.twoFactor.verifyTotp({ code: code.replace(/\D/g, "") });
        setBusy(false);
        if (res.error) return setError("That code did not match. Check the time on your phone and try the newest code.");
        setDone(true);
        router.refresh();
      }}
    >
      <h2 className="text-lg font-black uppercase tracking-tight">1. Scan this code</h2>
      <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-start">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={setup.qr} alt="QR code for your authenticator app" width={220} height={220} className="rounded-lg border border-slate-200" />
        <div className="text-sm text-slate-700">
          <p>Open your authenticator app, tap add, and scan. Cannot scan? Enter this key by hand:</p>
          <p className="mt-2 break-all rounded-md bg-slate-100 px-3 py-2 font-mono text-[13px] text-ink">{setup.secret}</p>
          <CopyButton text={setup.secret} className={`${btn.small} mt-2`} label="Copy key" />
        </div>
      </div>
      <h2 className="mt-8 text-lg font-black uppercase tracking-tight">2. Enter the 6-digit code</h2>
      <input
        inputMode="numeric"
        autoComplete="one-time-code"
        required
        maxLength={7}
        value={code}
        onChange={(e) => setCode(e.target.value)}
        aria-label="6-digit code"
        className="mt-3 w-44 rounded-md border-2 border-slate-300 px-3 py-3 text-center font-mono text-2xl tracking-[0.3em] outline-none focus:border-npp-blue"
      />
      {error && (
        <p role="alert" className="mt-2 text-sm font-medium text-npp-red">
          {error}
        </p>
      )}
      <div className="mt-5">
        <button type="submit" disabled={busy} className={btn.primary}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} Turn it on
        </button>
      </div>
      <BackupCodes codes={setup.backupCodes} />
    </form>
  );
}

function BackupCodes({ codes }: { codes: string[] }) {
  return (
    <div className="mt-8 border-t border-slate-200 pt-5">
      <h2 className="text-lg font-black uppercase tracking-tight">Backup codes</h2>
      <p className="mt-1 text-sm text-slate-600">Each works once if you lose your phone. Keep them somewhere safe and offline.</p>
      <ul className="mt-3 grid grid-cols-2 gap-1.5 font-mono text-[13px] sm:grid-cols-5">
        {codes.map((c) => (
          <li key={c} className="rounded bg-slate-100 px-2 py-1 text-center text-ink">
            {c}
          </li>
        ))}
      </ul>
      <CopyButton text={codes.join("\n")} className={`${btn.small} mt-3`} label="Copy codes" />
    </div>
  );
}
