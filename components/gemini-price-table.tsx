"use client";

import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import type { Language } from "@/lib/i18n";
import { pricingCopy } from "@/lib/pricing-copy";

export type PriceRow = { region: string; currency: string; usd: number; savingPercent: number; name: string; original: string; formatted: Record<string, string>; differences: Record<string, string> };
const flag = (region: string) => String.fromCodePoint(...[...region].map(char => char.charCodeAt(0) + 127397));

export function GeminiPriceTable({ language, rows, currencies, plan, priceDate, rateDate, formattedPriceDate, formattedRateDate }: {
  language: Language; rows: PriceRow[]; currencies: { code: string; name: string }[]; plan: string; priceDate: string; rateDate: string; formattedPriceDate: string; formattedRateDate: string;
}) {
  // Every visit starts in USD, independently of interface language or location.
  const [currency, setCurrency] = useState("USD");
  const id = useId();
  const t = pricingCopy[language];
  const cheapest = rows[0];
  return <>
    <div className="pricing-heading">
      <div className="pricing-title"><h1>{t.title}</h1><p>{t.intro}</p></div>
      <aside className="pricing-lowest" aria-label={t.cheapest}>
        <span className="pricing-lowest-label">{t.cheapest}</span>
        <output className="pricing-lowest-amount" aria-live="polite">{cheapest.formatted[currency]}<small>{currency} {t.monthly}</small></output>
        <span className="pricing-lowest-region"><span aria-hidden="true">{flag(cheapest.region)}</span> {cheapest.name}</span>
      </aside>
    </div>
    <div className="pricing-toolbar">
      <div className="pricing-plan"><strong>{plan}</strong><span>App Store · {t.month}</span></div>
      <label className="pricing-currency" htmlFor={id}><span>{t.currency}</span><span className="pricing-select-wrap"><select id={id} value={currency} onChange={event => setCurrency(event.target.value)}>{currencies.map(({ code, name }) => <option key={code} value={code}>{code} · {name}</option>)}</select><ChevronDown size={16} aria-hidden="true" /></span></label>
    </div>
    <div className="pricing-table-meta"><span>{rows.length} {t.regions} · {t.order}</span><span>{t.priceDate} <time dateTime={priceDate}>{formattedPriceDate}</time> · {t.rateDate} <time dateTime={rateDate}>{formattedRateDate}</time></span></div>
    <div className="pricing-table-wrap">
      <table className="pricing-table">
        <caption className="sr-only">{plan} · {t.month} · App Store · {currency} · {t.order}</caption>
        <thead><tr><th scope="col" className="pricing-rank">{t.rank}</th><th scope="col">{t.region}</th><th scope="col">{t.original}</th><th scope="col" className="pricing-converted">{t.converted} <span>{currency}</span></th><th scope="col" className="pricing-difference">{t.difference}</th></tr></thead>
        <tbody>{rows.map((row, index) => {
          const difference = row.savingPercent;
          const tie = Math.abs(row.usd - cheapest.usd) < 0.000001;
          return <tr key={row.region} data-lowest={tie || undefined}>
            <td className="pricing-rank">{index + 1}</td>
            <th scope="row"><a className="pricing-region" href={`https://apps.apple.com/${row.region.toLowerCase()}/app/id6477489729`} target="_blank" rel="noopener noreferrer"><span aria-hidden="true">{flag(row.region)}</span><span>{row.name}</span></a>{tie && <span className="pricing-lowest-tag">{t.lowest}</span>}</th>
            <td className="pricing-native"><span>{row.original}</span><small>{row.currency}</small></td>
            <td className="pricing-converted"><strong>{row.formatted[currency]}</strong></td>
            <td className="pricing-difference">{Math.abs(difference) < 0.000001 ? <span className="pricing-baseline">{t.baseline}</span> : <><span>{difference > 0 ? "−" : "+"}{row.differences[currency]}</span><small>{Math.abs(row.savingPercent).toFixed(1)}% {difference > 0 ? t.less : t.more}</small></>}</td>
          </tr>;
        })}</tbody>
      </table>
    </div>
    <div className="pricing-notes"><p>{t.scope}</p><p>{t.snapshot} · {t.note}</p><details><summary>{t.details}</summary><p>{t.eligibility}</p><div><a href="https://support.apple.com/en-us/118283" target="_blank" rel="noopener noreferrer">{t.apple}</a><a href="https://support.google.com/googleone/answer/16476811" target="_blank" rel="noopener noreferrer">{t.google}</a></div></details></div>
  </>;
}
