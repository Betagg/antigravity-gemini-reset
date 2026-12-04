// Exactly 48 hours switches back to a request. Unknown/future dates cannot
// justify thanking someone for a reset that has not happened.
export function prayerSharePhase(announcedAt, now = Date.now()) {
  const elapsed = now - Date.parse(announcedAt);
  return Number.isFinite(elapsed) && elapsed >= 0 && elapsed < 48 * 3600000 ? 'thanks' : 'request';
}

export function prayerShareUrl(message) {
  const url = new URL('https://twitter.com/intent/tweet');
  url.searchParams.set('text', `${message}\n\n@Agy_Reset`);
  url.searchParams.set('url', 'https://reset.example/');
  return url.toString();
}
