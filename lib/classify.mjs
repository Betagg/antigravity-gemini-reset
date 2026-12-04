export const TARGET_AUTHOR = "_mohansolo";
const RESET_WORD = /\breset(?:s|ting)?\b/;
const ALL_USERS = /\b(?:everyone|everybody|all (?:of )?(?:our |the )?users|all accounts|all paid|for all)\b/;
const MODELS = [["gemini", "Gemini"], ["argon", "Argon"], ["claude", "Claude"]];

export function validatePost(post, now = Date.now()) {
  if (!post || typeof post !== "object" || typeof post.text !== "string" || post.text.length < 3 || post.text.length > 30000) return false;
  if (post.author !== TARGET_AUTHOR || !/^\d{10,24}$/.test(post.id)) return false;
  try {
    const url = new URL(post.sourceUrl);
    if (url.protocol !== "https:" || url.hostname !== "x.com" || url.pathname !== `/${TARGET_AUTHOR}/status/${post.id}`) return false;
  } catch { return false; }
  const date = Date.parse(post.announcedAt);
  return Number.isFinite(date) && date > Date.UTC(2020, 0, 1) && date <= now + 300000;
}

function normalize(text) {
  return text.toLowerCase().replace(/[’‘]/g, "'");
}

function sentences(text) {
  return text.split(/\n+|(?<=[.!?])\s+/).map((part) => part.trim()).filter(Boolean);
}

function mentionIsNegated(text, index, word) {
  const before = text.slice(Math.max(0, index - 24), index);
  if (/\b(?:not|no|without|except|excluding|isn't|aren't|wasn't|never)\b(?:\s+(?:the|a|for))?\s*$/.test(before)) return true;
  const after = text.slice(index, index + word.length + 24);
  return new RegExp(`^${word}\\b(?:\\s+\\w+){0,2}\\s+(?:is|are|was|were)\\s+not\\b`).test(after);
}

function mentionedModels(text) {
  return MODELS.filter(([word]) => {
    const expression = new RegExp(`\\b${word}\\b`, "g");
    let included = false;
    for (const match of text.matchAll(expression)) if (!mentionIsNegated(text, match.index, word)) included = true;
    return included;
  }).map(([, label]) => label);
}

// Questions, negation, future timing, and history apply only to a sentence that
// actually talks about a reset. A later "next week" update must not hide one.
function blockingReason(sentence) {
  if (/\?|\b(?:should we|can we|could we|would we|what if|maybe|wish|hope to|hypothetical)\b/.test(sentence)) return "question-or-hypothetical";
  if (/\b(?:can|could|would) you\b|\bplease\b|\bi wish\b|\bif we\b/.test(sentence)) return "negation-request-or-conditional";
  const deniesReset = /\b(?:haven't|hasn't|not|never|isn't|aren't|wasn't|without|no|didn't)\b(?:\s+\w+){0,4}\s+reset(?:s|ting)?\b/.test(sentence)
    || /\breset(?:s|ting)?\b[^.!?\n]{0,40}\bnot\b(?!\s+(?:gemini|argon|claude)\b)/.test(sentence);
  if (deniesReset) {
    const excludesOnlyModel = /\b(?:gemini|argon|claude)\b[^.!?\n]{0,40}\bnot\b[^.!?\n]{0,20}\breset(?:s|ting)?\b/.test(sentence) && !ALL_USERS.test(sentence);
    if (!excludesOnlyModel) return "negation-request-or-conditional";
  }
  if (/\b(?:will|plan(?:ning)? to|going to|tomorrow|next week|soon)\b/.test(sentence)) return "future-or-planned";
  if (/\b(?:yesterday|last week|last month|previous(?:ly)?|earlier this week|last reset|after (?:the |that )?reset)\b/.test(sentence)) return "historical-or-follow-up";
  return null;
}

export function classifyPost(post, now = Date.now()) {
  if (!validatePost(post, now)) return { decision: "reject", reason: "invalid-source", models: [] };
  const text = normalize(post.text);
  if (!RESET_WORD.test(text)) return { decision: "reject", reason: "not-a-reset", models: mentionedModels(text) };
  const resetSentences = sentences(text).filter((sentence) => RESET_WORD.test(sentence));
  const focus = resetSentences.join(" ");
  const models = mentionedModels(focus);
  if (/\b(?:you(?:'ve| have)?|your|my|mine)\b/.test(focus) && !ALL_USERS.test(focus)) return { decision: "reject", reason: "individual-account", models };
  for (const sentence of resetSentences) {
    const reason = blockingReason(sentence);
    if (reason) return { decision: "review", reason, models };
  }
  const allUsers = ALL_USERS.test(text);
  const relevant = /\bantigravity\b/.test(text) || /\bagy\b/.test(focus);
  const quota = /\b(?:quotas?|limits?|allowance|usage)\b/.test(text);
  const action = /\bresetting\b|\b(?:have|has|we've|i've|just|already|fully|been|now|are|is)\b.{0,40}\breset\b|\breset\b.{0,60}\b(?:quotas?|limits?)\b/.test(text);
  return relevant && quota && allUsers && action ? { decision: "confirmed", reason: "explicit-global-reset", models } : { decision: "review", reason: "scope-or-context-unclear", models };
}

export function mergeWithSeed(events, seed) {
  const merged = new Map([[seed.id, seed]]);
  for (const event of events) merged.set(event.id, event);
  return [...merged.values()].sort((a, b) => Date.parse(b.announcedAt) - Date.parse(a.announcedAt));
}

// Use the recorded model labels for named models. Older verified announcements
// that explicitly cover every model can have an empty model list.
/** @param {import("./events").ResetEvent[]} events */
export function recentGeminiResets(events, now = Date.now()) {
  return events.flatMap(event => {
    if (!event.verified || event.product !== "Antigravity" || !validatePost(event, now) || Date.parse(event.announcedAt) > now) return [];
    const resetText = sentences(normalize(event.text))
      .filter(sentence => RESET_WORD.test(sentence) && !blockingReason(sentence))
      .join(" ");
    const hasExclusions = /\b(?:except|excluding|other than|apart from|not including|without|not gemini)\b/.test(resetText);
    const allModels = !hasExclusions && /\b(?:(?:across|for|on)\s+(?:all (?:the )?models|every model)|all model quotas?)\b/.test(resetText);
    if (!allModels && !event.models.includes("Gemini")) return [];
    const paid = /\b(?:all|only|for)\s+(?:the\s+)?paid\s+(?:users|plans|accounts|subscribers)\b/.test(resetText);
    const everyone = /\b(?:everyone|everybody|all (?:of )?(?:our |the )?(?:(?:antigravity|agy) )?(?:users|accounts))\b/.test(resetText);
    /** @type {"paid" | "everyone" | "unspecified"} */
    const audience = paid ? "paid" : everyone ? "everyone" : "unspecified";
    return [{ event, allModels, audience }];
  }).sort((a, b) => Date.parse(b.event.announcedAt) - Date.parse(a.event.announcedAt)).slice(0, 3);
}
