import { env } from "cloudflare:workers";
import { and, asc, eq, inArray, isNull, lte, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { telegramDeliveries } from "@/db/schema";
import { telegramConfig, telegramGroupUrl, sendTelegramMessage } from "@/lib/telegram-config.mjs";

export function getTelegramConfig() { return telegramConfig(env); }
export const LOCAL_TELEGRAM_QUEUE = Number.MAX_SAFE_INTEGER;
export function getTelegramGroupUrl() {
  return telegramGroupUrl(env);
}

export async function deliverTelegramAlerts(eventIds: string[]) {
  const config = getTelegramConfig();
  if (!config || !eventIds.length) return { enabled: !!config, sent: 0, failed: 0 };
  const db = getDb();
  const now = Date.now();
  const available = and(eq(telegramDeliveries.chatId, config.chatId), inArray(telegramDeliveries.eventId, eventIds),
    isNull(telegramDeliveries.sentAt), lte(telegramDeliveries.leaseUntil, now), lte(telegramDeliveries.nextAttemptAt, now));
  const rows = await db.select().from(telegramDeliveries).where(available).orderBy(asc(telegramDeliveries.eventId)).limit(2);
  let sent = 0, failed = 0;
  for (const row of rows) {
    const lease = now + 60000;
    const claimed = await db.update(telegramDeliveries).set({ leaseUntil: lease, attempts: sql`${telegramDeliveries.attempts} + 1` }).where(and(eq(telegramDeliveries.id, row.id), available)).returning({ id: telegramDeliveries.id });
    if (!claimed.length) continue;
    const result = await sendTelegramMessage(config, row.message);
    if (result.ok) {
      await db.update(telegramDeliveries).set({ sentAt: new Date().toISOString(), messageId: result.messageId, leaseUntil: 0 }).where(eq(telegramDeliveries.id, row.id));
      sent++;
    } else {
      const backoff = Math.min(3600, 60 * 2 ** Math.min(row.attempts, 6));
      await db.update(telegramDeliveries).set({ leaseUntil: 0, nextAttemptAt: Date.now() + Math.max(backoff, result.retryAfter) * 1000 }).where(eq(telegramDeliveries.id, row.id));
      failed++;
    }
  }
  return { enabled: true, sent, failed };
}
