import test from "node:test";
import assert from "node:assert/strict";
import { calendarDays, dayKey, eventIntervals, elapsedParts, resetHistoryRange } from "../lib/time.mjs";
import { heroResetHeadline, isHeroJustReset, RESET_HEADLINE_TIME_ZONE } from "../lib/reset-headline.mjs";
import { resetStatistics } from "../lib/reset-statistics.mjs";
import { classifyPost, validatePost, mergeWithSeed, recentGeminiResets } from "../lib/classify.mjs";
import { telegramConfig, telegramGroupUrl, telegramResetMessage, sendTelegramMessage } from "../lib/telegram-config.mjs";
import { resetPhase, pedalLegPath } from "../lib/mascot.mjs";

const published = "2026-10-16T22:18:52.000Z";
const base = { id: "2111220356178751860", author: "_mohansolo", sourceUrl: "https://x.com/_mohansolo/status/2111220356178751860", announcedAt: published, text: "Lots of excitement for Argon and Gemini this week on Antigravity. Resetting Argon and Gemini model quotas for everyone. Keep building through the weekend!" };

test("Gemini history includes explicit all-model resets and keeps the announced audience", () => {
  const recorded = { ...base, verified: true, product: "Antigravity", models: [] };
  const [allModels] = recentGeminiResets([{
    ...recorded, text: "We're resetting quota for everyone across all models!",
  }], now);
  assert.equal(allModels.allModels, true);
  assert.equal(allModels.audience, "everyone");
  const [paid] = recentGeminiResets([{
    ...recorded, models: ["Gemini"], text: "Resetting Gemini quota for all paid users on Antigravity. Hydrogen is now available to everyone.",
  }], now);
  assert.equal(paid.allModels, false);
  assert.equal(paid.audience, "paid");
});

