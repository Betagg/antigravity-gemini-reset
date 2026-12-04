import type { Language } from "@/lib/i18n";
import { featuredAds } from "@/lib/featured-ads";
import { AdLink } from "./ad-link";
import { AdvertiseLink } from "./advertise-link";
import styles from "./featured-ads.module.css";

export function FeaturedAds({ language }: { language: Language }) {
  return <aside className={styles.sidebars} aria-label={language.startsWith("zh") ? "赞助工具" : "Sponsored tools"}>
    {featuredAds.map(ad => <div key={ad.id} className={styles.rail}>
      <span className={styles.label}>{language.startsWith("zh") ? "赞助" : "Sponsored"}</span>
      <AdLink slot={ad.slot} adId={ad.id} name={ad.name} href={ad.url} className={styles.card}>
        <img src={ad.logo} width={24} height={24} alt="" fetchPriority="low" decoding="async" />
        <strong>{ad.displayName}</strong><span>{ad.description[language]}</span>
      </AdLink>
      {ad.slot === "featured_left" && <AdvertiseLink language={language} compact placement="sidebar" />}
    </div>)}
  </aside>;
}
