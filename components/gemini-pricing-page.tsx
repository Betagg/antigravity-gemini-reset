import type { Metadata } from "next";
import { Shell } from "@/components/editorial-pages";
import { GeminiPriceTable } from "@/components/gemini-price-table";
import prices from "@/content/gemini-prices.json";
import rates from "@/content/subscription-exchange-rates.json";
import { buildPriceRanking } from "@/lib/subscription-prices.mjs";
import { contentMetadata } from "@/lib/editorial";
import { pricingCopy } from "@/lib/pricing-copy";
import type { Language } from "@/lib/i18n";

export function pricingMetadata(language: Language): Metadata {
  const t = pricingCopy[language];
  const metadata = contentMetadata(language, "/gemini-pricing", t.title, t.intro);
  const imageLanguage = language === "ar" ? "en" : language;
  const image = { url: `https://reset.example/social/gemini-pricing-${imageLanguage}-v1.png`, width: 1200, height: 630, type: "image/png", alt: t.alt };
  return { ...metadata, openGraph: { ...metadata.openGraph, images: [image] }, twitter: { ...metadata.twitter, card: "summary_large_image", images: [image] } };
}

export function GeminiPricingPage({ language }: { language: Language }) {
  const t = pricingCopy[language];
  const currencies = Object.keys(rates.rates);
  const rows = buildPriceRanking(prices.prices, rates.rates, currencies);
  const regionNames = new Intl.DisplayNames([language], { type: "region" });
  const currencyNames = new Intl.DisplayNames([language], { type: "currency" });
  const format = (amount: number, currency: string, original = false) => new Intl.NumberFormat(language, {
    style: "currency", currency, currencyDisplay: "symbol", minimumFractionDigits: original && Number.isInteger(amount) ? 0 : 2, maximumFractionDigits: original && Number.isInteger(amount) ? 0 : 2,
  }).format(amount);
  const formatDate = (value: string) => new Intl.DateTimeFormat(language, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(value));
  const baseline = rows.find(row => row.region === "US")!;
  // Serialize labels and money together: Node, Workers and browsers can have
  // different ICU currency metadata. Hydration must use the same exact strings.
  const displayRows = rows.map(row => ({
    region: row.region, currency: row.currency, usd: row.usd, savingPercent: row.savingPercent,
    name: regionNames.of(row.region) || row.region, original: format(row.amount, row.currency, true),
    formatted: Object.fromEntries(currencies.map(currency => [currency, format(row.converted[currency], currency)])),
    differences: Object.fromEntries(currencies.map(currency => [currency, format(Math.abs(baseline.converted[currency] - row.converted[currency]), currency)])),
  }));
  return <Shell language={language} suffix="/gemini-pricing"><div className="pricing-page">
    <GeminiPriceTable language={language} rows={displayRows} currencies={currencies.map(code => ({ code, name: currencyNames.of(code) || code }))} plan={prices.plan} priceDate={prices.checkedAt} rateDate={rates.updatedAt} formattedPriceDate={formatDate(prices.checkedAt)} formattedRateDate={formatDate(rates.updatedAt)} />
    <aside className="pricing-sources" aria-label={t.sources}><span>{t.sources}</span><a href={prices.sourceUrl} target="_blank" rel="noopener noreferrer">{t.priceSource}</a><a href={rates.sourceUrl} target="_blank" rel="noopener noreferrer">{t.ratesSource}</a></aside>
  </div></Shell>;
}
