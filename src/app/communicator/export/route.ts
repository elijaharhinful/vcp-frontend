import { COMM_FORMATS, COMM_STATUSES, FORMAT_LABEL } from "@/lib/enums";
import { dateParam, list, one, pick, type RawSearchParams } from "@/lib/table-params";
import { getActor } from "@/server/actor";
import { listCommunications, SORTABLE } from "@/server/comms";

const MAX_ROWS = 5000;

// CSV of every communication matching the dashboard's current filters.
export async function GET(req: Request) {
  const actor = await getActor();
  if (!actor) return new Response("Sign in first.", { status: 401 });
  const sp = Object.fromEntries(new URL(req.url).searchParams) as RawSearchParams;
  const base = {
    q: one(sp, "q"),
    status: list(sp, "status", COMM_STATUSES),
    format: list(sp, "format", COMM_FORMATS),
    orgId: one(sp, "org"),
    from: dateParam(sp, "from"),
    to: dateParam(sp, "to", true),
    sort: pick(one(sp, "sort"), SORTABLE, "createdAt"),
    dir: pick(one(sp, "dir"), ["asc", "desc"] as const, "desc"),
    pageSize: 100,
  };
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [
    ["ID", "Title", "Status", "Format", "Organisation", "Author", "Approver", "Created (UTC)", "Published (UTC)", "Wording (first 140 characters)"]
      .map(esc)
      .join(","),
  ];
  for (let page = 1; page <= MAX_ROWS / 100; page++) {
    const res = await listCommunications(actor, { ...base, page });
    for (const r of res.rows) {
      lines.push(
        [
          r.id,
          r.title,
          r.status,
          FORMAT_LABEL[r.format],
          r.orgName,
          r.authorName,
          r.approverName ?? "",
          r.createdAt.toISOString(),
          r.publishedAt?.toISOString() ?? "",
          r.excerpt,
        ]
          .map(esc)
          .join(","),
      );
    }
    if (page >= res.pageCount) break;
  }
  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(`\uFEFF${lines.join("\r\n")}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="npp-communications-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
