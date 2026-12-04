import { clientIp } from './prayer-like-identity.mjs';

// Prompt on the third accepted prayer and every twenty-five accepted prayers after it.
export function shouldSharePrayer(slot) { return Number.isSafeInteger(slot) && slot >= 3 && (slot - 3) % 25 === 0; }
// Short windows slow scripted bursts while keeping daily prayer counts unlimited.
export const prayerRateLimitSql = `INSERT INTO email_rate_limits (key,count,expires_at) VALUES (?,1,?)
  ON CONFLICT(key) DO UPDATE SET count=CASE WHEN expires_at<=? THEN 1 ELSE count+1 END,
    expires_at=CASE WHEN expires_at<=? THEN excluded.expires_at ELSE expires_at END
  WHERE expires_at<=? OR count<? RETURNING count`;
export function prayerDay(now = new Date()) {
  const day = now.toISOString().slice(0, 10);
  return { day, resetsAt: new Date(Date.parse(`${day}T00:00:00Z`) + 86400000).toISOString() };
}
export async function dailyPrayerIdentity(request, secret, day) {
  const ip = clientIp(request);
  if (!ip || !secret) return null;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const hash = await crypto.subtle.sign('HMAC', key, encoder.encode(`prayer-daily:v1:${day}:${ip}`));
  return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, '0')).join('');
}
// Repeat four deterministic 3–5-click gaps without allocating an unbounded
// milestone list. The same browser/day keeps its rhythm across tabs and reloads.
export function shouldCelebratePrayer(ipHash, slot) {
  if (!Number.isSafeInteger(slot) || slot < 1) return false;
  const gaps = Array.from({ length: 4 }, (_, i) => 3 + parseInt(ipHash.slice(i * 2, i * 2 + 2), 16) % 3);
  const position = (slot - 1) % gaps.reduce((sum, gap) => sum + gap, 0) + 1;
  let milestone = 0;
  return gaps.some(gap => { milestone += gap; return milestone === position; });
}
// This single statement allocates a slot and counts the prayer atomically, across
// reset rounds. Request IDs make retries idempotent; SQLite serializes writers.
export const insertDailyPrayerSql = `INSERT INTO prayers
  (id, event_id, country, created_at, ip_hash, day, daily_slot)
  SELECT ?, ?, ?, ?, ?, ?, COALESCE(MAX(daily_slot), 0) + 1
  FROM prayers WHERE ip_hash = ? AND day = ?
  ON CONFLICT DO NOTHING RETURNING daily_slot`;
