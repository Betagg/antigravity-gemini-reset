export function validatePrayerPost(post, now = Date.now()) {
  if (!post || typeof post !== "object") return false;
  const { id, handle, name, avatarUrl, text, postedAt, sourceUrl } = post;
  if (typeof id !== "string" || !/^\d{10,25}$/.test(id) || typeof handle !== "string" || !/^[a-zA-Z0-9_]{1,15}$/.test(handle)) return false;
  if (typeof name !== "string" || !name.trim() || name.length > 100 || typeof text !== "string" || !text.trim() || text.length > 5000) return false;
  if (sourceUrl !== `https://x.com/${handle}/status/${id}` || typeof postedAt !== "string" || !Number.isFinite(Date.parse(postedAt)) || Date.parse(postedAt) > now + 300000) return false;
  try { const avatar = new URL(avatarUrl); if (avatar.protocol !== "https:" || avatar.hostname !== "pbs.twimg.com" || !avatar.pathname.startsWith("/profile_images/") || avatar.username || avatar.password || avatar.port) return false; } catch { return false; }
  return /@_mohansolo\b/i.test(text) && /antigravity|反重力|アンチグラビティ/i.test(text) && /reset|quota|token|重置|重設|额度|配額|リセット|초기화|reinici/i.test(text);
}
