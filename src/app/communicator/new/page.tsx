"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { commsControllerCreate } from "@/lib/api/generated/communications/communications";
import { CreateDraftDtoFormat } from "@/lib/api/generated/model";
import { VERIFY_HOST } from "@/lib/config";

const MAX = 3500;

const FORMATS: { value: CreateDraftDtoFormat; label: string; hint: string }[] = [
  { value: CreateDraftDtoFormat.TEXT, label: "Text", hint: "WhatsApp message" },
  { value: CreateDraftDtoFormat.IMAGE, label: "Image", hint: "Flyer + QR" },
  { value: CreateDraftDtoFormat.PDF, label: "PDF", hint: "Formal release" },
];

export default function NewDraftPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [format, setFormat] = useState<CreateDraftDtoFormat>(
    CreateDraftDtoFormat.TEXT,
  );
  const [content, setContent] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const draft = await commsControllerCreate({
        title,
        format,
        canonicalContent: content,
      });
      router.push(`/communicator/${draft.id}`);
    } catch (err) {
      const msg = (
        err as { response?: { data?: { error?: { message?: string } } } }
      ).response?.data?.error?.message;
      setError(msg ?? "Could not save draft.");
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <Link
        href="/communicator"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Back
      </Link>

      <Card>
        <CardHeader>
          <CardTitle>New communication</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <Label htmlFor="title">Title (internal only)</Label>
              <Input
                id="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Polling station relocation notice"
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label>Format</Label>
              <div className="grid grid-cols-3 gap-2">
                {FORMATS.map((f) => (
                  <button
                    type="button"
                    key={f.value}
                    onClick={() => setFormat(f.value)}
                    className={`flex flex-col items-start rounded-lg border p-3 text-left transition-colors ${
                      format === f.value
                        ? "border-primary bg-primary/5"
                        : "border-border hover:bg-muted"
                    }`}
                  >
                    <span className="text-sm font-medium">{f.label}</span>
                    <span className="text-xs text-muted-foreground">
                      {f.hint}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="content">Message</Label>
                <span
                  className={`text-xs ${
                    content.length > MAX
                      ? "text-brand-red"
                      : "text-muted-foreground"
                  }`}
                >
                  {content.length}/{MAX}
                </span>
              </div>
              <Textarea
                id="content"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={8}
                placeholder="Write the exact message recipients will read..."
              />
              <p className="text-xs text-muted-foreground">
                On publish, a fixed line is appended:{" "}
                <code className="rounded bg-muted px-1">
                  Verify: &lt;ID&gt; · {VERIFY_HOST}
                </code>
                . Keep it concise so it shares cleanly on WhatsApp.
              </p>
            </div>

            {error ? <p className="text-sm text-brand-red">{error}</p> : null}

            <Button
              type="submit"
              className="h-10 self-start px-6"
              disabled={busy || !content.trim() || content.length > MAX}
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : null}
              Save draft
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
