import type { Metadata } from "next";
import { Brush } from "@/components/brand";
import { listOrganizationsWithCounts } from "@/server/accounts";
import { requireAdmin } from "@/server/actor";
import { OrgsTable } from "./orgs-table";

export const metadata: Metadata = { title: "Organisations" };

export default async function OrganizationsPage() {
  await requireAdmin();
  const orgs = await listOrganizationsWithCounts();
  return (
    <main className="mx-auto max-w-7xl px-5 pb-16 pt-8 md:px-8 md:pt-10">
      <h1 className="text-4xl font-black uppercase leading-none tracking-tight sm:text-5xl">Organisations</h1>
      <Brush className="mt-2 w-40" />
      <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-slate-600">
        Each office that issues messages. The scope line appears on every verified result, so readers know where a
        message is valid.
      </p>
      <OrgsTable orgs={orgs} />
    </main>
  );
}
