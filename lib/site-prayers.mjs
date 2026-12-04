import { clientIp } from './prayer-like-identity.mjs';

export const SITE_PRAYER_CONSENT = 'site-prayer-v1';
export const validShareId = value => typeof value === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value);
export const validPrayerCursorId = value => typeof value === 'string' && /^(?:\d{10,25}|site-[a-f0-9]{64})$/.test(value);

async function hmac(secret, value) {
  const bytes = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', bytes.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', key, bytes.encode(value)))].map(b => b.toString(16).padStart(2, '0')).join('');
}
export async function sitePrayerIdentity(request, secret, day, shareId) {
  const ip = clientIp(request);
  if (!ip || !secret || !validShareId(shareId)) return null;
  const ipHash = await hmac(secret, `site-prayer:v1:${day}:${ip}`);
  return { ipHash, id: `site-${await hmac(secret, `${ipHash}:${shareId.toLowerCase()}`)}` };
}

// Retried clicks keep the same ID. Atomic slots cap publication at five per
// network per UTC day. Site prayers never claim an X identity.
export const insertSitePrayerSql = `INSERT INTO site_prayers
  (id, text, language, posted_at, consent_version, ip_hash, day, daily_slot)
  SELECT ?, ?, ?, ?, ?, ?, ?, COALESCE(MAX(daily_slot),0)+1
  FROM site_prayers WHERE ip_hash=? AND day=?
  HAVING COALESCE(MAX(daily_slot),0)<5
  ON CONFLICT DO NOTHING`;

export const prayerFeedUnion = `SELECT p.id, p.handle, p.name, p.avatar_url AS avatarUrl, p.text, p.posted_at AS postedAt,
  'x' AS source, (SELECT count(*) FROM prayer_post_likes WHERE post_id=p.id) AS likes,
  EXISTS(SELECT 1 FROM prayer_post_likes WHERE post_id=p.id AND ip_hash=?) AS liked FROM prayer_posts p
  UNION ALL SELECT p.id, NULL, NULL, NULL, p.text, p.posted_at, 'site',
  (SELECT count(*) FROM site_prayer_likes WHERE post_id=p.id),
  EXISTS(SELECT 1 FROM site_prayer_likes WHERE post_id=p.id AND ip_hash=?) FROM site_prayers p`;
