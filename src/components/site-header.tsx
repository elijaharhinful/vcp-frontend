import Link from "next/link";

import { Wordmark } from "@/components/wordmark";
import { Button } from "@/components/ui/button";

// Shared top bar for public pages. The communicator app uses its own shell.
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-4">
        <Wordmark />
        <nav className="flex items-center gap-2">
          <Button
            render={<Link href="/verify">Verify a message</Link>}
            variant="ghost"
            className="hidden sm:inline-flex"
          />
          <Button render={<Link href="/login">Communicator login</Link>} />
        </nav>
      </div>
    </header>
  );
}
