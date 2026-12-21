"use client";

import { Check, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { btn, inputCls } from "@/components/brand";
import { PasswordInput } from "@/components/password-input";
import { authClient } from "@/lib/auth-client";

export function NameForm({ name }: { name: string }) {
  const router = useRouter();
  const [value, setValue] = useState(name);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
      onSubmit={async (e) => {
        e.preventDefault();
        setError(null);
        setSaved(false);
        if (value.trim().length < 3) return setError("Enter your full name.");
        setBusy(true);
        const res = await authClient.updateUser({ name: value.trim() });
        setBusy(false);
        if (res.error) return setError(res.error.message ?? "Could not save your name.");
        setSaved(true);
        router.refresh();
      }}
    >
      <div className="flex-1">
        <label htmlFor="profile-name" className="text-sm font-medium text-ink">
          Full name (shown on the messages you write and approve)
        </label>
        <input
          id="profile-name"
          value={value}
          maxLength={80}
          onChange={(e) => setValue(e.target.value)}
          className={`${inputCls} mt-1.5`}
        />
      </div>
      <button type="submit" disabled={busy || value.trim() === name} className={btn.outline}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : saved ? <Check className="h-4 w-4 text-ok" /> : null}
        {saved ? "Saved" : "Save name"}
      </button>
      {error && (
        <p role="alert" className="text-sm font-medium text-npp-red sm:basis-full">
          {error}
        </p>
      )}
    </form>
  );
}

export function PasswordForm() {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      className="mt-4 grid gap-4 sm:max-w-md"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const f = new FormData(form);
        const currentPassword = String(f.get("current") ?? "");
        const newPassword = String(f.get("next") ?? "");
        const confirm = String(f.get("confirm") ?? "");
        setError(null);
        setDone(false);
        if (newPassword.length < 10) return setError("Use at least 10 characters for the new password.");
        if (newPassword !== confirm) return setError("The two new passwords do not match.");
        if (newPassword === currentPassword) return setError("Choose a password you have not used here before.");
        setBusy(true);
        const res = await authClient.changePassword({ currentPassword, newPassword, revokeOtherSessions: true });
        setBusy(false);
        if (res.error) {
          const m = (res.error.message ?? "").toLowerCase();
          return setError(m.includes("invalid") ? "Your current password is wrong." : res.error.message || "Could not change it.");
        }
        form.reset();
        setDone(true);
      }}
    >
      <div>
        <label htmlFor="pw-current" className="text-sm font-medium text-ink">
          Current password
        </label>
        <PasswordInput id="pw-current" name="current" required autoComplete="current-password" wrapperClassName="mt-1.5" className={inputCls} />
      </div>
      <div>
        <label htmlFor="pw-next" className="text-sm font-medium text-ink">
          New password (at least 10 characters)
        </label>
        <PasswordInput id="pw-next" name="next" required minLength={10} autoComplete="new-password" wrapperClassName="mt-1.5" className={inputCls} />
      </div>
      <div>
        <label htmlFor="pw-confirm" className="text-sm font-medium text-ink">
          New password again
        </label>
        <PasswordInput id="pw-confirm" name="confirm" required minLength={10} autoComplete="new-password" wrapperClassName="mt-1.5" className={inputCls} />
      </div>
      {error && (
        <p role="alert" className="text-sm font-medium text-npp-red">
          {error}
        </p>
      )}
      {done && (
        <p role="status" className="flex items-center gap-2 text-sm font-medium text-ok">
          <Check className="h-4 w-4" aria-hidden="true" /> Password changed. Your other devices were signed out.
        </p>
      )}
      <div>
        <button type="submit" disabled={busy} className={btn.primary}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} Change password
        </button>
      </div>
    </form>
  );
}