test("Gemini history excludes other products, unverified sources and out-of-scope models", () => {
  const recorded = { ...base, verified: true, product: "Antigravity", models: [] };
  assert.deepEqual(recentGeminiResets([
    { ...recorded, models: ["Argon"], text: "Resetting Argon quota for everyone. Gemini has new features." },
    { ...recorded, text: "Resetting quota for everyone across all models except Gemini." },
    { ...recorded, models: ["Gemini"], verified: false },
    { ...recorded, models: ["Gemini"], product: "Gemini Apps" },
    { ...recorded, models: ["Gemini"], announcedAt: new Date(now + 60_000).toISOString() },
  ], now), []);
});
const now = Date.parse("2026-10-18T03:00:00Z");
test("last interval uses the two newest verified effective resets, not longest or current wait", () => {
  const event = (id, date, verified = true) => ({ id, announcedAt: date, verified });
  const events = [event("latest", "2026-10-24T00:00:00Z"), event("oldest", "2026-10-01T00:00:00Z"), event("previous", "2026-10-21T00:00:00Z"), event("latest", "2026-10-24T00:00:00Z"), event("unverified", "2026-10-25T00:00:00Z", false), event("future", "2027-01-01T00:00:00Z"), event("invalid", "invalid")];
  const result = resetStatistics(events, Date.parse("2026-12-01T00:00:00Z"));
  assert.deepEqual(result, {
    count: 3, averageDays: 11.5, lastIntervalDays: 3,
    previousResetTime: Date.parse("2026-10-21T00:00:00Z"),
  });
  assert.equal(resetStatistics([], now).lastIntervalDays, null);
  assert.equal(resetStatistics([event("one", published)], now).lastIntervalDays, null);
  assert.equal(resetStatistics([event("one", published)], now).previousResetTime, null);
});
test("mascot switches exactly at 24 and 72 hours without depending on time zone", () => {
  const start = Date.parse(published);
  assert.equal(resetPhase(published, start), "sprint");
  assert.equal(resetPhase(published, start + 86400000 - 1), "sprint");
  assert.equal(resetPhase(published, start + 86400000), "cruise");
  assert.equal(resetPhase(published, start + 172800000), "cruise");
  assert.equal(resetPhase(published, start + 259200000 - 1), "cruise");
  assert.equal(resetPhase(published, start + 259200000), "rest");
  assert.equal(resetPhase(published, start - 1000), "sprint");
  assert.equal(resetPhase("invalid", now), "rest");
});
test("pedaling geometry closes its loop with finite joints in both cycling poses", () => {
  for (const sprint of [false, true]) {
    assert.equal(pedalLegPath(0, sprint), pedalLegPath(2 * Math.PI, sprint));
    for (let i = 0; i < 32; i++) assert(!/NaN|Infinity/.test(pedalLegPath(i * Math.PI / 16, sprint)));
    assert.notEqual(pedalLegPath(0, sprint), pedalLegPath(Math.PI, sprint));
  }
});
test("reset headline switches at exactly one hour and 24 hours in all six languages", () => {
  assert.equal(RESET_HEADLINE_TIME_ZONE, "America/Los_Angeles");
  const announced = "2026-11-26T07:19:24.000Z", start = Date.parse(announced);
  const fresh = { en: "Just reset!", es: "¡Recién reiniciado!", "zh-CN": "刚刚重置！", "zh-TW": "剛剛重置！", ja: "リセット直後！", ko: "방금 초기화!", ar: "أُعيد الضبط للتو!" };
  for (const [language, label] of Object.entries(fresh)) {
    assert.equal(heroResetHeadline(announced, start, language), label);
    assert.equal(heroResetHeadline(announced, start + 3599999, language), label);
    const relative = new Intl.RelativeTimeFormat(language, { numeric: "always" });
    for (const hours of [1, 8, 23]) assert.equal(heroResetHeadline(announced, start + hours * 3600000, language), relative.format(-hours, "hour"));
    assert.equal(heroResetHeadline(announced, start + 86399999, language), relative.format(-23, "hour"));
    assert.equal(heroResetHeadline(announced, start + 86400000, language), relative.format(-1, "day"));
    assert.equal(heroResetHeadline(announced, start + 172799999, language), relative.format(-1, "day"));
    assert.equal(heroResetHeadline(announced, start + 172800000, language), relative.format(-2, "day"));
  }
  assert.equal(isHeroJustReset(announced, start + 3599999), true);
  assert.equal(isHeroJustReset(announced, start + 3600000), false);
});
test("late-night, daytime, DST and year rollover resets use identical elapsed thresholds", () => {
  for (const announced of ["2026-11-26T05:59:59.999Z", "2026-11-26T06:00:00Z", "2026-11-26T20:19:24Z", "2026-03-08T09:30:00Z", "2026-11-01T08:30:00Z", "2026-12-31T23:30:00Z"]) {
    const start = Date.parse(announced);
    for (const [offset, expected] of [[0,"Just reset!"],[3599999,"Just reset!"],[3600000,"1 hour ago"],[8*3600000,"8 hours ago"],[86399999,"23 hours ago"],[86400000,"1 day ago"],[172800000,"2 days ago"]]) {
      assert.equal(heroResetHeadline(announced, start + offset, "en"), expected);
      assert.equal(elapsedParts(announced, start + offset)[0], Math.floor(offset / 86400000));
    }
  }
});
test("the reported one-day-and-four-minute case no longer shows Reset Day", () => {
  const announced = "2026-11-26T07:19:24Z", current = Date.parse("2026-11-27T07:24:11Z");
  assert.equal(heroResetHeadline(announced, current, "en"), "1 day ago");
  assert.deepEqual(elapsedParts(announced, current), [1,0,4,47]);
  assert.equal(isHeroJustReset(announced, current), false);
});
test("invalid and future timestamps never claim a fresh reset", () => {
  for (const [announced, current] of [["invalid",now],[published,NaN],[published,Date.parse(published)-1]]) {
    assert.equal(heroResetHeadline(announced, current, "en"), "—");
    assert.equal(isHeroJustReset(announced, current), false);
  }
});
test("elapsed timer rolls over at day boundaries and catches up after a suspended tab", () => {
  const start = Date.parse(published);
  assert.deepEqual(elapsedParts(published, start + 86399999), [0, 23, 59, 59]);
  assert.deepEqual(elapsedParts(published, start + 86400000), [1, 0, 0, 0]);
  assert.deepEqual(elapsedParts(published, start + (4 * 86400 + 12 * 3600 + 9 * 60 + 8) * 1000), [4, 12, 9, 8]);
  assert.deepEqual(elapsedParts("2026-03-08T09:59:59Z", Date.parse("2026-03-08T10:00:01Z")), [0, 0, 0, 2]);
  assert.deepEqual(elapsedParts(published, start - 1000), [0, 0, 0, 0]);
  assert.deepEqual(elapsedParts("invalid", now), [0, 0, 0, 0]);
});
test("one announcement lands on different calendar days by visitor time zone", () => {
  assert.equal(dayKey(published, "Asia/Shanghai"), "2026-10-17");
  assert.equal(dayKey(published, "America/Los_Angeles"), "2026-10-16");
  assert.equal(dayKey(published, "UTC"), "2026-10-16");
  assert.equal(dayKey(published, "Asia/Tokyo"), "2026-10-17");
});
test("time zone formatting follows daylight saving transitions", () => {
  const format = (v) => new Intl.DateTimeFormat("en-GB", { timeZone: "America/Los_Angeles", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(v));
  assert.equal(format("2026-03-08T09:59:00Z"), "01:59");
  assert.equal(format("2026-03-08T10:00:00Z"), "03:00");
});
test("October 2026 calendar starts Thursday and covers all 31 days", () => {
  const days = calendarDays(2026, 9);
  assert.deepEqual(days.slice(0, 5), [null, null, null, null, 1]);
  assert.equal(days.at(-1), 31);
  assert.equal(days.filter(Boolean).length, 31);
  assert.equal(calendarDays(2028, 1).filter(Boolean).length, 29);
});
test("scrollable history aligns Sundays across years and includes older reset dates", () => {
  const range = resetHistoryRange("2027-01-01", "2026-10-17");
  assert.equal(range.first, Date.UTC(2026, 7, 1));
  assert.equal(range.last, Date.UTC(2027, 0, 31));
  assert.equal(range.weekStart, Date.UTC(2026, 6, 26));
  assert.equal(range.weekStart + range.recentColumn * 604800000, Date.UTC(2026, 10, 1));
  assert.equal(range.weekStart + range.latestColumn * 604800000, Date.UTC(2026, 11, 27));
  assert.equal(range.weekCount, 28);
  assert.equal(resetHistoryRange("2027-01-01", "2026-05-12").first, Date.UTC(2026, 4, 1));
});
test("an incomplete history never invents an interval", () => {
  assert.deepEqual(eventIntervals([{ announcedAt: published }]), { average: null, longest: null });
  assert.deepEqual(eventIntervals([{ announcedAt: published }, { announcedAt: published }]), { average: null, longest: null });
  assert.deepEqual(eventIntervals([{ announcedAt: "2026-10-10T00:00Z" }, { announcedAt: "2026-10-12T00:00Z" }, { announcedAt: "2026-10-16T00:00Z" }]), { average: 3, longest: 4 });
});
test("the verified global announcement is classified for both models", () => {
  const result = classifyPost(base, now);
  assert.equal(result.decision, "confirmed");
  assert.deepEqual(result.models, ["Gemini", "Argon"]);
});
test("Antigravity resets are tracked even without Gemini or Argon mentions", () => {
  const global = classifyPost({ ...base, text: "We have reset Antigravity usage limits for everyone." }, now);
  assert.equal(global.decision, "confirmed");
  assert.deepEqual(global.models, []);
  const claude = classifyPost({ ...base, text: "We have reset Claude quotas for all users on Antigravity." }, now);
  assert.equal(claude.decision, "confirmed");
  assert.deepEqual(claude.models, ["Claude"]);
  assert.notEqual(classifyPost({ ...base, text: "We have reset Claude quotas for all users." }, now).decision, "confirmed");
});
test("personal replies, plans, questions, and negative statements do not become global resets", () => {
  for (const text of ["You've been reset", "Can we reset Gemini limits for everyone on Antigravity?", "We will reset Gemini quotas for everyone in Antigravity tomorrow.", "We have not reset Gemini quotas for everyone in Antigravity.", "If we reset Gemini quotas for everyone in Antigravity, could it help?", "Last week we reset Gemini quotas for everyone in Antigravity.", "We have reset Gemini web app quotas for everyone.", "All propagated.", "We aren't resetting Antigravity quotas for everyone.", "Resetting Gemini quotas for everyone on Antigravity. We will reset again next week."]) {
    assert.notEqual(classifyPost({ ...base, text }, now).decision, "confirmed", text);
  }
});
test("the two verified announcements confirm from the reset sentence", () => {
  const october = classifyPost({ ...base, text: "Lots of excitement for Argon and Gemini this week on Antigravity. \n\nResetting Argon and Gemini model quotas for everyone. Keep building through the weekend!" }, now);
  assert.equal(october.decision, "confirmed");
  assert.deepEqual(october.models, ["Gemini", "Argon"]);
  const november = classifyPost({ ...base, id: "2118855362518675720", sourceUrl: "https://x.com/_mohansolo/status/2118855362518675720", announcedAt: "2026-11-06T23:57:39.000Z", text: "Resetting everyone’s Gemini and Argon quota on Antigravity.\n\nLots of updates this week so want to make sure everyone can build for the weekend. Lots more to come next week!" }, Date.parse("2026-11-08T00:00:00Z"));
  assert.equal(november.decision, "confirmed");
  assert.equal(november.reason, "explicit-global-reset");
  assert.deepEqual(november.models, ["Gemini", "Argon"]);
});
test("a later plan does not hide a completed reset, and an excluded model stays off the label", () => {
  const plannedLater = classifyPost({ ...base, text: "Resetting Gemini and Argon quotas for everyone on Antigravity. We will share product updates next week." }, now);
  assert.equal(plannedLater.decision, "confirmed");
  assert.deepEqual(plannedLater.models, ["Gemini", "Argon"]);
  const unrelatedNegation = classifyPost({ ...base, text: "We are not waiting. Resetting Antigravity quotas for everyone." }, now);
  assert.equal(unrelatedNegation.decision, "confirmed");
  assert.deepEqual(unrelatedNegation.models, []);
  const excluded = classifyPost({ ...base, text: "We have reset Gemini quotas for everyone on Antigravity, not Claude." }, now);
  assert.equal(excluded.decision, "confirmed");
  assert.deepEqual(excluded.models, ["Gemini"]);
  const modelSentence = classifyPost({ ...base, text: "Claude is not reset. Resetting Gemini and Argon quotas for everyone on Antigravity." }, now);
  assert.equal(modelSentence.decision, "confirmed");
  assert.deepEqual(modelSentence.models, ["Gemini", "Argon"]);
});
test("an AGY reset only labels models named in the reset announcement", () => {
  const result = classifyPost({
    ...base,
    text: "Resetting Gemini quota on AGY for all users 🚀\n\nSome of the models like Gemini 3.8 Flash and Argon are leaving AGY.",
  }, now);
  assert.equal(result.decision, "confirmed");
  assert.deepEqual(result.models, ["Gemini"]);
  const unrelated = classifyPost({ ...base, text: "Resetting Gemini web app quota for all users. Some models are leaving AGY." }, now);
  assert.notEqual(unrelated.decision, "confirmed");
});
test("sources cannot spoof a handle, host, status ID or future publication", () => {
  for (const override of [{ author: "other" }, { sourceUrl: "https://x.com/other/status/2111220356178751860" }, { sourceUrl: "https://x.com.evil.example/_mohansolo/status/2111220356178751860" }, { id: "2111220356178751861" }, { announcedAt: "2099-10-17T00:00Z" }]) assert.equal(validatePost({ ...base, ...override }, now), false);
});
test("repeat collection and fallback seed produce a single record", () => {
  const seed = { ...base, models: ["Gemini", "Argon"] };
  assert.equal(mergeWithSeed([seed, seed], seed).length, 1);
});

const botSettings = { TELEGRAM_BOT_TOKEN: "123456:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA", TELEGRAM_CHAT_ID: "-1001234567890", TELEGRAM_ENABLED_AT: "2026-10-27T00:00:00Z" };
test("Telegram stays disabled until bot, group and activation time are all valid", () => {
  assert.equal(telegramConfig({}), null);
  for (const key of Object.keys(botSettings)) assert.equal(telegramConfig({ ...botSettings, [key]: "" }), null);
  assert.equal(telegramConfig({ ...botSettings, TELEGRAM_CHAT_ID: "123456" }), null);
  assert.equal(telegramConfig(botSettings).enabledAt, Date.parse(botSettings.TELEGRAM_ENABLED_AT));
  assert.equal(telegramGroupUrl({ TELEGRAM_GROUP_URL: "https://t.me/+example" }), "https://t.me/+example");
  for (const url of ["javascript:alert(1)", "https://t.me.evil.example/test", "https://user@t.me/test", "http://t.me/test"]) assert.equal(telegramGroupUrl({ TELEGRAM_GROUP_URL: url }), null);
});
test("Telegram reset message identifies the verified event without claiming personal quota availability", () => {
  const message = telegramResetMessage({ ...base, models: ["Gemini", "Argon"] });
  assert.match(message, /Gemini \+ Argon/);
  assert.match(message, /2026-10-16 22:18:52 UTC/);
  assert(message.includes(base.sourceUrl));
  assert.match(message, /Check your account/);
  assert(!message.includes(botSettings.TELEGRAM_BOT_TOKEN));
});
test("Telegram transport confirms delivery and honors rate limits without exposing token errors", async () => {
  const config = telegramConfig(botSettings);
  let payload;
  const success = await sendTelegramMessage(config, "Verified reset", async (_url, options) => {
    payload = JSON.parse(options.body);
    return Response.json({ ok: true, result: { message_id: 42 } });
  });
  assert.deepEqual(success, { ok: true, messageId: "42", retryAfter: 0 });
  assert.equal(payload.chat_id, botSettings.TELEGRAM_CHAT_ID);
  assert.equal(payload.text, "Verified reset");
  assert.equal(payload.parse_mode, undefined);
  const limited = await sendTelegramMessage(config, "Verified reset", async () => Response.json({ ok: false, parameters: { retry_after: 120 } }, { status: 429 }));
  assert.equal(limited.ok, false);
  assert.equal(limited.retryAfter, 120);
  const error = await sendTelegramMessage(config, "Verified reset", async () => { throw Error(botSettings.TELEGRAM_BOT_TOKEN); });
  assert.equal(error.ok, false);
  assert(!JSON.stringify(error).includes(botSettings.TELEGRAM_BOT_TOKEN));
});
