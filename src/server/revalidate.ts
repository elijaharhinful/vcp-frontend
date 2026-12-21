import { revalidatePath } from "next/cache";

// Refresh the cached public result page for an ID. Scripts (seed, demo data)
// run outside Next, where there is no cache to refresh and revalidatePath
// throws, so they set VCP_SCRIPT=1 to skip it.
export function revalidateVerify(id: string): void {
  if (process.env.VCP_SCRIPT === "1") return;
  revalidatePath(`/verify/${id}`);
}
