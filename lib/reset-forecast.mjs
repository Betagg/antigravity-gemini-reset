import { voteWindow } from './reset-votes.mjs';

// A small-sample frequency estimate, using the latest three positive intervals.
// The display floor and ceiling express uncertainty at both ends of the scale.
export function estimateReset(events, now = new Date()) {
  const stamp = now.getTime();
  const window = voteWindow(now, events);
  const history = [...new Map(events
    .filter(event => Number.isFinite(Date.parse(event.announcedAt)) && Date.parse(event.announcedAt) <= stamp)
    .map(event => [event.id, event])).values()]
    .sort((a, b) => Date.parse(a.announcedAt) - Date.parse(b.announcedAt));
  const timestamps = history.map(event => Date.parse(event.announcedAt));
  const intervals = timestamps.slice(1)
    .map((time, index) => (time - timestamps[index]) / 86400000)
    .filter(days => days > 0)
    .slice(-3);
  const base = { confirmed: false, sampleSize: history.length, checkedAt: now.toISOString(), sources: [] };
  if (!intervals.length) return { ...base, percentage: null };
  const averageIntervalDays = intervals.reduce((sum, days) => sum + days, 0) / intervals.length;
  const remainingDays = Math.max(0, (Date.parse(window.end) - stamp) / 86400000);
  const raw = 100 * (1 - Math.exp(-remainingDays / averageIntervalDays));
  return {
    ...base,
    percentage: Math.max(5, Math.min(95, Math.round(raw / 5) * 5)),
    recentIntervals: intervals.map(days => Math.round(days * 10) / 10),
    averageIntervalDays,
  };
}
