export function telegramGroupUrl(settings) {
  try {
    const url = new URL(settings.TELEGRAM_GROUP_URL);
    return url.protocol === "https:" && url.hostname === "t.me" && !url.username && !url.password && url.pathname.length > 1 ? url.href : null;
  } catch { return null; }
}

export function telegramConfig(settings) {
  const token = settings.TELEGRAM_BOT_TOKEN;
  const chatId = settings.TELEGRAM_CHAT_ID;
  const enabledAt = Date.parse(settings.TELEGRAM_ENABLED_AT);
  if (typeof token !== "string" || !/^\d{5,}:[\w-]{20,}$/.test(token) || typeof chatId !== "string" || !/^-\d+$/.test(chatId) || !Number.isFinite(enabledAt)) return null;
  return { token, chatId, enabledAt };
}

export function telegramResetMessage(event) {
  return [
    "🔔 Antigravity quota reset / 额度重置",
    event.models.length ? `Models / 模型: ${event.models.join(" + ")}` : "Antigravity · All users / 所有用户",
    `Announced / 公告时间: ${new Date(event.announcedAt).toISOString().replace("T", " ").replace(".000Z", " UTC")}`,
    "Announcement only. Check your account. / 实际到账以账户为准。",
    "", `Source / 来源: ${event.sourceUrl}`, "https://reset.example/",
  ].join("\n");
}

export async function sendTelegramMessage(config, text, fetcher = fetch) {
  try {
    const response = await fetcher(`https://api.telegram.org/bot${config.token}/sendMessage`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: config.chatId, text, link_preview_options: { is_disabled: true } }),
      signal: AbortSignal.timeout(5000), redirect: "error",
    });
    const result = await response.json();
    if (response.ok && result.ok && Number.isSafeInteger(result.result?.message_id)) return { ok: true, messageId: String(result.result.message_id), retryAfter: 0 };
    return { ok: false, messageId: null, retryAfter: Math.min(86400, Math.max(60, Number(result.parameters?.retry_after) || 60)) };
  } catch {
    // Request errors can contain the token-bearing URL. Never store or return them.
    return { ok: false, messageId: null, retryAfter: 60 };
  }
}
