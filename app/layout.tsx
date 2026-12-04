import type { Metadata } from "next";
import "./globals.css";
import { socialMetadata } from "@/lib/social";
import { headers } from "next/headers";
import { languages } from "@/lib/i18n";
import { homeLanguagePaths } from "@/lib/content-navigation";
import siteConfig from "@/content/site-config.json";
import { siteIcon } from "@/lib/branding";

export const metadata: Metadata = {
  metadataBase: new URL("https://reset.example"),
  ...socialMetadata("en"),
  alternates: {
    canonical: "/",
    languages: homeLanguagePaths,
  },
  icons: {
    icon: [
      { url: "/favicon.ico?v=4", type: "image/x-icon", sizes: "16x16 32x32 48x48 96x96" },
      { url: siteIcon, type: "image/png", sizes: "96x96" },
    ],
    shortcut: "/favicon.ico?v=4",
    apple: { url: "/images/apple-touch-icon-varun-v4.png", sizes: "180x180", type: "image/png" },
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const requestHeaders = await headers();
  const requestedLanguage = requestHeaders.get("x-site-language") || "en";
  const privatePage = requestHeaders.get('x-site-private-page') === 'true';
  const language = Object.hasOwn(languages, requestedLanguage) ? requestedLanguage : "en";
  return (
    <html lang={language} dir={language === "ar" ? "rtl" : undefined}>
      <head>
        <link rel="preload" href="/fonts/caveat.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        {!privatePage && siteConfig.openpanelClientId && <script src="/analytics.js" data-openpanel-client-id={siteConfig.openpanelClientId} defer />}
        {!privatePage && /^GTM-[A-Z0-9]+$/.test(siteConfig.gtmId) && <script dangerouslySetInnerHTML={{ __html: `
          window.dataLayer = window.dataLayer || [];
          window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
          (function() {
            var script = document.createElement('script');
            script.async = true;
            script.src = 'https://www.googletagmanager.com/gtm.js?id=${siteConfig.gtmId}';
            document.head.appendChild(script);
          })();
        ` }} />}
      </head>
      <body className="antialiased">
        {children}
        {!privatePage && /^[a-f0-9]{32}$/.test(siteConfig.cloudflareAnalyticsToken) && <script type="module" src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon={JSON.stringify({ token: siteConfig.cloudflareAnalyticsToken })} />}
      </body>
    </html>
  );
}
