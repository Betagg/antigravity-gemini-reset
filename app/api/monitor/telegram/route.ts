import { env } from "cloudflare:workers";
import { and, eq, isNull, lte, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { telegramDeliveries as deliveries } from "@/db/schema";
import { getTelegramConfig, LOCAL_TELEGRAM_QUEUE } from "@/lib/telegram";
import { readLimitedBody } from "@/lib/sponsor-core.mjs";

export async function POST(request: Request) {
  const token = env.MONITOR_INGEST_TOKEN;
  if (!token || request.headers.get("Authorization") !== `Bearer ${token}`) {
    return Response.json({ status: "unauthorized" }, { status: 401 });
  }
  const config = getTelegramConfig();
  if (!config) return Response.json({ status: "unconfigured" }, { status: 503 });

  let body;
  try { body = JSON.parse(await readLimitedBody(request, 2048)); }
  catch { return Response.json({ status: "invalid_request" }, { status: 400 }); }
  if (!body || typeof body.eventId !== "string" || !/^\d{10,19}$/.test(body.eventId)) {
    return Response.json({ status: "invalid_event" }, { status: 400 });
  }

  const db = getDb();
  const delivery = eq(deliveries.id, `${config.chatId}:${body.eventId}`);
  const local = and(delivery, eq(deliveries.nextAttemptAt, LOCAL_TELEGRAM_QUEUE), isNull(deliveries.sentAt));
  if (body.action === "claim") {
    // Do not automatically release a claim after ambiguous Bot API results.
    const [claimed] = await db.update(deliveries)
      .set({ leaseUntil: LOCAL_TELEGRAM_QUEUE, attempts: sql`${deliveries.attempts} + 1` })
      .where(and(local, lte(deliveries.leaseUntil, Date.now())))
      .returning({ attempt: deliveries.attempts, message: deliveries.message });
    if (claimed) return Response.json({ status: "claimed", ...claimed });
  } else if (body.action === "delivered" || body.action === "rejected") {
    if (!Number.isSafeInteger(body.attempt) || body.attempt < 1 ||
      (body.action === "delivered" && (typeof body.messageId !== "string" || !/^\d{1,18}$/.test(body.messageId)))) {
      return Response.json({ status: "invalid_receipt" }, { status: 400 });
    }
    const delay = Number.isSafeInteger(body.retryAfter) ? Math.max(60, Math.min(86400, body.retryAfter)) : 600;
    const result = body.action === "delivered"
      ? { sentAt: new Date().toISOString(), messageId: body.messageId, leaseUntil: 0 }
      : { leaseUntil: Date.now() + delay * 1000 };
    const [updated] = await db.update(deliveries).set(result)
      .where(and(local, eq(deliveries.attempts, body.attempt), eq(deliveries.leaseUntil, LOCAL_TELEGRAM_QUEUE)))
      .returning({ messageId: deliveries.messageId });
    if (updated) return Response.json({ status: body.action, ...updated });
  } else if (body.action !== "status") {
    return Response.json({ status: "invalid_action" }, { status: 400 });
  }
  const row = await db.query.telegramDeliveries.findFirst({ where: delivery });
  if (row?.sentAt) return Response.json({ status: "delivered", messageId: row.messageId, sentAt: row.sentAt });
  if (row?.nextAttemptAt === LOCAL_TELEGRAM_QUEUE && row.leaseUntil === LOCAL_TELEGRAM_QUEUE) {
    return Response.json({ status: "needs_readback", attempt: row.attempts });
  }
  return Response.json({ status: !row ? "not_found" : row.nextAttemptAt !== LOCAL_TELEGRAM_QUEUE
    ? "website_queue" : "pending" });
}
