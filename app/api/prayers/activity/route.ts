import { env } from "cloudflare:workers";
import { parsePrayerActivityCursor, readPrayerActivity } from "@/lib/prayer-activity.mjs";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const eventId = query.get("eventId");
  const cursor = parsePrayerActivityCursor(query.get("after"));
  if (!eventId || !/^\d{10,25}$/.test(eventId) || cursor === undefined) {
    return Response.json({ error: "Invalid activity request" }, { status: 400, headers });
  }
  try {
    // Only anonymous request IDs and edge-derived country codes leave this route.
    // No visitor identity, personal daily counts, IP information or cookies.
    return Response.json(await readPrayerActivity(env.DB, eventId, cursor), { headers });
  } catch {
    return Response.json({ error: "Prayer activity unavailable" }, { status: 503, headers });
  }
}
