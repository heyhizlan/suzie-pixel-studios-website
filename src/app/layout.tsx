import type { Metadata, Viewport } from "next";
import { getSettings } from "@/server/catalog";
import { siteUrl } from "@/server/env";
import "./globals.css";

export const dynamic = "force-dynamic"; // the build never needs a database; catalogue data is cached separately
export async function generateMetadata(): Promise<Metadata> {
  const { seo, store } = await getSettings();
  return {
    metadataBase: new URL(siteUrl()), title: { default: seo.title, template: `%s | ${store.name}` }, description: seo.description, applicationName: store.name,
    openGraph: { siteName: store.name, type: "website", locale: "en_US", images: [{ url: "/brand/share.png", width: 1200, height: 630, alt: `${store.name} printables` }] },
    twitter: { card: "summary_large_image" }, icons: { icon: "/icon.svg", apple: "/brand/apple-touch-icon.png" },
    verification: { google: process.env.GOOGLE_SITE_VERIFICATION, other: process.env.PINTEREST_SITE_VERIFICATION ? { "p:domain_verify": process.env.PINTEREST_SITE_VERIFICATION } : undefined },
  };
}
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#ffffff" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preload" href="/fonts/bricolage-grotesque-2.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/plus-jakarta-sans.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      </head>
      <body>{children}</body>
    </html>
  );
}
