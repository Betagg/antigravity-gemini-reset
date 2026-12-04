import Dashboard from "@/components/dashboard";
import { getSponsorLinks } from "@/lib/sponsor-links";
import { getState } from "@/lib/state";
import { initialMonitor, seedEvent } from "@/lib/events";
import { type Language } from "@/lib/i18n";
import { socialCopy } from "@/lib/social";
import { getTelegramGroupUrl } from "@/lib/telegram";
import { serverNow } from "@/lib/time.mjs";
import { getActiveSponsors } from '@/lib/sponsor-store';

export default async function TrackerPage({ language }: { language: Language }) {
  const state = await getState().catch(() => ({ events: [seedEvent], monitor: { ...initialMonitor, state: "unavailable" as const } }));
  const text = socialCopy[language];
  const origin = "https://reset.example";
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebSite", "@id": `${origin}/#website`, url: `${origin}/`, name: "Antigravity Reset" },
      { "@type": "WebPage", url: language === "en" ? `${origin}/` : `${origin}/${language}`, name: text.title,
        description: text.description, inLanguage: language, isPartOf: { "@id": `${origin}/#website` } },
    ],
  };
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replaceAll("<", "\\u003c") }} />
    <Dashboard sponsorAds={await getActiveSponsors()} sponsorLinks={getSponsorLinks()} initialLanguage={language} initialEvents={state.events} initialMonitorState={state.monitor} initialNow={serverNow()} telegramUrl={getTelegramGroupUrl()} />
  </>;
}
