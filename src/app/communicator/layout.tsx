"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { LogOut } from "lucide-react";

import { Wordmark } from "@/components/wordmark";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { authControllerMe } from "@/lib/api/generated/auth/auth";
import { clearTokens, getAccessToken } from "@/lib/session";

export default function CommunicatorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();

  // Client-side guard: no token means straight to login. The real enforcement
  // is server-side (JWT guard); this is just UX so we never render a shell that
  // will only 401.
  useEffect(() => {
    if (!getAccessToken()) router.replace("/login");
  }, [router]);

  const { data: me, isError } = useQuery({
    queryKey: ["me"],
    queryFn: ({ signal }) => authControllerMe(signal),
    retry: false,
  });

  useEffect(() => {
    if (isError) {
      clearTokens();
      router.replace("/login");
    }
  }, [isError, router]);

  function logout() {
    clearTokens();
    router.replace("/login");
  }

  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-4">
          <Wordmark href="/communicator" />
          <div className="flex items-center gap-3">
            {me ? (
              <div className="hidden items-center gap-2 sm:flex">
                <span className="text-sm font-medium">{me.name}</span>
                <Badge variant="secondary">{me.role}</Badge>
              </div>
            ) : null}
            <Button variant="ghost" size="sm" onClick={logout}>
              <LogOut className="size-4" />
              <span className="hidden sm:inline">Log out</span>
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        {children}
      </main>
    </div>
  );
}
