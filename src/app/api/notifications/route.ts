import { z } from "zod";
import { getActor } from "@/server/actor";
import { getNotifications, markNotificationRead, markNotificationsSeen } from "@/server/notifications";

// The bell polls this; nothing here is cached or shared between users.
export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await getActor();
  if (!actor) return Response.json({ error: "Sign in first." }, { status: 401 });
  return Response.json(await getNotifications(actor), { headers: { "Cache-Control": "no-store" } });
}

const body = z.union([z.object({ all: z.literal(true) }), z.object({ id: z.uuid() })]);

/** Mark one update read ({ id }) or all of them ({ all: true }). */
export async function POST(req: Request) {
  const actor = await getActor();
  if (!actor) return Response.json({ error: "Sign in first." }, { status: 401 });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Bad request." }, { status: 400 });
  if ("all" in parsed.data) await markNotificationsSeen(actor);
  else await markNotificationRead(actor, parsed.data.id);
  return new Response(null, { status: 204 });
}
