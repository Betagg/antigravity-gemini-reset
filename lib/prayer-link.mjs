// Client-safe permalink parser; a valid URL is still unverified. Never fetch a
// visitor-provided URL or treat this syntax check as publication verification.
export function parsePrayerLink(value) {
  if (typeof value !== 'string' || value.length > 512) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' || url.username || url.password || url.port ||
        !['x.com', 'www.x.com', 'twitter.com', 'www.twitter.com'].includes(url.hostname)) return null;
    const match = url.pathname.match(/^\/([a-zA-Z0-9_]{1,15})\/status\/(\d{10,25})\/?$/);
    if (!match || ['i', 'intent', 'home', 'search'].includes(match[1].toLowerCase())) return null;
    const [, handle, id] = match;
    return { id, handle, sourceUrl: `https://x.com/${handle}/status/${id}` };
  } catch { return null; }
}
