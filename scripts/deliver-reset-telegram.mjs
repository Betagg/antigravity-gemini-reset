import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";

const [eventId, flag, attemptArg, messageIdArg] = process.argv.slice(2);
if (!/^\d{10,19}$/.test(eventId ?? "") || ![undefined, "--status", "--ack"].includes(flag)) {
  throw new Error("Pass a verified production reset ID, optionally --status or --ack ATTEMPT MESSAGE_ID.");
}
const readEnv = file => parseEnv(readFileSync(new URL(file, import.meta.url), "utf8"));
const token = readEnv("../collector/.env").MONITOR_TOKEN;
if (!token) throw new Error("Monitor credential missing.");

const request = async (url, body, headers = {}) => {
  try {
    const response = await fetch(url, {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(12000),
      headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body),
    });
    return { http: response.status, result: await response.json() };
  } catch {
    // The request URL may contain a credential.
    return { http: 0, result: null };
  }
};
const monitor = async (action, fields) => {
  const { http, result } = await request("https://reset.example/api/monitor/telegram",
    { eventId, action, ...fields }, { Authorization: `Bearer ${token}` });
  if (http !== 200) throw new Error(`Delivery record request failed (${http}).`);
  return result;
};

if (flag === "--status") {
  console.log(JSON.stringify(await monitor("status")));
} else if (flag === "--ack") {
  // The caller must first verify the exact event link in the channel.
  console.log(JSON.stringify(await monitor("delivered", { attempt: Number(attemptArg), messageId: messageIdArg })));
} else {
  const config = readEnv("../.env.telegram");
  const botToken = config.TELEGRAM_BOT_TOKEN;
  const chatId = config.TELEGRAM_CHAT_ID;
  if (!/^\d+:[\w-]{20,}$/.test(botToken ?? "") || !/^-\d+$/.test(chatId ?? "")) {
    throw new Error("Telegram bot or channel credential missing.");
  }
  const telegram = (method, body) => request(`https://api.telegram.org/bot${botToken}/${method}`, { chat_id: chatId, ...body });
  const chat = await telegram("getChat");
  if (chat.result?.result?.username?.toLowerCase() !== "antigravityreset") {
    throw new Error("Could not verify the intended Telegram channel.");
  }

  const claim = await monitor("claim");
  if (claim.status !== "claimed") {
    console.log(JSON.stringify(claim));
  } else {
    const { http, result } = await telegram("sendMessage", { text: claim.message, link_preview_options: { is_disabled: true } });
    if (result?.ok === true && Number.isSafeInteger(result.result?.message_id)) {
      const messageId = String(result.result.message_id);
      console.log(JSON.stringify({ eventId, attempt: claim.attempt, messageId, status: "sent" }));
      console.log(JSON.stringify(await monitor("delivered", { attempt: claim.attempt, messageId })));
    } else if (result?.ok === false && http >= 400 && http < 500) {
      console.log(JSON.stringify(await monitor("rejected", {
        attempt: claim.attempt, retryAfter: result.parameters?.retry_after ?? 600,
      })));
    } else {
      console.log(JSON.stringify({ eventId, attempt: claim.attempt, status: "needs_readback" }));
      process.exitCode = 1;
    }
  }
}
