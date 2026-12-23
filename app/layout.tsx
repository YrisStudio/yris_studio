import type { Metadata } from "next";
import { Geist, Geist_Mono, Google_Sans_Flex } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { site } from "@/lib/site";
import "./globals.css";

// Le site public : lettres rondes, les mêmes que celles imprimées sur les objets (public/fonts/yris-rond.typeface.json).
const rond = Google_Sans_Flex({ subsets: ["latin"], axes: ["ROND"], variable: "--font-rond", display: "swap", adjustFontFallback: false });
// Le gestionnaire et les documents imprimés : chargées seulement par les pages qui s'en servent.
const geist = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap", preload: false });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap", preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: `${site.name} · ${site.tagline}`,
    template: `%s · ${site.name}`,
  },
  description: site.description,
  openGraph: {
    type: "website",
    locale: "fr_FR",
    siteName: site.name,
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${rond.variable} ${geist.variable} ${geistMono.variable}`} data-scroll-behavior="smooth">
      <body className="flex min-h-screen flex-col antialiased">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
