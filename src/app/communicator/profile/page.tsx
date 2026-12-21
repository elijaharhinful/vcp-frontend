import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { Brush } from "@/components/brand";
import { db } from "@/db";
import { user } from "@/db/auth-schema";
import { LEVEL_LABEL } from "@/lib/enums";
import { getOrganization, listMyOffices } from "@/server/accounts";
import { requireActor } from "@/server/actor";
import { TwoFactorPanel } from "../security/two-factor-panel";
import { NameForm, PasswordForm } from "./profile-forms";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const actor = await requireActor();
  const [org, offices, [me]] = await Promise.all([
    getOrganization(actor.orgId),
    listMyOffices(actor),
    db.select({ phone: user.phoneNumber, email: user.email }).from(user).where(eq(user.id, actor.id)),
  ]);
  const email = me?.email?.endsWith(".invalid") ? null : me?.email;

  return (
    <main className="mx-auto max-w-3xl px-5 pb-16 pt-8 md:px-8 md:pt-10">
      <h1 className="text-4xl font-black uppercase leading-none tracking-tight sm:text-5xl">Profile</h1>
      <Brush className="mt-2 w-32" />

      <section className="mt-8 rounded-xl border border-slate-200 bg-white p-5 sm:p-6" aria-labelledby="details">
        <h2 id="details" className="text-lg font-black uppercase tracking-tight">
          Your details
        </h2>
        <NameForm name={actor.name} />
        <dl className="mt-5 grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
          <Fact label="Phone (you sign in with it)" value={me?.phone ?? "None"} mono />
          <Fact label="Email" value={email ?? "None"} />
          <Fact label={offices.length > 1 ? "Acting as" : "Office"} value={org?.name ?? "No organisation"} />
          <Fact
            label="Role"
            value={`${org ? LEVEL_LABEL[org.level] : "No role"}${actor.isAdmin ? " · Platform admin" : ""}`}
          />
          {(offices.length > 1 || offices.some((o) => o.isManager)) && (
            <div className="sm:col-span-2">
              <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-600">Your offices</dt>
              <dd className="mt-1">
                <ul className="space-y-0.5 text-ink">
                  {offices.map((o) => (
                    <li key={o.id}>
                      {o.name}
                      <span className="text-slate-600">
                        {" "}
                        ({LEVEL_LABEL[o.level]}
                        {o.isManager ? ", manager" : ""})
                      </span>
                    </li>
                  ))}
                </ul>
                {offices.length > 1 && (
                  <p className="mt-2 text-sm text-slate-600">Switch the office you act as from your avatar menu.</p>
                )}
              </dd>
            </div>
          )}
        </dl>
        <p className="mt-4 text-sm text-slate-600">To change your phone number or offices, ask a platform admin or your office manager.</p>
      </section>

      <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5 sm:p-6" aria-labelledby="password">
        <h2 id="password" className="text-lg font-black uppercase tracking-tight">
          Password
        </h2>
        <PasswordForm />
      </section>

      <section id="authenticator" className="mt-6 rounded-xl border border-slate-200 bg-white p-5 sm:p-6" aria-labelledby="auth-title">
        <h2 id="auth-title" className="text-lg font-black uppercase tracking-tight">
          Authenticator app
        </h2>
        <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-slate-600">
          An authenticator app (Google Authenticator, Microsoft Authenticator, Authy) adds a 6-digit code to every
          sign-in. A stolen password alone is then not enough to publish in the party&apos;s name.
        </p>
        <TwoFactorPanel enabled={actor.twoFactorEnabled} />
      </section>
    </main>
  );
}

function Fact({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-600">{label}</dt>
      <dd className={`mt-0.5 break-words text-ink ${mono ? "font-mono" : ""}`}>{value}</dd>
    </div>
  );
}
