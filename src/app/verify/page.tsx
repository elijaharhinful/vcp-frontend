"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Search } from "lucide-react";

import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function VerifySearchPage() {
  const router = useRouter();
  const [id, setId] = useState("");

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = id.trim();
    if (trimmed) router.push(`/verify/${encodeURIComponent(trimmed)}`);
  }

  return (
    <div className="flex min-h-full flex-col">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-16">
        <div className="mb-6 flex flex-col gap-2">
          <h1 className="font-heading text-3xl font-bold tracking-tight">
            Verify a communication
          </h1>
          <p className="text-muted-foreground">
            Enter the Communication ID from the message. It is the code on the
            last line, for example{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-sm">
              Verify: N7GUUS9HyBUi
            </code>
            .
          </p>
        </div>

        <Card>
          <CardContent>
            <form onSubmit={onSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="cid">Communication ID</Label>
                <Input
                  id="cid"
                  autoFocus
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="e.g. N7GUUS9HyBUi"
                  value={id}
                  onChange={(e) => setId(e.target.value)}
                  className="font-mono text-lg tracking-wider"
                />
              </div>
              <Button
                type="submit"
                size="lg"
                className="h-11 text-base"
                disabled={!id.trim()}
              >
                <Search className="size-4" />
                Check this ID
              </Button>
            </form>
          </CardContent>
        </Card>

        <p className="mt-6 text-sm text-muted-foreground">
          No result means the message is not a genuine NPP communication, even
          if it looks official.
        </p>
      </main>
    </div>
  );
}
