import { validatePost } from "./classify.mjs";

const ALLOWED_ERRORS = new Set(["LOGIN_REQUIRED", "PAGE_UNAVAILABLE", "EMPTY_TIMELINE", "SCRAPE_ERROR", "SESSION_LOST"]);

// Collector heartbeats omit recordHealth and keep updating monitor state.
// Manual announcement import sets recordHealth false so a verified post cannot
// masquerade as a successful collector check.
export function parseIngest(body) {
  if (!body || typeof body !== "object") return null;
  if (!["healthy", "error"].includes(body.state)) return null;
  if (!Array.isArray(body.posts) || body.posts.length > 100 || body.posts.some((post) => !validatePost(post))) return null;
  if (!Number.isInteger(body.intervalSeconds) || body.intervalSeconds < 180 || body.intervalSeconds > 3600) return null;
  if (body.state === "error" && !ALLOWED_ERRORS.has(body.errorCode)) return null;
  if (body.recordHealth !== undefined && typeof body.recordHealth !== "boolean") return null;
  return { recordHealth: body.recordHealth !== false };
}

export function manualImportPayload(post, intervalSeconds = 240) {
  return { state: "healthy", posts: [post], intervalSeconds, recordHealth: false };
}
