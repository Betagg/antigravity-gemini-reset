import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { classifyPost, validatePost } from "../lib/classify.mjs";
import { manualImportPayload } from "../lib/ingest.mjs";

// One manually verified public announcement. No browser session or secret
// passes through command arguments, browser code or diagnostic output.
const root = fileURLToPath(new URL("../", import.meta.url));
const file = process.argv[2];
if (!file) throw new Error("Pass a verified public reset JSON file.");
const post = JSON.parse(readFileSync(resolve(file), "utf8"));
const classification = classifyPost(post);
if (!validatePost(post) || classification.decision !== "confirmed") throw new Error("Announcement must have a verified source and explicit global-reset wording.");
const base = process.argv.includes("--preview") ? "https://reset.example" : "https://reset.example";
const localTelegram = process.argv.includes("--local-telegram");
if (localTelegram && process.argv.includes("--preview")) throw Error("Local Telegram delivery is for production only.");
const beforeResponse = await fetch(`${base}/api/state`, { redirect: "error", signal: AbortSignal.timeout(30000) });
if (!beforeResponse.ok) throw new Error(`State read failed (${beforeResponse.status}).`);
const before = await beforeResponse.json();
if (before.events?.some(event => event.id === post.id)) {
  console.log(JSON.stringify({ base, alreadyPresent: true, id: post.id }));
  process.exit(0);
}
const settings = readFileSync(resolve(root, "collector/.env"), "utf8");
let token = settings.match(/^MONITOR_TOKEN=(.+)$/m)?.[1]?.trim();
if (token && /^(["']).*\1$/.test(token)) token = token.slice(1, -1);
if (!token) throw new Error("Local collector credential is missing.");
const response = await fetch(`${base}/api/monitor`, {
  method: "POST", redirect: "error", signal: AbortSignal.timeout(30000),
  headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
  body: JSON.stringify({ ...manualImportPayload(post), ...(localTelegram ? { telegramDelivery: "local" } : {}) }),
});
if (!response.ok) throw new Error(`Reset import failed (${response.status}); no credential details logged.`);
const result = await response.json();
if (!result.accepted || result.confirmed !== 1) throw new Error("Announcement was not confirmed by the deployed validator.");
const afterResponse = await fetch(`${base}/api/state`, { redirect: "error", signal: AbortSignal.timeout(30000) });
if (!afterResponse.ok) throw new Error(`Post-import state read failed (${afterResponse.status}).`);
const after = await afterResponse.json();
const saved = after.events?.find(event => event.id === post.id);
if (!saved || saved.announcedAt !== new Date(post.announcedAt).toISOString() || saved.sourceUrl !== post.sourceUrl || JSON.stringify(saved.models) !== JSON.stringify(classification.models)) throw new Error("Post-import verification failed.");
console.log(JSON.stringify({ base, imported: true, event: saved, previousEventsPreserved: before.events.every(event => after.events.some(next => next.id === event.id)) }));
