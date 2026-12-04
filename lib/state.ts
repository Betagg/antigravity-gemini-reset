import { env } from "cloudflare:workers";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { resetEvents, monitor } from "@/db/schema";
import { initialMonitor, seedEvent, type ResetEvent, type MonitorState } from "@/lib/events";
import { mergeWithSeed } from "@/lib/classify.mjs";

export async function getState(): Promise<{ events: ResetEvent[]; monitor: MonitorState }> {
  if (!(env as { DB?: unknown }).DB) return { events: [seedEvent], monitor: initialMonitor };
  const db = getDb();
  const [rows, statuses] = await Promise.all([
    db.select().from(resetEvents).orderBy(desc(resetEvents.announcedAt)),
    db.select().from(monitor).where(eq(monitor.id, 1)),
  ]);
  const events = rows.map((row) => ({
    id: row.id, announcedAt: row.announcedAt, sourceUrl: row.sourceUrl, text: row.text,
    product: row.product, author: row.author, models: JSON.parse(row.modelsJson) as string[], verified: true,
  }));
  const status = statuses[0];
  let state: MonitorState["state"] = status?.state === "healthy" ? "healthy" : status ? "error" : "offline";
  if (state === "healthy" && status.lastSuccessAt && Date.now() - Date.parse(status.lastSuccessAt) > status.intervalSeconds * 3000) state = "stale";
  return { events: mergeWithSeed(events, seedEvent), monitor: status ? { state, lastCheckAt: status.lastCheckAt, lastSuccessAt: status.lastSuccessAt, intervalSeconds: status.intervalSeconds } : initialMonitor };
}
