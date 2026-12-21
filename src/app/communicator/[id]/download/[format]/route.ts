import { ActionError, getActor } from "@/server/actor";
import { getCommunicationDetail } from "@/server/comms";
import { signedDownloadUrl } from "@/server/storage";

// Redirects to a short-lived signed URL for a published flyer or PDF.
export async function GET(_req: Request, ctx: { params: Promise<{ id: string; format: string }> }) {
  const actor = await getActor();
  if (!actor) return new Response("Sign in first.", { status: 401 });
  const { id, format } = await ctx.params;
  const want = format.toUpperCase();
  try {
    const { comm, assets } = await getCommunicationDetail(id, actor);
    if (comm.status !== "PUBLISHED") return new Response("Only published communications can be downloaded.", { status: 409 });
    const asset = assets.find((a) => a.format === want && a.storageKey);
    if (!asset?.storageKey) return new Response("No file in that format.", { status: 404 });
    const filename = `NPP-${comm.id}.${want === "PDF" ? "pdf" : "png"}`;
    const url = await signedDownloadUrl(asset.storageKey, filename);
    return Response.redirect(url, 302);
  } catch (e) {
    if (e instanceof ActionError) return new Response(e.message, { status: e.code === "NOT_FOUND" ? 404 : 403 });
    throw e;
  }
}
