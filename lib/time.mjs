export function serverNow() {
  return Date.now();
}
export function dayKey(value, timeZone) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(value));
  return ["year", "month", "day"].map((key) => parts.find((part) => part.type === key).value).join("-");
}
export function elapsedParts(announcedAt, now) {
  const difference = now - Date.parse(announcedAt);
  const seconds = Number.isFinite(difference) ? Math.max(0, Math.floor(difference / 1000)) : 0;
  return [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60];
}
export function eventIntervals(events) {
  const times = [...new Set(events.map((event) => Date.parse(event.announcedAt)))].filter(Number.isFinite).sort((a, b) => a - b);
  if (times.length < 2) return { average: null, longest: null };
  const intervals = times.slice(1).map((value, index) => (value - times[index]) / 86400000);
  return { average: intervals.reduce((a, b) => a + b, 0) / intervals.length, longest: Math.max(...intervals) };
}
export function calendarDays(year, month) {
  const offset = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const count = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return Array.from({ length: offset + count }, (_, i) => i < offset ? null : i - offset + 1);
}

export function resetHistoryRange(today, oldestDay) {
  const day = 86400000;
  const current = new Date(`${today}T00:00:00Z`);
  const year = current.getUTCFullYear();
  const month = current.getUTCMonth();
  const recentMonth = Date.UTC(year, month - 2, 1);
  const oldestMonth = oldestDay ? Date.parse(`${oldestDay.slice(0, 7)}-01T00:00:00Z`) : recentMonth;
  const first = Math.min(Date.UTC(year, month - 5, 1), oldestMonth);
  const last = Date.UTC(year, month + 1, 0);
  const weekStart = first - new Date(first).getUTCDay() * day;
  const columnAt = value => Math.floor((value - weekStart) / (7 * day));
  return { first, last, weekStart, weekCount: columnAt(last) + 1, recentColumn: columnAt(recentMonth), latestColumn: columnAt(current.getTime()) };
}
