import { isIP } from "node:net";

// Cloudflare supplies this header at the edge. Never accept visitor-provided
// X-Forwarded-For, a body field, or a browser-generated identity as an IP.
export function clientIp(request) {
  const raw = request.headers.get("CF-Connecting-IP")?.trim();
  if (!raw || !isIP(raw)) return null;
  return isIP(raw) === 6 ? new URL(`http://[${raw}]/`).hostname.slice(1, -1) : raw;
}
export async function prayerLikeIdentity(request, secret) {
  const ip = clientIp(request);
  if (!ip || !secret) return null;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const hash = await crypto.subtle.sign("HMAC", key, encoder.encode(`prayer-post-like:v1:${ip}`));
  return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, "0")).join("");
}
