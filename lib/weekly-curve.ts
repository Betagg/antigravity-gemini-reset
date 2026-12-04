import { estimateReset } from "./reset-forecast.mjs";
import signals from "@/content/reset-forecast-signals.json";
import type { ResetEvent } from "./events";

const DAY = 86400000;
const zone = "America/Los_Angeles";
const dateFormat = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" });
function midnight(day: string) {
  const noon = new Date(day + "T12:00:00Z");
  const offset = new Intl.DateTimeFormat("en", { timeZone: zone, timeZoneName: "longOffset" })
    .formatToParts(new Date(noon.getTime() - 6 * 3600000)).find(p => p.type === "timeZoneName")!.value.slice(3);
  return Date.parse(day + "T00:00:00" + offset);
}
function shift(day: string, by: number) { return new Date(Date.parse(day) + by * DAY).toISOString().slice(0, 10); }
export function weeklyCurve(events: ResetEvent[], now = new Date()) {
  const today = dateFormat.format(now);
  const monday = shift(today, -(new Date(today).getUTCDay() + 6) % 7);
  const verified = events.filter(e => e.verified && Date.parse(e.announcedAt) <= now.getTime());
  return Array.from({ length: 6 }, (_, index) => {
    const start = shift(monday, (index - 5) * 7);
    const weekEvents = verified.filter(e => dateFormat.format(new Date(e.announcedAt)) >= start && dateFormat.format(new Date(e.announcedAt)) < shift(start, 7));
    const days = Array.from({length: 7}, (_, i) => {
      const date = shift(start, i);
      const until = Math.min(now.getTime(), midnight(shift(date, 1)) - 1);
      const future = date > today;
      const resolved = !future && weekEvents.some(e => Date.parse(e.announcedAt) <= until);
      const baseline = estimateReset(verified, new Date(until)).percentage;
      const recent = signals.signals.filter(s => Date.parse(s.at) <= until && Date.parse(s.at) > until - 3 * DAY);
      const adjusted = baseline === null ? null : Math.min(95, Math.round(recent.reduce((v, s) => v * s.multiplier, baseline) / 5) * 5);
      const resets = weekEvents.filter(e => dateFormat.format(new Date(e.announcedAt)) === date);
      return { date, value: future ? null : resolved ? 100 : adjusted, future, resolved, signals: recent, resets };
    });
    return { start, end: shift(start, 6), days };
  });
}
export type CurveWeeks = ReturnType<typeof weeklyCurve>;
