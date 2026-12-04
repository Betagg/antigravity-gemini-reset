import test from "node:test";
import assert from "node:assert/strict";
import messages from "../content/reset-history-messages.json" with { type: "json" };
import announcements from "../content/reset-announcement-translations.json" with { type: "json" };
import { historyDayMessage, localizedResetAnnouncement } from "../lib/reset-history-copy.mjs";

const languages = ["en", "es", "zh-CN", "zh-TW", "ja", "ko", "ar"];
const normalize = value => value.replace(/\\[nr]/g, " ").replace(/\s+/g, " ").trim();

test("every language has ten distinct jokes for empty dates and future dates", () => {
  assert.deepEqual(Object.keys(messages).sort(), [...languages].sort());
  for (const language of languages) {
    for (const pool of [messages[language].jokes, messages[language].futureJokes]) {
      assert.equal(pool.length, 10);
      assert.equal(new Set(pool).size, 10);
      assert(pool.every(line => typeof line === "string" && line.trim()));
    }
  }
});

test("ten consecutive dates vary and stay stable across visits and year boundaries", () => {
  for (const language of languages) {
    for (const today of ["2027-01-15", "2026-12-01"]) {
      const days = Array.from({ length: 10 }, (_, i) => new Date(Date.UTC(2026, 11, 27 + i)).toISOString().slice(0, 10));
      const first = days.map(day => historyDayMessage(day, today, language));
      assert.equal(new Set(first).size, 10);
      assert.deepEqual(days.map(day => historyDayMessage(day, today, language)), first);
    }
  }
});

test("past, today and future retain their own status wording", () => {
  for (const language of languages) {
    assert(historyDayMessage("2026-12-01", "2026-12-02", language).startsWith(messages[language].past));
    assert(historyDayMessage("2026-12-02", "2026-12-02", language).startsWith(messages[language].today));
    const future = historyDayMessage("2026-12-03", "2026-12-02", language);
    assert(future.startsWith(messages[language].future));
    assert(!future.startsWith(messages[language].past));
  }
});

test("all eight current announcements are translated into every supported language", () => {
  assert.equal(Object.keys(announcements).length, 8);
  for (const [id, item] of Object.entries(announcements)) {
    const event = { id, text: item.source, models: [] };
    assert.equal(localizedResetAnnouncement(event, "en").text, normalize(item.source));
    for (const language of languages.filter(language => language !== "en")) {
      const result = localizedResetAnnouncement(event, language);
      assert.equal(result.kind, "translation");
      assert.equal(result.text, normalize(item.translations[language]));
      assert.notEqual(result.text, normalize(item.source));
      assert.equal(result.label, messages[language].translation);
    }
  }
});

test("new or changed source text gets a localized summary instead of an outdated translation", () => {
  for (const id of ["new-announcement", "2121380918355234957"]) {
    const event = { id, text: "A new reset announcement with new details.", models: ["Gemini"] };
    for (const language of languages.filter(language => language !== "en")) {
      const result = localizedResetAnnouncement(event, language);
      assert.equal(result.kind, "summary");
      assert.equal(result.label, messages[language].summary);
      assert(result.text.includes("Gemini"));
      assert(!/Argon|Carbon|Hydrogen|Neon/.test(result.text));
    }
    assert.equal(localizedResetAnnouncement(event, "en").text, event.text);
  }
  const unspecified = localizedResetAnnouncement({ id: "new", text: "Reset announcement", models: [] }, "zh-CN");
  assert.equal(unspecified.text, messages["zh-CN"].fallback);
  assert(!unspecified.text.includes("所有模型"));
});

test("escaped and real line breaks resolve to the same verified translation", () => {
  const id = "2121380918355234957";
  const source = announcements[id].source;
  for (const text of [source.replace(/\\n/g, "\n"), source.replace(/\n/g, "\\n")]) {
    assert.equal(localizedResetAnnouncement({ id, text, models: ["Gemini"] }, "zh-CN").kind, "translation");
  }
});
