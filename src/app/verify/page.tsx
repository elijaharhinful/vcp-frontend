import { redirect } from "next/navigation";

// Old links and QR scans of the form /verify?id=XXXX land on the result page.
export default async function VerifyIndex({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  const clean = (id ?? "").replace(/[^A-Za-z0-9]/g, "");
  redirect(clean ? `/verify/${clean}` : "/");
}
