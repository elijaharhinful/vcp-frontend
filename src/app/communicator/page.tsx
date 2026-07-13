"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Plus, FileText, Image as ImageIcon, Type } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { commsControllerList } from "@/lib/api/generated/communications/communications";
import { CommunicationDtoFormat } from "@/lib/api/generated/model";
import type { CommunicationDto } from "@/lib/api/generated/model";

function FormatIcon({ format }: { format: string }) {
  if (format === CommunicationDtoFormat.IMAGE)
    return <ImageIcon className="size-4" />;
  if (format === CommunicationDtoFormat.PDF)
    return <FileText className="size-4" />;
  return <Type className="size-4" />;
}

export default function CommunicatorDashboard() {
  const { data, isLoading } = useQuery({
    queryKey: ["communications"],
    queryFn: ({ signal }) => commsControllerList(signal),
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight">
            Communications
          </h1>
          <p className="text-sm text-muted-foreground">
            Draft, publish, and share verified messages.
          </p>
        </div>
        <Button render={<Link href="/communicator/new">New message</Link>}>
          <Plus className="size-4" />
          New message
        </Button>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading...</p>
      ) : !data || data.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <p className="text-sm text-muted-foreground">
              No communications yet.
            </p>
            <Button
              render={<Link href="/communicator/new">Draft your first message</Link>}
              variant="outline"
            />
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-2">
          {data.map((c: CommunicationDto) => (
            <Link key={c.id} href={`/communicator/${c.id}`}>
              <Card className="transition-colors hover:border-primary/40">
                <CardContent className="flex items-center justify-between gap-4 py-4">
                  <div className="flex min-w-0 flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <FormatIcon format={c.format} />
                      <span className="truncate font-medium">
                        {c.title || "Untitled message"}
                      </span>
                    </div>
                    <p className="truncate text-sm text-muted-foreground">
                      {c.canonicalContent}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <StatusBadge status={c.status} />
                    <span className="font-mono text-xs text-muted-foreground">
                      {c.id}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
