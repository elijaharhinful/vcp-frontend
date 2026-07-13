import { WifiOff } from "lucide-react";

import { Wordmark } from "@/components/wordmark";

export default function OfflinePage() {
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-4 px-4 text-center">
      <Wordmark className="mb-2" />
      <WifiOff className="size-10 text-muted-foreground" />
      <h1 className="font-heading text-xl font-semibold">You are offline</h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        An ID you already checked may still show its last-known result. A new
        check needs a connection.
      </p>
    </div>
  );
}
