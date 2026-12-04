// Anonymous, host-only browser identity. This is not an X login or a user profile.
// Signing prevents callers from choosing another browser's counter. Only a
// day-scoped HMAC is stored in the legacy prayers.ip_hash column.
export const PRAYER_VISITOR_COOKIE = 'agy_prayer_visitor';
const encode = value => new TextEncoder().encode(value);
const hex = bytes => [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');

export async function browserPrayerIdentity(request, secret, day) {
  if (!secret) return null;
  const key = await crypto.subtle.importKey('raw', encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
  const raw = request.headers.get('cookie')?.split(';').map(s => s.trim()).find(s => s.startsWith(`${PRAYER_VISITOR_COOKIE}=`))?.slice(PRAYER_VISITOR_COOKIE.length + 1);
  const match = raw?.match(/^([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})\.([a-f0-9]{64})$/);
  const signed = match && await crypto.subtle.verify('HMAC', key,
    Uint8Array.from(match[2].match(/../g), byte => parseInt(byte, 16)), encode(`prayer-browser:v1:${match[1]}`));
  const visitorId = signed ? match[1] : crypto.randomUUID();
  let setCookie = null;
  if (!signed) {
    const signature = hex(await crypto.subtle.sign('HMAC', key, encode(`prayer-browser:v1:${visitorId}`)));
    setCookie = `${PRAYER_VISITOR_COOKIE}=${visitorId}.${signature}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${new URL(request.url).protocol === 'https:' ? '; Secure' : ''}`;
  }
  const hash = hex(await crypto.subtle.sign('HMAC', key, encode(`prayer-browser-day:v1:${day}:${visitorId}`)));
  return { hash, setCookie };
}
