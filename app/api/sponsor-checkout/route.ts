import { plans, stripeRequest } from "@/lib/sponsor-payment";
import { languages } from "@/lib/i18n";
import { env } from 'cloudflare:workers';
import { reserveCheckout, releaseCheckout } from '@/lib/sponsor-store';
import { sessionHash, readLimitedBody } from '@/lib/sponsor-core.mjs';
import { sponsorshipPaused } from '@/lib/sponsor-availability';

export async function POST(request: Request) {
  const { origin, hostname } = new URL(request.url);
  if (request.headers.get("origin") !== origin || !["127.0.0.1", "localhost", "reset.example", "www.reset.example"].includes(hostname))
    return new Response("Invalid origin", { status: 403 });
  let data;
  try { data = new URLSearchParams(await readLimitedBody(request, 2048)); }
  catch { return new Response('Invalid request', { status: 400 }); }
  const plan = data.get("plan");
  const language = String(data.get("language"));
  if (!Object.hasOwn(languages, language)) return new Response("Invalid plan", { status: 400 });
  const back = origin + (language === "en" ? "" : "/" + language) + "/advertise";
  if (sponsorshipPaused) return Response.redirect(back, 303);
  if (plan !== "monthly" && plan !== "weekly") return new Response("Invalid plan", { status: 400 });
  let reservation: Awaited<ReturnType<typeof reserveCheckout>> = null;
  let created = false;
  try {
    reservation = await reserveCheckout(plan, language);
    if (!reservation) return Response.redirect(back + '?checkout=sold-out', 303);
    const { days, amount } = plans[plan];
    const body = new URLSearchParams({
    mode: "payment", "payment_method_types[0]": "card", "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "usd",
    "line_items[0][price_data][unit_amount]": String(amount),
    "line_items[0][price_data][product_data][name]": "AGY Sponsor · " + days + " days",
    "line_items[0][price_data][product_data][description]": "One sidebar placement. Submit your logo, product name, description and link after payment.",
    "metadata[product]": "agy-sidebar", "metadata[plan]": plan, 'metadata[language]': language,
    'metadata[reservation]': reservation.id,
    expires_at: String(Math.floor(Date.parse(reservation.expires) / 1000)),
    success_url: back + "?session_id={CHECKOUT_SESSION_ID}", cancel_url: back + '?canceled=' + reservation.id,
  });
    const session = await stripeRequest("", body, reservation.id);
    if (!session?.url || new URL(session.url).origin !== "https://checkout.stripe.com") throw Error();
    created = true;
    await env.DB!.prepare('UPDATE sponsor_checkouts SET session_id=?, session_hash=? WHERE id=?').bind(session.id, await sessionHash(session.id), reservation.id).run();
    return Response.redirect(session.url, 303);
  } catch {
    if (reservation && !created) await releaseCheckout(reservation.id).catch(() => {});
    return Response.redirect(back + '?checkout=unavailable', 303);
  }
}
