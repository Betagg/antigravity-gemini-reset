import { chromium } from "playwright";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { mkdir } from "node:fs/promises";
import { createInterface } from "node:readline/promises";
import { extractVisiblePosts } from "./extract.mjs";
import { classifyPost } from "../lib/classify.mjs";

const root = dirname(fileURLToPath(import.meta.url));
const profile = resolve(root, process.env.PROFILE_DIR || ".profile");
const login = process.argv.includes("--login");
const once = process.argv.includes("--once");
const intervalSeconds = Math.min(3600, Math.max(180, Number(process.env.POLL_SECONDS) || 240));
const origin = process.env.MONITOR_URL;
const token = process.env.MONITOR_TOKEN;
if (!login && (!origin || !token)) throw new Error("Set MONITOR_URL and MONITOR_TOKEN in collector/.env before starting.");
if (origin) {
  const u = new URL(origin);
  if (u.protocol !== "https:" && !["127.0.0.1", "localhost"].includes(u.hostname)) throw new Error("The collector endpoint must use HTTPS.");
}
await mkdir(profile, { recursive: true, mode: 0o700 });
let context;
let stopped = false;
let wake;
let timer;
const log = (message) => console.log(`${new Date().toISOString()} ${message}`);
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => { stopped = true; clearTimeout(timer); wake?.(); });

async function report(state, posts = [], errorCode = undefined) {
  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };
  if (process.env.SITES_SERVICE_TOKEN) headers["OAI-Sites-Authorization"] = `Bearer ${process.env.SITES_SERVICE_TOKEN}`;
  const response = await fetch(new URL("/api/monitor", origin), { method: "POST", headers, body: JSON.stringify({ state, posts, errorCode, intervalSeconds }), redirect: "error", signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error(`Ingest failed (${response.status}). Check endpoint access and collector credentials.`);
  const data = await response.json();
  if (!data.accepted) throw new Error("Ingest endpoint did not accept the check.");
  log(`Reported ${posts.length} posts; confirmed ${data.confirmed}, review ${data.review}.`);
}

async function scan() {
  const found = new Map();
  for (const path of ["/_mohansolo", "/_mohansolo/with_replies"]) {
    const page = await context.newPage();
    try {
      await page.goto(`https://x.com${path}`, { waitUntil: "domcontentloaded", timeout: 45000 });
      if (/\/i\/flow\/login|\/login/.test(page.url())) throw new Error("LOGIN_REQUIRED");
      try { await page.waitForSelector("article[data-testid='tweet'] time", { timeout: 20000 }); }
      catch {
        const loginWall = await page.locator("input[autocomplete='username'], input[name='password']").count();
        throw new Error(loginWall ? "LOGIN_REQUIRED" : "EMPTY_TIMELINE");
      }
      let count = 0;
      for (let i = 0; i < 4; i++) {
        // An account can auto-translate posts independently of browser locale.
        for (const label of ["Show original", "显示原文", "顯示原文", "原文を表示", "원문 보기"]) {
          const originals = page.getByRole("button", { name: label, exact: true });
          for (let remaining = Math.min(await originals.count(), 30); remaining > 0; remaining--) {
            try { await originals.first().click({ timeout: 3000 }); } catch { break; }
          }
        }
        const posts = await page.evaluate(extractVisiblePosts);
        count += posts.length;
        for (const post of posts) found.set(post.id, post);
        await page.evaluate(() => window.scrollBy(0, Math.max(800, window.innerHeight * 1.5)));
        await page.waitForTimeout(1200);
      }
      if (!count) throw new Error("EMPTY_TIMELINE");
    } finally { await page.close(); }
  }
  return [...found.values()].filter((post) => classifyPost(post).reason !== "invalid-source").slice(0,100);
}

try {
  context = await chromium.launchPersistentContext(profile, { headless: !login, locale: "en-US", timezoneId: "UTC", viewport: { width: 1360, height: 1000 }, ...(process.env.CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.CHROMIUM_EXECUTABLE_PATH } : {}) });
  if (login) {
    const page = context.pages()[0] || await context.newPage();
    await page.goto("https://x.com/_mohansolo", { waitUntil: "domcontentloaded" });
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    await rl.question("If X asks you to sign in, do so in this dedicated browser. Once posts are visible, press Enter here. ");
    rl.close();
    const posts = await page.evaluate(extractVisiblePosts);
    if (!posts.length) throw new Error("No readable posts found. Login is not verified; run npm run login again.");
    log("Dedicated collector browser is ready. Session stays in the ignored local profile directory.");
  } else {
    let failures = 0;
    do {
      try { const posts = await scan(); await report("healthy", posts); failures = 0; }
      catch (error) {
        failures++;
        const safeCodes = ["LOGIN_REQUIRED", "EMPTY_TIMELINE", "PAGE_UNAVAILABLE"];
        const code = safeCodes.includes(error.message) ? error.message : "SCRAPE_ERROR";
        log(`Check failed: ${code}. No successful check will be recorded.`);
        try { await report("error", [], code); } catch { log("Could not report failure to the site. The site will mark prior checks stale."); }
        if (once) process.exitCode = 1;
      }
      if (once || stopped) break;
      const delay = Math.min(3600, intervalSeconds * 2 ** Math.min(failures, 3)) * 1000 + Math.floor(Math.random() * 15000);
      await new Promise((resolveWait) => { wake = resolveWait; timer = setTimeout(resolveWait, delay); });
    } while (!stopped);
  }
} finally { await context?.close(); }
