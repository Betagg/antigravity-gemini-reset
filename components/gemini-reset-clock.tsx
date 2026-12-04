"use client";

import { copy, type Language } from "@/lib/i18n";
import { heroResetHeadline } from "@/lib/reset-headline.mjs";
import { ResetClockDigits, useResetClock } from "./reset-clock";
import styles from "./gemini-reset-panel.module.css";

type Props = {
  announcedAt: string;
  initialNow: number;
  language: Language;
  label: string;
  timestamp: string;
  fullTimestamp: string;
};

export function GeminiResetClock({ announcedAt, initialNow, language, label, timestamp, fullTimestamp }: Props) {
  const now = useResetClock(initialNow);

  return <>
    <div className={`timer-reset-date ${styles.status}`}>
      <h2 id="latest-gemini-heading">{label}</h2>
      <time className={styles.elapsed} dateTime={announcedAt}>
        {heroResetHeadline(announcedAt, now, language)}
      </time>
      <time className="timer-reset-timestamp" dateTime={announcedAt} title={fullTimestamp}>{timestamp}</time>
    </div>
    <div className={styles.clock} role="timer" aria-live="off" aria-label={copy[language].elapsedTimer}>
      <ResetClockDigits announcedAt={announcedAt} now={now} language={language} />
    </div>
  </>;
}
