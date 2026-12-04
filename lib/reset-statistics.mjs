const DAY = 86400000;

// Only recorded, already effective announcements count. Intervals use elapsed
// time, so changing the display timezone cannot change these statistics.
export function resetStatistics(events, now) {
  const unique = new Map();
  for (const event of events) {
    const time = Date.parse(event.announcedAt);
    if (event.id && event.verified && Number.isFinite(time) && time <= now && !unique.has(event.id)) unique.set(event.id, time);
  }
  const times = [...unique.values()].sort((a, b) => a - b);
  const gaps = times.slice(1).map((time, index) => (time - times[index]) / DAY);
  return {
    count: times.length,
    averageDays: gaps.length ? gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length : null,
    lastIntervalDays: gaps.at(-1) ?? null,
    previousResetTime: times.at(-2) ?? null,
  };
}
