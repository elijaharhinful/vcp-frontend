import { CommunicatorCta } from "@/components/account-menu";
import { Brush, btn, FlagStrip, SiteFooter, SiteHeader } from "@/components/brand";
import { VerifyForm } from "@/components/verify-form";
import { InstallSection } from "@/components/install-app";
import { verifyUrl } from "@/lib/share";
import { siteOrigin, verifyHost } from "@/lib/site";

const STEPS = [
  "Open the WhatsApp message or letter you received.",
  'Scroll to the end and find the line that starts with "Verify:".',
  "Tap the link under it, or type the 12-character code into the box above.",
];

export default function HomePage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "NPP Verify",
    url: siteOrigin(),
    publisher: {
      "@type": "PoliticalParty",
      name: "New Patriotic Party",
      url: "https://newpatrioticparty.org",
      logo: `${siteOrigin()}/brand/npp-logo.png`,
    },
  };

  return (
    <>
      <SiteHeader />
      <main>
        <section className="bg-grid border-b border-slate-200">
          <div className="mx-auto max-w-6xl px-5 pb-12 pt-10 md:px-8 md:pb-20 md:pt-16 lg:grid lg:grid-cols-[1.15fr_1fr] lg:gap-16">
            <div>
              <FlagStrip />
              <h1 className="mt-5 text-[44px] font-black uppercase leading-[0.92] tracking-tight text-ink sm:text-6xl lg:text-7xl">
                Is this message
                <span className="block font-light normal-case italic tracking-tight text-npp-deep">
                  really from the party?
                </span>
              </h1>
              <Brush className="mt-3 w-44 sm:w-64" />
              <p className="mt-6 max-w-md text-[17px] leading-relaxed text-slate-600">
                Every genuine NPP notice carries a 12-character ID. Tap its verify link or type the ID here to see
                who issued it and the exact original words.
              </p>
            </div>
            <div className="mt-10 lg:mt-4 lg:self-start">
              <VerifyForm />
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-12 md:px-8 md:py-20 lg:grid lg:grid-cols-[1fr_1.1fr] lg:items-center lg:gap-16">
          <div>
            <h2 className="text-3xl font-black uppercase leading-none tracking-tight sm:text-4xl">Where is the ID?</h2>
            <Brush className="mt-2 w-32" />
            <ol className="mt-7 space-y-5">
              {STEPS.map((s, i) => (
                <li key={s} className="flex gap-4">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-bold text-white">
                    {i + 1}
                  </span>
                  <p className="pt-0.5 text-[16px] leading-relaxed text-slate-700">{s}</p>
                </li>
              ))}
            </ol>
            <p className="mt-6 max-w-md text-sm leading-relaxed text-slate-600">
              Look at the link before you trust it. A real one always starts with{" "}
              <b className="font-semibold text-ink">{verifyHost()}/verify/</b>
            </p>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-600">
              No verify line, or the ID is not found? Treat the message as not from the NPP and do not forward it.
            </p>
          </div>

          <div className="mt-10 rounded-xl bg-[#EFEAE2] p-4 sm:p-6 lg:mt-0" aria-label="Example WhatsApp message">
            <div className="ml-auto max-w-sm rounded-lg rounded-tr-none bg-[#D9FDD3] px-3.5 py-3 text-[14px] leading-relaxed text-[#111B21] shadow-sm">
              <p className="font-semibold">NOTICE TO ALL POLLING STATION EXECUTIVES</p>
              <p className="mt-1.5">
                The polling station executive elections earlier scheduled for 21 March have been moved to Saturday,
                28 March 2026…
              </p>
              <p className="mt-2.5 rounded bg-white/70 px-2 py-1 ring-2 ring-npp-red">
                Verify: <b>6XJQ6qsiVRxm</b>
                <br />
                Tap to check: <span className="text-[#0A5C9E] underline [overflow-wrap:anywhere]">{verifyUrl("6XJQ6qsiVRxm", verifyHost())}</span>
              </p>
              <p className="mt-1 text-right text-xs text-[#54656F]">09:14</p>
            </div>
          </div>
        </section>

        <InstallSection />

        <section className="border-t border-slate-200 bg-slate-50">
          <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-8 md:flex-row md:items-center md:justify-between md:px-8">
            <div>
              <h2 className="font-semibold text-ink">Party communicator?</h2>
              <p className="mt-1 text-sm text-slate-600">
                HQ, constituency and polling-station officers issue verified messages here.
              </p>
            </div>
            <CommunicatorCta className={`${btn.outline} self-start md:self-auto`} />
          </div>
        </section>
      </main>
      <SiteFooter />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
    </>
  );
}
