import {
  normalizeEmail,
  newEmailToken,
  emailTokenHash,
  validEmailToken,
  unsubscribeToken,
  emailContent,
  EMAIL_ORIGIN,
  CONFIRM_TTL,
  RETRY_WINDOW,
} from "./email-alerts";

const json = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: {
      "cache-control": "no-store",
      "x-robots-tag": "noindex",
      "referrer-policy": "no-referrer",
    },
  });
const accepted = () => json({ ok: true });
const ready = (env: Cloudflare.Env) =>
  !!(env.DB && env.MONITOR_INGEST_TOKEN && env.RESEND_API_KEY && env.EMAIL_FROM);
const localeOf = (value: unknown) =>
  typeof value === "string" &&
  ["en", "zh-CN", "zh-TW", "ja", "ko", "es", "ar"].includes(value)
    ? value
    : "en";
const unsubscribeUrl = (id: string, token: string) =>
  `${EMAIL_ORIGIN}/api/email/action?kind=unsubscribe&id=${id}&token=${token}`;
async function send(
  env: Cloudflare.Env,
  to: string,
  content: ReturnType<typeof emailContent>,
  key: string,
  unsubscribe: string,
  from = env.EMAIL_FROM!,
) {
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(10000),
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
        "Idempotency-Key": key,
      },
      body: JSON.stringify({
        from,
        to: [to],
        ...content,
        headers: {
          "List-Unsubscribe": `<${unsubscribe}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
      }),
    });
    // Never log provider bodies: they can contain recipient data.
    return { ok: response.ok, status: response.status };
  } catch {
    return { ok: false, status: 0 };
  }
}
async function rateLimit(
  env: Cloudflare.Env,
  key: string,
  maximum: number,
  duration: number,
) {
  const now = Date.now();
  const row = await env
    .DB!.prepare(
      `INSERT INTO email_rate_limits (key,count,expires_at) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN expires_at<=? THEN 1 ELSE count+1 END, expires_at=CASE WHEN expires_at<=? THEN excluded.expires_at ELSE expires_at END WHERE expires_at<=? OR count<? RETURNING count`,
    )
    .bind(key, now + duration, now, now, now, maximum)
    .first();
  return !!row;
}
export async function subscribeEmail(request: Request, env: Cloudflare.Env) {
  if (!ready(env))
    return json(
      { error: "Email alerts are not available yet. Please try again later." },
      503,
    );
  if (request.headers.get("origin") !== new URL(request.url).origin && request.headers.get("origin") !== EMAIL_ORIGIN) return json({error:"Invalid origin"},403);
  const raw = await request.text();
  if (raw.length > 2048) return json({ error: "Invalid request." }, 400);
  let body: { email?: unknown; locale?: unknown; website?: unknown };
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: "Invalid request." }, 400);
  }
  if (!body || typeof body !== "object")
    return json({ error: "Invalid request." }, 400);
  if (body.website) return accepted();
  const email = normalizeEmail(body.email);
  if (!email) return json({ error: "Enter a valid email address." }, 400);
  const ip = await emailTokenHash(
    `${env.MONITOR_INGEST_TOKEN}:email:${request.headers.get("cf-connecting-ip") ?? "local"}`,
  );
  if (!(await rateLimit(env, `ip:${ip}`, 5, 3600000)))
    return json({ error: "Too many requests. Please try again later." }, 429);
  const addressKey = await emailTokenHash(`${env.MONITOR_INGEST_TOKEN}:${email}`);
  // Same public response for active addresses and rate-limited addresses.
  if (!(await rateLimit(env, `address:${addressKey}`, 3, 86400000)))
    return accepted();
  if (!(await rateLimit(env, "confirmation-budget", 80, 86400000)))
    return json(
      { error: "Email alerts are temporarily busy. Please try again later." },
      503,
    );
  const now = Date.now(),
    id = crypto.randomUUID(),
    token = newEmailToken();
  const unsub = await unsubscribeToken(env.MONITOR_INGEST_TOKEN!, id);
  const updated = await env
    .DB!.prepare(
      `INSERT INTO email_subscriptions (id,email,status,confirm_token_hash,confirm_expires_at,unsubscribe_token_hash,created_at,updated_at,locale) VALUES (?,?,'pending',?,?,?,?,?,?) ON CONFLICT(email) DO UPDATE SET id=excluded.id,status='pending',confirm_token_hash=excluded.confirm_token_hash,confirm_expires_at=excluded.confirm_expires_at,unsubscribe_token_hash=excluded.unsubscribe_token_hash,created_at=excluded.created_at,updated_at=excluded.updated_at,locale=excluded.locale,confirmed_at=NULL WHERE email_subscriptions.status!='active' AND email_subscriptions.updated_at<? RETURNING id`,
    )
    .bind(
      id,
      email,
      await emailTokenHash(token),
      now + CONFIRM_TTL,
      await emailTokenHash(unsub),
      now,
      now,
      localeOf(body.locale),
      now - 60000,
    )
    .first();
  if (!updated) return accepted();
  const cancel = unsubscribeUrl(id, unsub);
  const link = `${EMAIL_ORIGIN}/api/email/action?kind=confirm&id=${id}&token=${token}`;
  const result = await send(
    env,
    email,
    emailContent("confirm", link, cancel),
    `confirm/${id}`,
    cancel,
  );
  if (!result.ok)
    return json(
      { error: "We could not send the email. Please try again later." },
      503,
    );
  return accepted();
}

function actionPage(kind: string, id: string, token: string, message?: string) {
  const confirm = kind === "confirm";
  const title =
    message ??
    (confirm ? "Confirm reset alerts" : "Unsubscribe from reset alerts?");
  const intro = message
    ? ""
    : confirm
      ? "Get a short email when we verify a new Antigravity reset."
      : "You will stop receiving reset alerts. You can subscribe again anytime.";
  const action = `${EMAIL_ORIGIN}/api/email/action`;
  return new Response(
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${title} · Antigravity Reset</title><body style="margin:0;background:#ffffff;color:#151716;font-family:Arial,sans-serif"><main style="max-width:460px;margin:12vh auto;padding:32px"><p>Antigravity Reset</p><h1>${title}</h1><p style="line-height:1.6">${intro}</p>${message ? "" : `<form method="post" action="${action}"><input type="hidden" name="kind" value="${kind}"><input type="hidden" name="id" value="${id}"><input type="hidden" name="token" value="${token}"><button style="border:0;border-radius:30px;background:#191919;color:#ffffff;padding:16px 24px;font-size:16px;cursor:pointer">${confirm ? "Confirm subscription" : "Unsubscribe"}</button></form>`}<p style="margin-top:32px"><a style="color:#191919" href="${EMAIL_ORIGIN}">Back to Antigravity Reset →</a></p></main></body></html>`,
    {
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
        "referrer-policy": "no-referrer",
        "x-robots-tag": "noindex, nofollow",
        "content-security-policy":
          "default-src 'none'; style-src 'unsafe-inline'; form-action https://reset.example; frame-ancestors 'none'; base-uri 'none'",
      },
    },
  );
}
export async function emailAction(request: Request, env: Cloudflare.Env) {
  if (!env.DB) return json({ error: "Unavailable" }, 503);
  if (!["GET", "POST"].includes(request.method))
    return json({ error: "Method not allowed" }, 405);
  const url = new URL(request.url);
  let params = url.searchParams;
  if (request.method === "POST") {
    const raw = await request.text();
    if (raw.length > 2048) return json({ error: "Invalid request" }, 400);
    const form = new URLSearchParams(raw);
    // RFC 8058 requests carry the token in the URL and this exact body parameter.
    if (!(
      form.get("List-Unsubscribe") === "One-Click" &&
      params.get("kind") === "unsubscribe"
    )) {
      const origin = request.headers.get("origin");
      // Email webviews and no-referrer form submissions may omit Origin or
      // serialize it as "null". These actions authenticate with the scoped,
      // unguessable token below, never with cookies or browser identity.
      // Accept the public origin even when hosting rewrites the request URL.
      if (
        origin &&
        origin !== "null" &&
        origin !== url.origin &&
        origin !== EMAIL_ORIGIN
      )
        return json({ error: "Invalid origin" }, 403);
      params = form;
    }
  }
  const kind = params.get("kind") ?? "",
    id = params.get("id") ?? "",
    token = params.get("token") ?? "";
  if (
    !["confirm", "unsubscribe"].includes(kind) ||
    !/^[a-f0-9-]{36}$/.test(id) ||
    !validEmailToken(token)
  )
    return actionPage("", "", "", "This link is invalid or expired.");
  const sub = await env.DB.prepare(
    "SELECT status,confirm_token_hash,confirm_expires_at,unsubscribe_token_hash FROM email_subscriptions WHERE id=?",
  )
    .bind(id)
    .first<{
      status: string;
      confirm_token_hash: string | null;
      confirm_expires_at: number | null;
      unsubscribe_token_hash: string | null;
    }>();
  const hash = await emailTokenHash(token);
  const valid =
    sub &&
    (kind === "confirm"
      ? sub.confirm_token_hash === hash &&
        (sub.confirm_expires_at ?? 0) > Date.now() &&
        sub.status !== "unsubscribed"
      : sub.unsubscribe_token_hash === hash);
  if (!valid) return actionPage("", "", "", "This link is invalid or expired.");
  if (request.method === "GET") return actionPage(kind, id, token);
  if (kind === "confirm") {
    await env.DB.prepare(
      "UPDATE email_subscriptions SET status='active',confirmed_at=?,updated_at=? WHERE id=? AND status='pending' AND confirm_expires_at>?",
    )
      .bind(Date.now(), Date.now(), id, Date.now())
      .run();
    return actionPage(
      "",
      "",
      "",
      "You're subscribed. See you at the next reset!",
    );
  }
  await env.DB.batch([
    env.DB.prepare(
      "UPDATE email_subscriptions SET status='unsubscribed',confirm_token_hash=NULL,confirm_expires_at=NULL,updated_at=? WHERE id=?",
    ).bind(Date.now(), id),
    env.DB.prepare(
      "UPDATE email_deliveries SET status='cancelled' WHERE subscriber_id=? AND status='pending'",
    ).bind(id),
  ]);
  return actionPage("", "", "", "You're unsubscribed.");
}

