import { env } from 'cloudflare:workers';
import { readLimitedBody, verifyStripeSignature } from '@/lib/sponsor-core.mjs';
import { recordPayment } from '@/lib/sponsor-store';
import type { StripeSession } from '@/lib/sponsor-payment';

export async function POST(request: Request) {
  if (!env.AGY_STRIPE_WEBHOOK_SECRET || !env.DB) return new Response('Webhook unavailable', { status: 503 });
  let raw;
  try { raw = await readLimitedBody(request, 128_000); } catch { return new Response('Invalid event', { status: 400 }); }
  if (!await verifyStripeSignature(raw, request.headers.get('stripe-signature'), env.AGY_STRIPE_WEBHOOK_SECRET))
    return new Response('Invalid signature', { status: 400 });
  try {
    const event = JSON.parse(raw) as { type: string; data: { object: StripeSession & { amount_refunded?: number } } };
    const session = event.data.object;
    if (['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(event.type)) {
      if (session.metadata?.product === 'agy-sidebar') await recordPayment(session);
    } else if (event.type === 'checkout.session.expired' && session.metadata?.reservation) {
      await env.DB.prepare("UPDATE sponsor_checkouts SET status='canceled' WHERE id=? AND status='pending'").bind(session.metadata.reservation).run();
    } else if (event.type === 'charge.refunded' && session.payment_intent && (session.amount_refunded ?? 0) > 0) {
      await env.DB.batch([
        env.DB.prepare('INSERT OR IGNORE INTO sponsor_refunds(payment_intent,created_at) VALUES (?,?)').bind(session.payment_intent, new Date().toISOString()),
        env.DB.prepare("UPDATE sponsor_checkouts SET status='refunded' WHERE payment_intent=?").bind(session.payment_intent),
      ]);
    }
    return Response.json({ received: true });
  } catch { return new Response('Retry event', { status: 503 }); }
}
