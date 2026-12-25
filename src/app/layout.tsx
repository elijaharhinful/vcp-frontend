import type { Metadata, Viewport } from "next";
import { Caveat_Brush, Geist, Geist_Mono } from "next/font/google";
import { siteOrigin } from "@/lib/site";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"], style: ["normal", "italic"], display: "swap" });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"], display: "swap" });
const caveatBrush = Caveat_Brush({
  variable: "--font-caveat-brush",
  subsets: ["latin"],
  weight: "400",
  display: "swap",
});

const description =
  "Check whether a message claiming to be from the New Patriotic Party is genuine. Tap its verify link or type its 12-character ID.";

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin()),
  title: { default: "NPP Verify: is this message really from the party?", template: "%s · NPP Verify" },
  description,
  applicationName: "NPP Verify",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "NPP Verify",
    title: "Is this message really from the party?",
    description,
    locale: "en_GH",
  },
  twitter: { card: "summary_large_image", title: "Is this message really from the party?", description },
  appleWebApp: { capable: true, title: "NPP Verify" },
};

export const viewport: Viewport = {
  themeColor: "#193cb8",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${geist.variable} ${geistMono.variable} ${caveatBrush.variable}`}>
      <body className="flex min-h-dvh flex-col">{children}</body>
    </html>
  );
}
