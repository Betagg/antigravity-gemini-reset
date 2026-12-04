/** Utilities shared by the email subscription and delivery routes. */
export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const address = value.trim().toLowerCase();
  if (address.length > 254 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(address))
    return null;
  const [local, domain] = address.split("@");
  if (
    local.length > 64 ||
    domain.length > 253 ||
    local.startsWith(".") ||
    local.endsWith(".") ||
    address.includes("..")
  )
    return null;
  return address;
}

export function newEmailToken(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export async function emailTokenHash(token: string): Promise<string> {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(token),
  );
  return Array.from(new Uint8Array(bytes), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export function validEmailToken(token: string): boolean {
  return /^[a-f0-9]{64}$/.test(token);
}

export const EMAIL_ORIGIN = "https://reset.example";
const RESET_EMAIL_LOGO = `${EMAIL_ORIGIN}/images/email-logo-varun-smile-v1.png`;
export const CONFIRM_TTL = 24 * 60 * 60 * 1000;
export const RETRY_WINDOW = 23 * 60 * 60 * 1000;
export async function unsubscribeToken(
  secret: string,
  id: string,
): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const bytes = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`antigravity-email-unsubscribe:${id}`),
  );
  return Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
export function emailContent(
  kind: "confirm" | "reset",
  link: string,
  unsubscribe: string,
  at?: number,
) {
  const title =
    kind === "confirm"
      ? "Confirm your Antigravity reset alerts"
      : "Antigravity reset confirmed";
  const description =
    kind === "confirm"
      ? "Confirm your email to receive a short alert when we verify a new Antigravity reset."
      : `A new Antigravity reset was confirmed. Check the tracker for details.\nReported reset: ${new Date(at!).toISOString().replace("T", " ").replace(".000Z", " UTC")}.`;
  const button =
    kind === "confirm" ? "Confirm reset alerts" : "View reset tracker";
  const note =
    kind === "confirm"
      ? "This link expires in 24 hours. If you did not request this, ignore this email or cancel below."
      : "An independent community tracker. Account limits may vary.";
  const reset = kind === "reset";
  const brand = reset
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px"><tr><td style="vertical-align:middle"><img src="${RESET_EMAIL_LOGO}" alt="" width="56" height="56" style="display:block;border:0;border-radius:14px"></td><td style="vertical-align:middle;padding-left:12px;color:#151716;font-size:15px;font-weight:bold">Antigravity Reset</td></tr></table>`
    : `<p style="color:#777571;font-size:14px">Antigravity Reset</p>`;
  const background = reset ? "background:#f4f2ed;padding:30px 18px" : "background:#ffffff;padding:32px 20px";
  const card = reset
    ? "box-sizing:border-box;max-width:566px;margin:auto;background:#fff;border:1px solid #e1ded5;border-radius:17px;box-shadow:0 5px 18px #2a211312;padding:33px 24px 32px;padding-inline:min(6%,36px)"
    : "max-width:520px;margin:auto";
  const heading = reset ? "font-size:26px;margin:0 0 17px;letter-spacing:-.45px" : "font-size:26px";
  const footer = reset ? ' style="font-size:13px;color:#50504b"' : "";
  // All interpolated URLs are built from a fixed origin and hex tokens by the server.
  return {
    subject: title,
    text: `${title}\n\n${description}\n\n${button}: ${link}\n\n${note}\n\nUnsubscribe: ${unsubscribe}`,
    html: `<div style="${background};font-family:Arial,sans-serif;color:#151716"><div style="${card}">${brand}<h1 style="${heading}">${title}</h1><p style="line-height:1.6">${description.replace("\n", "<br>")}</p><p style="margin:28px 0"><a href="${link}" style="display:inline-block;padding:14px 22px;background:#191919;border-radius:28px;color:#ffffff;text-decoration:none;font-weight:bold">${button}</a></p><p style="font-size:12px;color:#777571;line-height:1.6">${note}</p><a href="${unsubscribe}" style="font-size:12px;color:#777571">Unsubscribe</a> · <a href="${EMAIL_ORIGIN}" style="font-size:12px;color:#777571">reset.example</a></div></div>`,
  };
}
