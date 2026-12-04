import type { Language } from "@/lib/i18n";
import styles from "./sponsor-placements.module.css";
import type { SponsorAd } from '@/lib/sponsor-store';
import { useEffect, useState } from 'react';
import { AdLink } from './ad-link';
import { AdvertiseLink } from './advertise-link';
import { featuredAds as products } from '@/lib/featured-ads';
import { sponsorshipPaused } from '@/lib/sponsor-availability';

const labels = {
  ar: "أدوات مختارة",
  en: "Featured tools",
  "zh-CN": "精选工具",
  "zh-TW": "精選工具",
  es: "Herramientas destacadas",
  ja: "おすすめツール",
  ko: "추천 도구",
} satisfies Record<Language, string>;

export type SponsorLinks = { weekly: string | null; monthly: string | null };

export function FeaturedSidebars({ language, initialAds = [] }: { language: Language; initialAds?: SponsorAd[] }) {
  const [ads, setAds] = useState(initialAds);
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    let active = false;
    const refresh = async () => {
      setNow(Date.now());
      if (document.hidden || active) return;
      active = true;
      try {
        const response = await fetch('/api/sponsors', { cache: 'no-store', signal: controller.signal });
        if (response.ok) setAds((await response.json() as { ads: SponsorAd[] }).ads);
      } catch { /* Keep the last valid cards; their expiry is checked below. */ }
      finally { active = false; }
    };
    void refresh();
    const timer = setInterval(() => void refresh(), 60_000);
    document.addEventListener('visibilitychange', refresh);
    return () => { clearInterval(timer); controller.abort(); document.removeEventListener('visibilitychange', refresh); };
  }, []);
  const activeAds = ads.filter(ad => now === null || Date.parse(ad.endsAt) > now);
  if (sponsorshipPaused && !activeAds.length) return null;

  const paidCard = (slot: number) => activeAds.filter(ad => ad.slot === slot).map(ad =>
    <div key={ad.id} className={styles.paid}>
      <span>{language.startsWith('zh') ? '赞助' : 'Sponsored'}</span>
      <AdLink href={ad.url} className={styles.card} slot={`sponsor_${slot}`} adId={ad.id} name={ad.name}>
        <img src={ad.logo} alt="" width={20} height={20} fetchPriority="low" decoding="async" /><strong>{ad.name}</strong><span>{ad.description}</span>
      </AdLink>
    </div>);
  return <aside className={styles.sidebars} aria-label={labels[language]}>
    <div className={styles.rail}>
    {!sponsorshipPaused && <AdLink href={products[0].url} className={styles.card} slot={products[0].slot} adId={products[0].id} name={products[0].name}>
      <img src={products[0].logo} alt="" width={20} height={20} fetchPriority="low" decoding="async" />
      <strong>{products[0].displayName}</strong>
      <span>{products[0].description[language]}</span>
    </AdLink>}
    {paidCard(1)}
    {!sponsorshipPaused && <AdvertiseLink language={language} compact placement="sidebar" />}
    </div>
    <div className={styles.rail}>
      {!sponsorshipPaused && <AdLink href={products[1].url} className={styles.card} slot={products[1].slot} adId={products[1].id} name={products[1].name}>
        <img src={products[1].logo} alt="" width={20} height={20} fetchPriority="low" decoding="async" />
        <strong>{products[1].displayName}</strong><span>{products[1].description[language]}</span>
      </AdLink>}
      {paidCard(2)}
    </div>
  </aside>;
}

export function SponsorCheckout({ language }: { language: Language; links: SponsorLinks }) {
  return <AdvertiseLink language={language} />;
}
