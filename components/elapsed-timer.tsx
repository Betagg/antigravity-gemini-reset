"use client";

import { useEffect, useMemo, useState } from "react";
import { copy, type Language } from "@/lib/i18n";
import { heroResetHeadline, isHeroJustReset } from "@/lib/reset-headline.mjs";
import { resetPhase } from "@/lib/mascot.mjs";
import { ResetVote } from "@/components/reset-vote";
import { StatusMascot } from "@/components/status-mascot";
import { PrayerButton } from "@/components/prayer-button";
import { ResetScope } from "@/components/reset-scope";
import type { ResetEvent } from "@/lib/events";
import { ResetClockDigits, useResetClock } from "./reset-clock";

type TimerProps = {
  announcedAt: string; resetEvent: ResetEvent; initialNow: number; language: Language; statistics?: React.ReactNode;
  timeZone: string; showLocalTime: boolean; onToggleTimeZone: () => void;
};

export function ResetHero({ eventId, ...timer }: TimerProps & { eventId: string }) {
  const [boost, setBoost] = useState<{ eventId: string; level: number; until: number } | null>(null);

  function boostRide() {
    if (resetPhase(timer.announcedAt, Date.now()) === "rest") return;
    const now = performance.now();
    setBoost(previous => {
      const level = previous?.eventId === eventId && previous.until > now ? previous.level : 0;
      return { eventId, level: Math.min(level + 1, 4), until: now + 4000 };
    });
  }

  useEffect(() => {
    if (!boost) return;
    const timeout = setTimeout(() => {
      setBoost(current => current === boost ? null : current);
    }, Math.max(0, boost.until - performance.now()));
    return () => clearTimeout(timeout);
  }, [boost]);

  return <>
    <ElapsedTimer {...timer} rideSpeed={boost?.eventId === eventId ? 1 + boost.level * 0.25 : 1} />
    <PrayerButton key={eventId} eventId={eventId} announcedAt={timer.announcedAt} language={timer.language} onAccepted={boostRide} />
  </>;
}

function ElapsedTimer({ announcedAt, resetEvent, initialNow, language, statistics, timeZone, showLocalTime, onToggleTimeZone, rideSpeed }: TimerProps & { rideSpeed: number }) {
  const now = useResetClock(initialNow);
  const t = copy[language];

  const relativeReset = heroResetHeadline(announcedAt, now, language);
  const justReset = isHeroJustReset(announcedAt, now);
  const stamp = useMemo(() => {
    const date = new Date(announcedAt);
    const options = { timeZone, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" } as const;
    const compact = new Intl.DateTimeFormat(language, options).format(date);
    const full = new Intl.DateTimeFormat(language, { ...options, year: "numeric", month: "long", timeZoneName: "short" }).format(date);
    const abbreviation = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "short" }).formatToParts(date).find(part => part.type === "timeZoneName")?.value;
    return { compact, full, abbreviation };
  }, [announcedAt, language, timeZone]);
  const switchLabel = showLocalTime ? t.showVarunTime : t.showLocalTime;
  const phase = resetPhase(announcedAt, now);

  return <>
    <div className="elapsed-timer" role="timer" aria-live="off" aria-label={t.elapsedTimer} data-testid="elapsed-timer">
    <div className="timer-reset-date">
      {!justReset && <span>{t.lastReset.replace(/[:：]$/, "")}</span>}
      <ResetScope key={resetEvent.id} event={resetEvent} language={language}>
        <time dateTime={announcedAt}>{relativeReset}</time>
      </ResetScope>
      <button type="button" className="timer-zone-toggle" title={switchLabel}
        aria-label={`${stamp.full} · ${showLocalTime ? t.local : t.varunTime}. ${switchLabel}`}
        onClick={onToggleTimeZone}>
        <time className="timer-reset-timestamp" dateTime={announcedAt} data-time-zone={timeZone}>
          {stamp.compact} {stamp.abbreviation}{showLocalTime && ` · ${t.local}`}
        </time>
      </button>
    </div>
    <h1 className="sr-only">{t.pageTitle}</h1>
    <ResetClockDigits announcedAt={announcedAt} now={now} language={language} />
    </div>
    {statistics}
    {now - Date.parse(announcedAt) >= 72 * 3600000 && <ResetVote language={language} />}
    <StatusMascot phase={phase} speed={rideSpeed} language={language} />
  </>;
}
