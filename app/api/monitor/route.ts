import { drainEmails } from "@/lib/email-service";
import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { candidates, monitor, resetEvents, telegramDeliveries } from "@/db/schema";
import { classifyPost } from "@/lib/classify.mjs";
import { parseIngest } from "@/lib/ingest.mjs";
import { getTelegramConfig, deliverTelegramAlerts, LOCAL_TELEGRAM_QUEUE } from "@/lib/telegram";
import { telegramResetMessage } from "@/lib/telegram-config.mjs";

export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  const token = (env as { MONITOR_INGEST_TOKEN?: string }).MONITOR_INGEST_TOKEN;
  if (!token) return Response.json({ error: "Collector is not configured" }, { status: 503 });
  if (request.headers.get("Authorization") !== `Bearer ${token}`) return Response.json({ error: "Unauthorized" }, { status: 401 });
  if (!request.headers.get("content-type")?.includes("application/json")) return Response.json({ error: "Expected JSON" }, { status: 415 });
  if (Number(request.headers.get("content-length")) > 512000) return Response.json({ error: "Payload too large" }, { status: 413 });
  let body;
  try { const raw = await request.text(); if (raw.length > 512000) return Response.json({ error: "Payload too large" }, { status: 413 }); body = JSON.parse(raw); }
  catch { return Response.json({ error: "Invalid JSON" }, { status: 400 }); }
  const parsed = parseIngest(body);
  if (!parsed) return Response.json({ error: "Invalid collector payload" }, { status: 400 });
  const localTelegram = body.telegramDelivery === "local" && !parsed.recordHealth;
  try {
    const db = getDb();
    const now = new Date().toISOString();
    const telegram = getTelegramConfig();
    const telegramEventIds: string[] = [];
    let confirmed = 0, review = 0;
    // A failed scan cannot publish partial results or mark itself successful.
    if (body.state === "healthy") for (const post of body.posts) {
      const result = classifyPost(post);
      if (result.decision === "reject") continue;
      await db.insert(candidates).values({ id: post.id, sourceUrl: post.sourceUrl, text: post.text, announcedAt: new Date(post.announcedAt).toISOString(), decision: result.decision, reason: result.reason, firstSeenAt: now }).onConflictDoNothing();
      if (result.decision === "review") { review++; continue; }
      const event = { id: post.id, announcedAt: new Date(post.announcedAt).toISOString(), sourceUrl: post.sourceUrl, text: post.text, modelsJson: JSON.stringify(result.models), product: "Antigravity", author: post.author, recordedAt: now };
      const insert = db.insert(resetEvents).values(event).onConflictDoNothing();
      // Activation time prevents old timeline posts from being broadcast when the bot is first enabled.
      if (telegram && Date.parse(event.announcedAt) >= telegram.enabledAt) {
        await db.batch([insert, db.insert(telegramDeliveries).values({
          id: `${telegram.chatId}:${post.id}`, eventId: post.id, chatId: telegram.chatId,
          message: telegramResetMessage({ ...event, models: result.models }),
          nextAttemptAt: localTelegram ? LOCAL_TELEGRAM_QUEUE : 0,
        }).onConflictDoNothing()]);
        if (!localTelegram) telegramEventIds.push(post.id);
      } else await insert;
      confirmed++;
    }
    if (parsed.recordHealth) {
      const previous = await db.select().from(monitor).where(eq(monitor.id, 1));
      const status = { state: body.state, lastCheckAt: now, lastSuccessAt: body.state === "healthy" ? now : previous[0]?.lastSuccessAt || null, intervalSeconds: body.intervalSeconds, errorCode: body.state === "error" ? body.errorCode : null };
      await db.insert(monitor).values({ id: 1, ...status }).onConflictDoUpdate({ target: monitor.id, set: status });
    }
    // An unavailable Telegram endpoint never discards a verified reset or changes collector health.
    let alerts;
    try { alerts = await deliverTelegramAlerts(telegramEventIds); } catch { alerts = { enabled: !!telegram, unavailable: true }; }
    try { await drainEmails(env); } catch { /* Email failures never discard a reset. */ }
    return Response.json({ accepted: true, confirmed, review, alerts });
  } catch { return Response.json({ error: "Storage unavailable" }, { status: 503 }); }
}
