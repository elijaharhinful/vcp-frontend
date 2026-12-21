import type { Metadata } from "next";
import { Brush, SiteFooter, SiteHeader } from "@/components/brand";

export const metadata: Metadata = {
  title: "Privacy notice",
  description: "What NPP Verify records, why, and your rights under Ghana's Data Protection Act, 2012 (Act 843).",
  alternates: { canonical: "/privacy" },
};

const SECTIONS: { h: string; p: string[] }[] = [
  {
    h: "Checking a message",
    p: [
      "You do not need an account to check a message. The ID you type is looked up and the result is shown to you. We do not ask for your name, phone number or location.",
      "Like most websites, our hosting provider keeps short-lived technical logs (IP address, time, page requested) to keep the service secure and working.",
    ],
  },
  {
    h: "Party communicators",
    p: [
      "Officers who issue messages have accounts created by the party. For them we keep a name, phone number, optional email, their office and role, and a record of what they drafted, approved, published or revoked.",
      "This record exists so that anyone can trust a verified message and so that misuse can be traced and stopped.",
    ],
  },
  {
    h: "Cookies",
    p: [
      "Communicators get one sign-in cookie that keeps them logged in. The public checking pages set no tracking or advertising cookies.",
    ],
  },
  {
    h: "Your rights",
    p: [
      "Under the Data Protection Act, 2012 (Act 843) you may ask what personal data we hold about you, ask us to correct it, or object to how it is used. Contact the New Patriotic Party National Headquarters, Asylum Down, Accra.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl px-5 py-12 md:px-8 md:py-16">
        <h1 className="text-4xl font-black uppercase leading-none tracking-tight sm:text-5xl">Privacy notice</h1>
        <Brush className="mt-2 w-40" />
        <p className="mt-6 text-[17px] leading-relaxed text-slate-600">
          NPP Verify is a pilot. It records as little as it can about the people who use it.
        </p>
        {SECTIONS.map((s) => (
          <section key={s.h} className="mt-10">
            <h2 className="text-xl font-black uppercase tracking-tight">{s.h}</h2>
            {s.p.map((t) => (
              <p key={t} className="mt-3 max-w-prose text-[16px] leading-relaxed text-slate-700">
                {t}
              </p>
            ))}
          </section>
        ))}
      </main>
      <SiteFooter />
    </>
  );
}
