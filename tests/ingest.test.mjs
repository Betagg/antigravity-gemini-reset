import test from "node:test";
import assert from "node:assert/strict";
import { manualImportPayload, parseIngest } from "../lib/ingest.mjs";

const post = { id: "2111220356178751860", author: "_mohansolo", sourceUrl: "https://x.com/_mohansolo/status/2111220356178751860", announcedAt: "2026-10-16T22:18:52.000Z", text: "Resetting Argon and Gemini model quotas for everyone on Antigravity." };

test("collector heartbeats still record health when recordHealth is omitted", () => {
  const healthy = parseIngest({ state: "healthy", posts: [post], intervalSeconds: 240 });
  assert.deepEqual(healthy, { recordHealth: true });
  const failed = parseIngest({ state: "error", posts: [], intervalSeconds: 240, errorCode: "LOGIN_REQUIRED" });
  assert.deepEqual(failed, { recordHealth: true });
  assert.equal(parseIngest({ state: "error", posts: [], intervalSeconds: 240 }), null);
  assert.equal(parseIngest({ state: "healthy", posts: [{ ...post, author: "other" }], intervalSeconds: 240 }), null);
  assert.equal(parseIngest({ state: "healthy", posts: [post], intervalSeconds: 240, recordHealth: "false" }), null);
});

test("manual import stores the announcement without a collector heartbeat", () => {
  const payload = manualImportPayload(post);
  assert.equal(payload.recordHealth, false);
  assert.equal(payload.state, "healthy");
  assert.deepEqual(payload.posts, [post]);
  assert.equal(payload.intervalSeconds, 240);
  assert.deepEqual(parseIngest(payload), { recordHealth: false });
  assert.deepEqual(parseIngest({ ...payload, recordHealth: true }), { recordHealth: true });
});
