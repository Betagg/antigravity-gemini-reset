"use client";

import { useEffect, useState } from "react";
import { copy, type Language } from "@/lib/i18n";
import { elapsedParts } from "@/lib/time.mjs";

export function useResetClock(initialNow: number) {
  const [now, setNow] = useState(initialNow);

  useEffect(() => {
    let tick: ReturnType<typeof setInterval> | undefined;
    const sync = () => {
      clearInterval(tick);
      if (document.hidden) return;
      setNow(Date.now());
      // Read the clock on each tick so a suspended tab never accrues drift.
      tick = setInterval(() => setNow(Date.now()), 1000);
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearInterval(tick);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  return now;
}

export function ResetClockDigits({ announcedAt, now, language }: { announcedAt: string; now: number; language: Language }) {
  const t = copy[language];
  const labels = [t.timerDays, t.timerHours, t.timerMinutes, t.timerSeconds];
  const format = new Intl.NumberFormat(language, { minimumIntegerDigits: 2, useGrouping: false });

  return <div className="timer-digits" translate="no" dir="ltr">
    {elapsedParts(announcedAt, now).map((value, index) => <span className="timer-unit" key={labels[index]}>
      <span className="timer-value">{format.format(value)}</span>
      <span className="timer-label">{labels[index]}</span>
    </span>)}
  </div>;
}
