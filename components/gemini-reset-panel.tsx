import { Send } from "lucide-react";
import { geminiResetCopy } from "@/content/gemini-reset-copy";
import { recentGeminiResets } from "@/lib/classify.mjs";
import { contentPath } from "@/lib/content-navigation";
import { sourceLinks } from "@/lib/editorial";
import { copy, type Language } from "@/lib/i18n";
import { RESET_HEADLINE_TIME_ZONE } from "@/lib/reset-headline.mjs";
import { getState } from "@/lib/state";
import { getTelegramGroupUrl } from "@/lib/telegram";
import { serverNow } from "@/lib/time.mjs";
import { EmailSubscribe } from "./email-subscribe";
import { GeminiResetClock } from "./gemini-reset-clock";
import styles from "./gemini-reset-panel.module.css";

export async function GeminiResetPanel({ language }: { language: Language }) {
  const t = geminiResetCopy[language];
  const now = serverNow();
  const state = await getState().catch(() => null);
  const [latest, ...earlier] = recentGeminiResets(state?.events ?? [], now);
  const home = contentPath(language);
  const telegramUrl = getTelegramGroupUrl();
  const utc = new Intl.DateTimeFormat(language, {
    dateStyle: "medium", timeStyle: "short", timeZone: "UTC",
  });
  const compactUtc = new Intl.DateTimeFormat(language, {
    month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "UTC",
  });
  const pacific = new Intl.DateTimeFormat(language, {
    year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
    timeZone: RESET_HEADLINE_TIME_ZONE, timeZoneName: "short",
  });
  const latestDate = latest ? new Date(latest.event.announcedAt) : null;

  return <section className={styles.panel} id="latest-gemini-reset" aria-labelledby="latest-gemini-heading">
    {latest && latestDate
      ? <GeminiResetClock announcedAt={latest.event.announcedAt} initialNow={now} language={language}
          label={t.latest} timestamp={`${compactUtc.format(latestDate)} UTC`}
          fullTimestamp={`${utc.format(latestDate)} UTC`} />
      : <div className={`timer-reset-date ${styles.status}`}>
          <h2 id="latest-gemini-heading">{t.latest}</h2>
          <p className={styles.note}>{state ? t.empty : t.unavailable}</p>
        </div>}
    {latest && <div className={styles.source}>
      <a href={latest.event.sourceUrl} target="_blank" rel="noreferrer">{copy[language].original}</a>
    </div>}
    <div id="gemini-reset-alerts" className={styles.channels} role="group" aria-label={t.alerts}>
      <a className={styles.channel} href="https://x.com/Agy_Reset" target="_blank" rel="noreferrer"
        aria-label="X · @Agy_Reset" title="@Agy_Reset">
        <span className={styles.xMark} aria-hidden="true">𝕏</span>
      </a>
      {telegramUrl && <a className={styles.channel} href={telegramUrl} target="_blank" rel="noreferrer"
        data-analytics-event="telegram_click" data-placement="gemini_guide">
        <Send size={16} aria-hidden="true" />
        <span>{copy[language].telegramJoin}</span>
      </a>}
      <EmailSubscribe language={language} triggerClassName={styles.channel} showLabel />
    </div>
    <details className={styles.details}>
      <summary>{t.details}</summary>
      {latest && <>
        <ol className={styles.posts}>
          {[latest, ...earlier].map(({ event, allModels, audience }) => {
            const date = new Date(event.announcedAt);
            const models = allModels ? t.allModels : event.models.join(" · ");
            return <li className={styles.post} key={event.id}>
              <a className={styles.avatar} href="https://x.com/_mohansolo" target="_blank" rel="noreferrer"
                aria-label="Varun Mohan · @_mohansolo">
                <img src="/images/varun-mohan.jpg" alt="" width={38} height={38} loading="lazy" decoding="async" />
              </a>
              <div className={styles.postBubble}>
                <div className={styles.byline}><strong>Varun Mohan</strong> <span>@_mohansolo</span></div>
                <div className={styles.postMeta}>
                  <time dateTime={event.announcedAt}>{event.id === latest.event.id
                    ? `${pacific.format(date)} · ${t.pacific}` : `${utc.format(date)} UTC`}</time>
                  <span>{models} · {t[audience]}</span>
                </div>
                <blockquote className={styles.postText} lang="en" dir="ltr" cite={event.sourceUrl}>{event.text}</blockquote>
                <a className={styles.postSource} href={event.sourceUrl} target="_blank" rel="noreferrer">{copy[language].original}</a>
              </div>
            </li>;
          })}
        </ol>
        <p className={styles.note}>{t.scope}</p>
      </>}
      <a href={`${home}#history`}>{t.history}</a>
    </details>
  </section>;
}

export function GeminiResetRules({ language }: { language: Language }) {
  const t = geminiResetCopy[language];
  const products = [
    { name: "Antigravity", rule: t.antigravity, source: sourceLinks.plans.url },
    { name: "Gemini App", rule: t.app, source: sourceLinks.geminiApps.url },
    { name: "Gemini API / AI Studio", rule: t.api, source: sourceLinks.geminiApi.url },
  ];

  return <section id="gemini-reset-times" aria-labelledby="gemini-reset-times-heading">
    <h2 id="gemini-reset-times-heading">{t.rules}</h2>
    <dl className={styles.rules}>{products.map(({ name, rule, source }) =>
      <div className={styles.rule} key={name}>
        <dt><a href={source} target="_blank" rel="noreferrer">{name}<span aria-hidden="true"> ↗</span></a></dt>
        <dd>{rule[0]} <span>{rule[1]}</span></dd>
      </div>,
    )}</dl>
  </section>;
}
