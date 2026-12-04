import { env } from "cloudflare:workers";
import { browserPrayerIdentity } from "@/lib/prayer-visitor.mjs";
import { verifiedForecasts } from "@/lib/verified-reset-forecasts";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
const limit = 10;
const requestIdPattern = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;

function forecastKey(value: unknown) {
  return typeof value === "string" && verifiedForecasts.has(value) ? `forecast-applause:v1:${value}` : null;
}

async function respond(request: Request, key: string, requestId?: string) {
  try {
    const db = env.DB;
    const visitor = await browserPrayerIdentity(request, env.MONITOR_INGEST_TOKEN, "forecast-applause");
    if (!db || !visitor) throw new Error("Applause unavailable");
    // The range includes the legacy single clap and this browser's new per-click rows.
    const upper = `${visitor.hash};`;
    if (requestId) {
      await db.prepare(`INSERT INTO reset_votes (day, ip_hash, choice, updated_at)
        SELECT ?, ?, 1, ?
        WHERE (SELECT COUNT(*) FROM reset_votes WHERE day = ? AND ip_hash >= ? AND ip_hash < ? AND choice = 1) < ?
        ON CONFLICT(day, ip_hash) DO NOTHING`)
        .bind(key, `${visitor.hash}:${requestId}`, new Date().toISOString(), key, visitor.hash, upper, limit).run();
    }
    const result = await db.prepare("SELECT COUNT(*) AS count, COALESCE(SUM(ip_hash >= ? AND ip_hash < ?), 0) AS browser_count FROM reset_votes WHERE day = ? AND choice = 1")
      .bind(visitor.hash, upper, key).first<{ count: number; browser_count: number }>();
    const responseHeaders = new Headers(headers);
    if (visitor.setCookie) responseHeaders.set("Set-Cookie", visitor.setCookie);
    return Response.json({ count: result?.count ?? 0, browserCount: result?.browser_count ?? 0, limit }, { headers: responseHeaders });
  } catch {
    return Response.json({ error: "Applause unavailable" }, { status: 503, headers });
  }
}

export function GET(request: Request) {
  const key = forecastKey(new URL(request.url).searchParams.get("eventId"));
  return key ? respond(request, key) : Response.json({ error: "Forecast unavailable" }, { status: 404, headers });
}

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return Response.json({ error: "Invalid origin" }, { status: 403, headers });
  let input: { eventId?: unknown; requestId?: unknown } | null;
  try {
    const raw = await request.text();
    if (raw.length > 128) throw new Error("Invalid request");
    input = JSON.parse(raw);
  } catch {
    return Response.json({ error: "Invalid request" }, { status: 400, headers });
  }
  const key = forecastKey(input?.eventId);
  if (!key || typeof input?.requestId !== "string" || !requestIdPattern.test(input.requestId)) return Response.json({ error: "Invalid request" }, { status: 400, headers });
  return respond(request, key, input.requestId.toLowerCase());
}
