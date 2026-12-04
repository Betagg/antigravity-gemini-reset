"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import type { Language } from "@/lib/i18n";
import { countryFlagSrc, countryFlagNeedsOutline, normalizeCountry } from "@/lib/prayer-country.mjs";

export type PrayerCountry = { country: string; count: number };
const labels = {
  ar: ["تمنّيات من {n} دولة ومنطقة", "اعرض الكل", "إخفاء", "يبدأ إحصاء البلدان مع التمنّيات الجديدة", "يُحدَّد البلد من موقع الشبكة. التمنّيات القديمة لا تتضمّن هذه البيانات."],
  en: ["Countries and regions: {n}", "Show all", "Show less", "Country and region stats start with new prayers.", "Based on network location; older prayers have no location data."],
  "zh-CN": ["来自 {n} 个国家和地区", "展开全部", "收起", "国家统计从新祈祷开始累计", "按网络位置统计；历史祈祷没有国家数据。"],
  "zh-TW": ["來自 {n} 個國家與地區", "展開全部", "收起", "國家統計從新祈禱開始累計", "依網路位置統計；歷史祈禱沒有國家資料。"],
  es: ["Países y regiones: {n}", "Ver todos", "Ver menos", "El recuento por país empieza con nuevas oraciones.", "Según la ubicación de red; las oraciones anteriores no tienen país registrado."],
  ja: ["{n} の国・地域からの祈り", "すべて表示", "折りたたむ", "国別集計は新しい祈りから始まります", "ネットワークの位置で集計。過去の祈りには国の記録がありません。"],
  ko: ["{n}개 국가·지역의 기도", "모두 보기", "접기", "국가별 집계는 새로운 기도부터 시작합니다", "네트워크 위치 기준이며 이전 기도에는 국가 정보가 없습니다."],
};
const unknownLabels = {
  ar: ["المنطقة غير معروفة", "طلب قديم أو تعذّر تحديد موقع الشبكة."],
  en: ["Unknown region", "Older prayers or requests without network location."],
  "zh-CN": ["地区未知", "历史祈祷，或无法识别网络位置的请求。"],
  "zh-TW": ["地區未知", "歷史祈禱，或無法辨識網路位置的請求。"],
  es: ["Región desconocida", "Oraciones anteriores o solicitudes sin ubicación de red."],
  ja: ["地域不明", "過去の祈り、またはネットワークの位置を特定できないリクエスト。"],
  ko: ["지역 미상", "이전 기도 또는 네트워크 위치를 확인할 수 없는 요청입니다."],
};
export function validCountries(value: unknown): PrayerCountry[] {
  if (!Array.isArray(value)) return [];
  return value.filter((x): x is PrayerCountry => !!x && !!normalizeCountry(x.country) && Number.isSafeInteger(x.count) && x.count > 0);
}
function CountryFlag({ country }: { country: string }) {
  const [failed, setFailed] = useState(false);
  return failed ? <span className="prayer-country-code" aria-hidden="true">{country}</span>
    : <img className="prayer-country-flag" data-soft-outline={countryFlagNeedsOutline(country) || undefined} src={countryFlagSrc(country)} width={27} height={20} loading="lazy" decoding="async" alt="" aria-hidden="true" onError={() => setFailed(true)} />;
}
export function PrayerCountries({ countries, total, language }: { countries: PrayerCountry[]; total: number; language: Language }) {
  const [expanded, setExpanded] = useState(false);
  const [overflow, setOverflow] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  const t = labels[language];
  const names = new Intl.DisplayNames([language], { type: "region" });
  const unknownCount = Math.max(0, total - countries.reduce((sum, row) => sum + row.count, 0));
  const unknown = unknownLabels[language];
  useEffect(() => {
    const element = list.current;
    if (!element) return;
    const measure = () => setOverflow(element.scrollHeight > 72);
    const observer = new ResizeObserver(measure);
    observer.observe(element); measure();
    void document.fonts.ready.then(measure);
    return () => observer.disconnect();
  }, [countries, unknownCount]);
  return <div className="prayer-countries">
    <p className="prayer-country-summary">{countries.length ? t[0].replace("{n}", new Intl.NumberFormat(language).format(countries.length)) : t[3]}</p>
    {(countries.length > 0 || unknownCount > 0) && <>
      <ul className="prayer-country-flags" ref={list} data-expanded={expanded} aria-label={t[0].replace("{n}", String(countries.length))}>
        {countries.map(({ country, count }) => <li className="prayer-country" key={country} title={`${names.of(country)} · ${new Intl.NumberFormat(language).format(count)}`} aria-label={`${names.of(country)}: ${new Intl.NumberFormat(language).format(count)}`}><CountryFlag country={country} /><span aria-hidden="true">{new Intl.NumberFormat(language).format(count)}</span></li>)}
        {unknownCount > 0 && <li className="prayer-country" title={unknown[1]} aria-label={`${unknown[0]}: ${new Intl.NumberFormat(language).format(unknownCount)}`}><span aria-hidden="true">🌐</span><span>{unknown[0]} {new Intl.NumberFormat(language).format(unknownCount)}</span></li>}
      </ul>
      {overflow && <button className="prayer-country-more" type="button" aria-label={expanded ? t[2] : t[1]} title={expanded ? t[2] : t[1]} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}><ChevronDown size={20} aria-hidden="true" /></button>}
    </>}
  </div>;
}
