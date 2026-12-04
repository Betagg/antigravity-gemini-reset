import messages from "../content/reset-history-messages.json" with { type: "json" };
import announcements from "../content/reset-announcement-translations.json" with { type: "json" };

const dayMs = 86400000;
const normalize = value => String(value ?? "").replace(/\\[nr]/g, " ").replace(/\s+/g, " ").trim();

export function historyDayMessage(key, today, language) {
  const copy = messages[language] ?? messages.en;
  const phase = key < today ? "past" : key === today ? "today" : "future";
  const pool = phase === "future" ? copy.futureJokes : copy.jokes;
  const day = Math.floor(Date.parse(`${key}T00:00:00Z`) / dayMs);
  const index = Number.isFinite(day) ? ((day % pool.length) + pool.length) % pool.length : 0;
  return copy[phase] + pool[index];
}

export function localizedResetAnnouncement(event, language) {
  const original = normalize(event.text);
  if (language === "en" || !messages[language]) return { kind: "original", text: original, label: "" };
  const copy = messages[language];
  const saved = announcements[event.id];
  if (saved && normalize(saved.source) === original && saved.translations[language]) {
    return { kind: "translation", text: normalize(saved.translations[language]), label: copy.translation };
  }
  // New or edited announcements use an explicitly labelled summary until their
  // full translations are available; never reuse a translation of different text.
  const models = Array.isArray(event.models) ? event.models.filter(model => typeof model === "string" && model.trim()).join(", ") : "";
  return {
    kind: "summary",
    text: models ? copy.modelFallback.replace("{models}", models) : copy.fallback,
    label: copy.summary,
  };
}
