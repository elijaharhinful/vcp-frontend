import Link from "next/link";
import { ShieldCheck, Search, MessageSquareText, FileText } from "lucide-react";

import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function Home() {
  return (
    <div className="flex min-h-full flex-col">
      <SiteHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="mx-auto w-full max-w-5xl px-4 py-16 sm:py-24">
          <div className="flex flex-col items-start gap-6">
            <h1 className="max-w-2xl font-heading text-4xl font-bold leading-tight tracking-tight text-foreground sm:text-5xl">
              Is that message really from the NPP?
            </h1>
            <p className="max-w-xl text-lg text-muted-foreground">
              Every official communication carries a verification ID. Type it in
              and confirm, word for word, whether it is genuine, who issued it,
              and what it is authorized to cover.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Button
                render={<Link href="/verify">Verify a message</Link>}
                size="lg"
                className="h-11 px-6 text-base"
              />
              <Button
                render={<Link href="/login">Communicator login</Link>}
                variant="outline"
                size="lg"
                className="h-11 px-6 text-base"
              />
            </div>
          </div>
        </section>

        {/* How it works */}
        <section className="border-t border-border bg-muted/40">
          <div className="mx-auto grid w-full max-w-5xl gap-4 px-4 py-14 sm:grid-cols-3">
            <Feature
              icon={<Search className="size-5" />}
              title="Type the ID"
              body="Every genuine message ends with a fixed line: Verify: <ID>. Enter that ID, even from a screenshot."
            />
            <Feature
              icon={<MessageSquareText className="size-5" />}
              title="Compare the text"
              body="Verified results show the exact original wording so you can spot a single altered word."
            />
            <Feature
              icon={<FileText className="size-5" />}
              title="See the issuer"
              body="Results say who issued it and what it covers, so a local notice is never mistaken for national HQ."
            />
          </div>
        </section>

        {/* Reassurance strip */}
        <section className="mx-auto w-full max-w-5xl px-4 py-14">
          <Card>
            <CardContent className="flex flex-col gap-3">
              <h2 className="font-heading text-xl font-semibold">
                If it is not on this platform, treat it as unverified.
              </h2>
              <p className="max-w-2xl text-sm text-muted-foreground">
                This service verifies the NPP&apos;s own internal communications
                only. It does not verify Electoral Commission results or
                announcements. A forged message that copies a letterhead still
                has no valid ID, so it returns{" "}
                <span className="font-semibold text-brand-red">
                  NO RECORD FOUND
                </span>
                .
              </p>
            </CardContent>
          </Card>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto w-full max-w-5xl px-4 py-6 text-xs text-muted-foreground">
          NPP Verified Communications Platform. Verifies NPP internal
          communications only.
        </div>
      </footer>
    </div>
  );
}

function Feature({
  icon,
  title,
  body,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-2">
        <span className="flex size-9 items-center justify-center rounded-md bg-primary/10 text-primary">
          {icon}
        </span>
        <h3 className="font-heading font-semibold">{title}</h3>
        <p className="text-sm text-muted-foreground">{body}</p>
      </CardContent>
    </Card>
  );
}