export const ENQUEUE_EMAILS_SQL = `INSERT OR IGNORE INTO email_deliveries (id,subscriber_id,reset_id,occurred_at,from_address,next_attempt_at,created_at) SELECT r.id||':'||s.id,s.id,r.id,CAST(strftime('%s',r.announced_at) AS INTEGER)*1000,?,?,? FROM reset_events r CROSS JOIN email_subscriptions s WHERE s.status='active' AND s.confirmed_at IS NOT NULL AND s.confirmed_at<=CAST(strftime('%s',r.announced_at) AS INTEGER)*1000 AND CAST(strftime('%s',r.recorded_at) AS INTEGER)*1000>=? AND CAST(strftime('%s',r.announced_at) AS INTEGER)*1000>=?`;
export async function drainEmails(env: Cloudflare.Env) {
  if (!ready(env)) return;
  const now = Date.now(),
    lease = crypto.randomUUID();
  // One bounded drain at a time; a stalled worker releases automatically.
  const lock = await env
    .DB!.prepare(
      `INSERT INTO email_settings(key,value) VALUES ('email_delivery_lock',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value WHERE CAST(substr(email_settings.value,1,13) AS INTEGER)<? RETURNING value`,
    )
    .bind(`${now + 60000}:${lease}`, now)
    .first();
  if (!lock) return;
  try {
    await env
      .DB!.prepare(ENQUEUE_EMAILS_SQL)
      .bind(env.EMAIL_FROM!, now, now, now - 7 * 86400000, now - 7 * 86400000)
      .run();
    await env
      .DB!.prepare("DELETE FROM email_rate_limits WHERE expires_at<?")
      .bind(now)
      .run();
    // Pending, unverified addresses expire without becoming subscribers.
    await env
      .DB!.prepare(
        "DELETE FROM email_subscriptions WHERE status='pending' AND confirm_expires_at<?",
      )
      .bind(now - 7 * 86400000)
      .run();
    const rows = await env
      .DB!.prepare(
        `SELECT d.*,s.email,s.status AS subscription_status FROM email_deliveries d LEFT JOIN email_subscriptions s ON d.subscriber_id=s.id WHERE d.status='pending' AND d.next_attempt_at<=? ORDER BY d.created_at LIMIT 10`,
      )
      .bind(now)
      .all<{
        id: string;
        subscriber_id: string;
        reset_id: string;
        occurred_at: number;
        from_address: string;
        attempts: number;
        first_attempt_at: number | null;
        email: string;
        subscription_status: string;
      }>();
    const started = Date.now();
    for (const row of rows.results) {
      if (Date.now() - started > 18000) break;
      const active = await env
        .DB!.prepare(
          "SELECT id FROM email_subscriptions WHERE id=? AND status='active'",
        )
        .bind(row.subscriber_id)
        .first();
      if (!active) {
        await env
          .DB!.prepare(
            "UPDATE email_deliveries SET status='cancelled' WHERE id=?",
          )
          .bind(row.id)
          .run();
        continue;
      }
      if (
        row.attempts >= 8 ||
        (row.first_attempt_at && now - row.first_attempt_at >= RETRY_WINDOW)
      ) {
        await env
          .DB!.prepare(
            "UPDATE email_deliveries SET status='needs_review',last_error='retry_window_exhausted' WHERE id=?",
          )
          .bind(row.id)
          .run();
        continue;
      }
      await env
        .DB!.prepare(
          "UPDATE email_deliveries SET attempts=attempts+1,first_attempt_at=COALESCE(first_attempt_at,?) WHERE id=?",
        )
        .bind(now, row.id)
        .run();
      const unsub = unsubscribeUrl(
        row.subscriber_id,
        await unsubscribeToken(env.MONITOR_INGEST_TOKEN!, row.subscriber_id),
      );
      const result = await send(
        env,
        row.email,
        emailContent("reset", EMAIL_ORIGIN, unsub, row.occurred_at),
        `reset/${row.id}`,
        unsub,
        row.from_address,
      );
      const retryable =
        result.status === 0 ||
        result.status === 429 ||
        result.status >= 500 ||
        result.status === 409;
      await env
        .DB!.prepare(
          "UPDATE email_deliveries SET status=?,next_attempt_at=?,last_error=? WHERE id=?",
        )
        .bind(
          result.ok ? "sent" : retryable ? "pending" : "needs_review",
          Date.now() + Math.min(3600000, 60000 * 2 ** row.attempts),
          result.ok ? null : `provider_${result.status}`,
          row.id,
        )
        .run();
      if (!result.ok) break;
      await new Promise((resolve) => setTimeout(resolve, 650));
    }
  } finally {
    await env
      .DB!.prepare(
        "DELETE FROM email_settings WHERE key='email_delivery_lock' AND value=?",
      )
      .bind(`${now + 60000}:${lease}`)
      .run();
  }
}
