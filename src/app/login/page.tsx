"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, ShieldCheck } from "lucide-react";

import { Wordmark } from "@/components/wordmark";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  authControllerLogin,
  authControllerVerifyMfa,
} from "@/lib/api/generated/auth/auth";
import { setTokens } from "@/lib/session";

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [mfaToken, setMfaToken] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function toMessage(e: unknown): string {
    const res = (e as { response?: { data?: { error?: { message?: string } } } })
      .response?.data?.error?.message;
    return res ?? "Something went wrong. Try again.";
  }

  async function onPasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const result = await authControllerLogin({ identifier, password });
      if (result.mfaRequired && result.mfaToken) {
        setMfaToken(result.mfaToken);
      } else if (result.accessToken && result.refreshToken) {
        setTokens(result.accessToken, result.refreshToken);
        router.push("/communicator");
      } else {
        setError("Unexpected login response.");
      }
    } catch (e) {
      setError(toMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function onMfaSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!mfaToken) return;
    setError(null);
    setBusy(true);
    try {
      const tokens = await authControllerVerifyMfa({ mfaToken, code });
      setTokens(tokens.accessToken, tokens.refreshToken);
      router.push("/communicator");
    } catch (e) {
      setError(toMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-full flex-col items-center justify-center bg-muted/40 px-4 py-12">
      <Wordmark className="mb-8" />
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <ShieldCheck className="size-5 text-primary" />
            {mfaToken ? "Two-factor code" : "Communicator login"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {mfaToken ? (
            <form onSubmit={onMfaSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="code">Authenticator code</Label>
                <Input
                  id="code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="123456"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  className="text-center font-mono text-lg tracking-[0.4em]"
                  autoFocus
                />
              </div>
              {error ? <p className="text-sm text-brand-red">{error}</p> : null}
              <Button
                type="submit"
                className="h-10"
                disabled={busy || code.length !== 6}
              >
                {busy ? <Loader2 className="size-4 animate-spin" /> : null}
                Verify code
              </Button>
            </form>
          ) : (
            <form onSubmit={onPasswordSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="identifier">Phone or email</Label>
                <Input
                  id="identifier"
                  autoComplete="username"
                  placeholder="+233..."
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  autoFocus
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              {error ? <p className="text-sm text-brand-red">{error}</p> : null}
              <Button
                type="submit"
                className="h-10"
                disabled={busy || !identifier || !password}
              >
                {busy ? <Loader2 className="size-4 animate-spin" /> : null}
                Log in
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
      <p className="mt-6 text-xs text-muted-foreground">
        Authorized communicators only. All actions are audit-logged.
      </p>
    </div>
  );
}
