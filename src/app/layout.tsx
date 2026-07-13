import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { ServiceWorkerRegister } from "@/components/sw-register";

// Bind Geist to the design tokens globals.css reads (--font-sans / --font-mono),
// so the whole app (body + font-heading) actually renders in Geist.
const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "NPP Verified Communications Platform",
  description:
    "Verify whether a communication claiming to be from the New Patriotic Party is genuine.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "NPP Verify" },
};

export const viewport: Viewport = {
  themeColor: "#193cb8",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Providers>{children}</Providers>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
