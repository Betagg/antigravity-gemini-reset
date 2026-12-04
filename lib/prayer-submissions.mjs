import { clientIp } from './prayer-like-identity.mjs';

export const PRAYER_CONSENT_VERSION = 'public-prayer-v1';

export { parsePrayerLink } from './prayer-link.mjs';

export async function prayerSubmissionIdentity(request, secret, day) {
  const ip = clientIp(request);
  if (!ip || !secret) return null;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const hash = await crypto.subtle.sign('HMAC', key, encoder.encode(`prayer-submission:v1:${day}:${ip}`));
  return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, '0')).join('');
}

// Atomic cap: five distinct links per network per UTC day; duplicate IDs consume
// no slot. A link is not a published/verified prayer, and never updates prayers.
export const insertPrayerSubmissionSql = `INSERT INTO prayer_submissions
  (id, handle, source_url, submitted_at, consent_version, status, ip_hash, day, daily_slot)
  SELECT ?, ?, ?, ?, ?, 'pending', ?, ?, COALESCE(MAX(daily_slot), 0) + 1
  FROM prayer_submissions WHERE ip_hash = ? AND day = ?
  HAVING COALESCE(MAX(daily_slot), 0) < 5
  ON CONFLICT DO NOTHING RETURNING id`;
