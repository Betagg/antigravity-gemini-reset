"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ResetEvent } from "@/lib/events";
import { copy, type Language } from "@/lib/i18n";
import { dayKey, resetHistoryRange } from "@/lib/time.mjs";
import { historyDayMessage, localizedResetAnnouncement } from "@/lib/reset-history-copy.mjs";

const historyNavigation: Record<Language, [string, string]> = {
  ar: ["اعرض تواريخ أقدم", "اعرض تواريخ أحدث"],
  en: ["View earlier dates", "View later dates"],
  es: ["Ver fechas anteriores", "Ver fechas posteriores"],
  "zh-CN": ["查看更早日期", "查看较晚日期"],
  "zh-TW": ["查看較早日期", "查看較晚日期"],
  ja: ["前の日付を表示", "後の日付を表示"],
  ko: ["이전 날짜 보기", "이후 날짜 보기"],
};

const dayMs = 86400000;
type HistoryPreview = { kind: "post"; event: ResetEvent } | { kind: "month"; key: string; label: string } | { kind: "day"; key: string };

export function ResetHistory({ events, language, zone, now }: {
  events: ResetEvent[];
  language: Language;
  zone: string;
  now: number;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const tooltip = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const tooltipId = useId();
  const [bounds, setBounds] = useState({ earlier: false, later: false });
  const [preview, setPreview] = useState<{ anchor: HTMLElement; content: HistoryPreview } | null>(null);
  const [position, setPosition] = useState<{ left: number; top: number; arrow: number; below: boolean } | null>(null);
  const t = copy[language];
  const inlineDirection = language === "ar" ? -1 : 1;
  const today = dayKey(now, zone);
  const { byDay, byMonth, oldestDay } = useMemo(() => {
    const byDay = new Map<string, ResetEvent[]>();
    const byMonth = new Map<string, number>();
    let oldestDay: string | undefined;
    for (const event of events) {
      const key = dayKey(event.announcedAt, zone);
      const monthKey = key.slice(0, 7);
      byMonth.set(monthKey, (byMonth.get(monthKey) ?? 0) + 1);
      const matches = byDay.get(key);
      if (matches) matches.push(event);
      else byDay.set(key, [event]);
      if (!oldestDay || key < oldestDay) oldestDay = key;
    }
    return { byDay, byMonth, oldestDay };
  }, [events, zone]);
  const { first, last } = resetHistoryRange(today, oldestDay);
  const days = useMemo(() => Array.from({ length: (last - first) / dayMs + 1 }, (_, index) => {
    const time = first + index * dayMs;
    const date = new Date(time);
    const monthStart = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
    return {
      date,
      key: date.toISOString().slice(0, 10),
      day: date.getUTCDate(),
      column: Math.floor((date.getUTCDate() - 1 + monthStart.getUTCDay()) / 7) + 1,
      row: date.getUTCDay() + 2,
    };
  }), [first, last]);
  const months = useMemo(() => {
    const groups: { key: string; date: Date; days: typeof days; weekCount: number }[] = [];
    for (const cell of days) {
      const key = cell.key.slice(0, 7);
      let group = groups.at(-1);
      if (group?.key !== key) {
        group = { key, date: cell.date, days: [], weekCount: 0 };
        groups.push(group);
      }
      group.days.push(cell);
      group.weekCount = cell.column;
    }
    return groups;
  }, [days]);
  const recentMonth = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 3, 1)).toISOString().slice(0, 7);
  const weekday = new Intl.DateTimeFormat(language, { weekday: "short", timeZone: "UTC" });
  const month = new Intl.DateTimeFormat(language, { month: "short", timeZone: "UTC" });
  const monthYear = new Intl.DateTimeFormat(language, { month: "long", year: "numeric", timeZone: "UTC" });
  const formattedDay = new Intl.DateTimeFormat(language, { dateStyle: "full", timeZone: "UTC" });
  const compactDate = new Intl.DateTimeFormat(language, { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
  const zoneName = new Intl.DateTimeFormat("en", { timeZone: zone, timeZoneName: "short" });
  function calendarDate(key: string, instant = `${key}T12:00:00Z`) {
    const label = compactDate.format(new Date(`${key}T00:00:00Z`));
    const suffix = zoneName.formatToParts(new Date(instant)).find(part => part.type === "timeZoneName")?.value ?? zone;
    return `${label} (${suffix})`;
  }
  const number = new Intl.NumberFormat(language);
  const dayMessage = (key: string) => historyDayMessage(key, today, language);
  const announcement = preview?.content.kind === "post" ? localizedResetAnnouncement(preview.content.event, language) : null;

  const closePreview = useCallback(() => {
    clearTimeout(closeTimer.current);
    setPreview(null);
    setPosition(null);
  }, []);

  function openPreview(anchor: HTMLElement, content: HistoryPreview) {
    clearTimeout(closeTimer.current);
    setPreview(previous => previous?.anchor === anchor ? previous : { anchor, content });
  }

  function scheduleClose() {
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(closePreview, 160);
  }

  useEffect(() => () => clearTimeout(closeTimer.current), []);
  useLayoutEffect(() => closePreview(), [closePreview, zone]);

  useLayoutEffect(() => {
    if (!preview) return;
    const place = () => {
      const frame = viewport.current;
      const box = tooltip.current;
      if (!frame || !box) return;
      const anchor = preview.anchor.getBoundingClientRect();
      const visible = frame.getBoundingClientRect();
      if (!preview.anchor.isConnected || anchor.right <= visible.left || anchor.left >= visible.right || anchor.bottom <= 0 || anchor.top >= innerHeight) {
        closePreview();
        return;
      }
      const center = anchor.left + anchor.width / 2;
      const width = document.documentElement.clientWidth;
      const margin = 12;
      const left = Math.max(margin, Math.min(center - box.offsetWidth / 2, width - box.offsetWidth - margin));
      const above = anchor.top - box.offsetHeight - 10;
      const below = above < margin;
      const top = below ? Math.max(margin, Math.min(anchor.bottom + 10, innerHeight - box.offsetHeight - margin)) : above;
      const arrow = Math.max(margin, Math.min(center - left - 5, box.offsetWidth - 22));
      setPosition(previous => previous?.left === left && previous.top === top && previous.arrow === arrow && previous.below === below
        ? previous : { left, top, arrow, below });
    };
    function dismissOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") closePreview();
    }
    place();
    window.addEventListener("scroll", place, { capture: true, passive: true });
    window.addEventListener("resize", place);
    window.addEventListener("keydown", dismissOnEscape);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
      window.removeEventListener("keydown", dismissOnEscape);
    };
  }, [closePreview, preview]);

  const updateBounds = useCallback(() => {
    const frame = viewport.current;
    if (!frame) return;
    const offset = frame.scrollLeft * inlineDirection;
    const earlier = offset > 1;
    const later = offset + frame.clientWidth < frame.scrollWidth - 1;
    setBounds(previous => previous.earlier === earlier && previous.later === later ? previous : { earlier, later });
  }, [inlineDirection]);

  useLayoutEffect(() => {
    const frame = viewport.current;
    const weeks = grid.current;
    if (!frame || !weeks) return;
    const alignLatest = () => {
      const mobile = window.matchMedia("(max-width: 650px)").matches;
      const target = weeks.querySelector<HTMLElement>(mobile ? `[data-day="${today}"]` : `[data-month="${recentMonth}"]`);
      if (target) {
        const frameRect = frame.getBoundingClientRect();
        const targetRect = target.getBoundingClientRect();
        const offset = frame.scrollLeft * inlineDirection;
        const fromStart = inlineDirection < 0 ? frameRect.right - targetRect.right : targetRect.left - frameRect.left;
        const aligned = mobile ? Math.max(0, offset + fromStart + 2 * targetRect.width - frame.clientWidth) : offset + fromStart;
        frame.scrollLeft = aligned * inlineDirection;
      }
      updateBounds();
    };
    alignLatest();
    const resize = new ResizeObserver(alignLatest);
    resize.observe(frame);
    return () => resize.disconnect();
  }, [recentMonth, today, months, updateBounds, zone, inlineDirection]);

  function navigate(direction: number) {
    const frame = viewport.current;
    if (!frame) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    frame.scrollBy({ left: direction * inlineDirection * frame.clientWidth, behavior: reduceMotion ? "auto" : "smooth" });
  }

  return <section id="history" className="history-section reset-history" aria-labelledby="history-heading">
    <div className="reset-history-header">
      <h2 id="history-heading">{t.historyTitle}</h2>
      <div className="reset-history-controls">
        <button type="button" className="icon-button" aria-label={historyNavigation[language][0]} onClick={() => navigate(-1)} disabled={!bounds.earlier}><ChevronLeft size={18} aria-hidden="true" /></button>
        <button type="button" className="icon-button" aria-label={historyNavigation[language][1]} onClick={() => navigate(1)} disabled={!bounds.later}><ChevronRight size={18} aria-hidden="true" /></button>
      </div>
    </div>
    <div className="reset-history-card">
      <div className="reset-history-weekdays" aria-hidden="true">
        {[1, 3, 5].map(day => <span key={day} style={{ gridRow: day + 2 }}>{weekday.format(Date.UTC(2026, 9, 18 + day))}</span>)}
      </div>
      <div className="reset-history-scroll" ref={viewport} onScroll={updateBounds} tabIndex={0} role="region" aria-label={t.historyTitle}>
        <div className="reset-history-weeks" ref={grid}>
          {months.map(group => {
            const { key } = group;
            const label = monthYear.format(group.date);
            const content = { kind: "month", key, label } as const;
            return <div className="reset-history-month" key={key} data-month={key} role="group" aria-label={label}
              style={{ gridTemplateColumns: `repeat(${group.weekCount}, var(--history-week-size))` }}>
              <span className="reset-history-month-label" tabIndex={0}
                aria-label={label} aria-describedby={preview?.content.kind === "month" && preview.content.key === key ? tooltipId : undefined}
                onPointerEnter={event => { if (event.pointerType === "mouse") openPreview(event.currentTarget, content); }}
                onPointerLeave={event => { if (!event.currentTarget.matches(":focus-visible")) scheduleClose(); }}
                onFocus={event => { if (event.currentTarget.matches(":focus-visible")) openPreview(event.currentTarget, content); }}
                onBlur={closePreview}><span>{month.format(group.date)}</span></span>
              {group.days.map(cell => {
                const records = byDay.get(cell.key);
                const post = records?.[0];
                const position = { gridColumn: cell.column, gridRow: cell.row };
                const dateLabel = formattedDay.format(cell.date);
                return post && records
                  ? <a className="reset-history-day reset-history-hit" key={cell.key} style={position} data-day={cell.key}
                      href={post.sourceUrl} target="_blank" rel="noreferrer"
                      aria-label={`${dateLabel} · ${t.eventDay} (${records.length}) · ${t.original}`}
                      aria-describedby={preview?.content.kind === "post" && preview.content.event.id === post.id ? tooltipId : undefined}
                      onPointerEnter={event => { if (event.pointerType === "mouse") openPreview(event.currentTarget, { kind: "post", event: post }); }}
                      onPointerLeave={event => { if (!event.currentTarget.matches(":focus-visible")) scheduleClose(); }}
                      onFocus={event => { if (event.currentTarget.matches(":focus-visible")) openPreview(event.currentTarget, { kind: "post", event: post }); }}
                      onBlur={closePreview}>{number.format(cell.day)}</a>
                  : <button type="button" className="reset-history-day reset-history-empty" key={cell.key} style={position} data-day={cell.key}
                      aria-label={`${dateLabel} · ${dayMessage(cell.key)}`}
                      aria-describedby={preview?.content.kind === "day" && preview.content.key === cell.key ? tooltipId : undefined}
                      onPointerEnter={event => { if (event.pointerType === "mouse") openPreview(event.currentTarget, { kind: "day", key: cell.key }); }}
                      onPointerLeave={event => { if (!event.currentTarget.matches(":focus-visible")) scheduleClose(); }}
                      onFocus={event => { if (event.currentTarget.matches(":focus-visible")) openPreview(event.currentTarget, { kind: "day", key: cell.key }); }}
                      onClick={event => openPreview(event.currentTarget, { kind: "day", key: cell.key })}
                      onBlur={closePreview} />;
              })}
            </div>;
          })}
        </div>
      </div>
      <div className="reset-history-legend">
        <span><i aria-hidden="true" />{t.unknownDay}</span>
        <span><i aria-hidden="true" />{t.resetList}</span>
      </div>
    </div>
    {preview && createPortal(
      <div id={tooltipId} ref={tooltip} role="tooltip" className="reset-history-tooltip" data-below={position?.below} data-kind={preview.content.kind}
        style={position ? { left: position.left, top: position.top, "--history-tooltip-arrow": `${position.arrow}px` } as CSSProperties : { visibility: "hidden" }}
        onPointerEnter={() => clearTimeout(closeTimer.current)} onPointerLeave={scheduleClose}>
        {preview.content.kind === "post" ? <>
          <div className="reset-history-tooltip-meta">
            <time dateTime={preview.content.event.announcedAt}>{calendarDate(dayKey(preview.content.event.announcedAt, zone), preview.content.event.announcedAt)}</time>
            <span>@{preview.content.event.author}</span>
          </div>
          <p lang={language}>{announcement?.text}</p>
          <div className="reset-history-tooltip-footer">
            {announcement?.label && <span>{announcement.label}</span>}
            <a href={preview.content.event.sourceUrl} target="_blank" rel="noreferrer">{t.original}</a>
          </div>
        </> : preview.content.kind === "day" ? <>
          <strong><time dateTime={preview.content.key}>{calendarDate(preview.content.key)}</time></strong>
          <p>{dayMessage(preview.content.key)}</p>
        </> : <>
          <strong>{preview.content.label}</strong>
          <p>{t.resetList} · {number.format(byMonth.get(preview.content.key) ?? 0)}</p>
        </>}
      </div>,
      document.body,
    )}
  </section>;
}
