"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Check, ChevronDown, ChevronUp } from "lucide-react";
import { ForecastApplause } from "@/components/forecast-applause";
import { copy, type Language } from "@/lib/i18n";
import type { ResetEvent } from "@/lib/events";
import { RESET_HEADLINE_TIME_ZONE } from "@/lib/reset-headline.mjs";
import { verifiedForecasts } from "@/lib/verified-reset-forecasts";

const labels: Record<Language, [string, string]> = {
  ar: ["المزيد", "عرض أقل"],
  en: ["Show more", "Show less"], es: ["Ver más", "Ver menos"],
  "zh-CN": ["展开", "收起"], "zh-TW": ["展開", "收起"],
  ja: ["もっと見る", "閉じる"], ko: ["더 보기", "접기"],
};

const forecastLabels: Record<Language, [string, string, string]> = {
  ar: ["تحقّق التوقّع", "احتمال إعادة الضبط هذا الأسبوع", "التوقّع الأصلي"],
  en: ["Forecast hit", "Weekly reset chance", "Original forecast"],
  es: ["Pronóstico acertado", "Probabilidad semanal", "Pronóstico original"],
  "zh-CN": ["预测命中", "本周重置概率", "预测原帖"],
  "zh-TW": ["預測命中", "本週重置機率", "預測原文"],
  ja: ["予測的中", "今週のリセット確率", "予測の元投稿"],
  ko: ["예측 적중", "이번 주 초기화 확률", "예측 원문"],
};

function pacificDate(value: string, language: Language, year?: "numeric") {
  const options = {
    timeZone: RESET_HEADLINE_TIME_ZONE,
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    year,
  } as const;
  const date = new Date(value);
  const time = new Intl.DateTimeFormat(language, options).format(date);
  const zone = new Intl.DateTimeFormat("en-US", { ...options, timeZoneName: "short" })
    .formatToParts(date).find(part => part.type === "timeZoneName")?.value;
  return zone ? `${time} ${zone}` : time;
}

export function ResetAnnouncement({ event, language, now }: {
  event: ResetEvent; language: Language; now: number;
}) {
  const [expanded, setExpanded] = useState(false);
  const [forecastExpanded, setForecastExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const body = useRef<HTMLParagraphElement>(null);
  const t = copy[language];
  const text = event.text;
  const id = `reset-post-${event.id}`;
  const forecast = verifiedForecasts.get(event.id);
  const forecastId = `reset-forecast-${event.id}`;
  const [forecastBadge, forecastChance, forecastSource] = forecastLabels[language];
  const age = Math.max(0, now - Date.parse(event.announcedAt));
  const unit = age >= 14 * 86400000 ? "week" : age >= 86400000 ? "day" : age >= 3600000 ? "hour" : "minute";
  const unitMs = { week: 7 * 86400000, day: 86400000, hour: 3600000, minute: 60000 }[unit];
  const relativeTime = new Intl.RelativeTimeFormat(language, { numeric: "auto" }).format(-Math.max(0, Math.floor(age / unitMs)), unit);

  useEffect(() => {
    const paragraph = body.current;
    if (!paragraph) return;
    let cancelled = false;
    const measure = () => {
      if (cancelled) return;
      const lineHeight = Number.parseFloat(getComputedStyle(paragraph).lineHeight);
      setOverflows(paragraph.scrollHeight > lineHeight * 3 + 1);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(paragraph);
    void document.fonts.ready.then(measure);
    return () => { cancelled = true; observer.disconnect(); };
  }, [text]);

  return <article className="announcement-card paper-card" data-reset-id={event.id}>
    <a className="avatar announcement-avatar" href="https://x.com/_mohansolo" target="_blank" rel="noreferrer" aria-label="Varun Mohan · @_mohansolo" title="Varun Mohan · @_mohansolo"><img src="/images/varun-mohan.jpg" alt="Varun Mohan" width={48} height={48} loading="lazy" decoding="async" /></a>
    <div className="announcement-bubble">
      <div className="announcement-meta">
        <span className="announcement-age">{relativeTime}</span>
        {forecast
          ? <button type="button" className="announcement-forecast-badge" aria-expanded={forecastExpanded} aria-controls={forecastId} onClick={() => setForecastExpanded(open => !open)}>
              <Check size={13} aria-hidden="true" />{forecastBadge}<ChevronDown size={13} aria-hidden="true" />
            </button>
          : <time dateTime={event.announcedAt}>{pacificDate(event.announcedAt, language, "numeric")}</time>}
      </div>
      {forecast && <div className="announcement-forecast-record" id={forecastId} hidden={!forecastExpanded}>
        <strong>{new Intl.NumberFormat(language, { style: "percent" }).format(forecast.percentage / 100)}</strong>
        <div className="announcement-forecast-summary">
          <span>{forecastChance}<time dateTime={forecast.postedAt}>{pacificDate(forecast.postedAt, language)}</time></span>
          <ForecastApplause eventId={event.id} language={language} visible={forecastExpanded} />
        </div>
        <a href={forecast.sourceUrl} target="_blank" rel="noreferrer">{forecastSource}<ArrowUpRight size={13} aria-hidden="true" /></a>
      </div>}
      <div className="announcement-body">
      <p ref={body} id={id} className={expanded ? "reset-post-text is-expanded" : "reset-post-text"} lang="en" dir="ltr">{text}</p>
      {overflows && <button type="button" className="reset-post-toggle" aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded(value => !value)}>{expanded ? labels[language][1] : labels[language][0]}{expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}</button>}
      </div>
      <div className="announcement-footer"><a href={event.sourceUrl} target="_blank" rel="noreferrer">{t.more}</a></div>
    </div>
  </article>;
}
