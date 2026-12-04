import { env } from 'cloudflare:workers';
import { z } from 'zod';
import { approveOrderSql, orderStatus, plans, readLimitedBody } from '@/lib/sponsor-core.mjs';
import { getSponsorOrder, type SponsorOrder } from '@/lib/sponsor-store';

const headers = { 'Cache-Control': 'private, no-store' };
function authorized(request: Request) {
  const secret = env.AGY_SPONSOR_ADMIN_TOKEN ?? env.MONITOR_INGEST_TOKEN;
  return !!secret && request.headers.get('Authorization') === `Bearer ${secret}`;
}

export async function GET(request: Request) {
  if (!authorized(request)) return Response.json({ error: 'Unauthorized' }, { status: 401, headers });
  try {
    if (!env.DB) throw Error();
    const result = await env.DB.prepare(`SELECT o.*, c.live_mode, c.slot, c.status AS payment_status
      FROM sponsor_orders o JOIN sponsor_checkouts c ON c.session_hash=o.id ORDER BY o.created_at DESC LIMIT 100`).all<SponsorOrder>();
    const payments = await env.DB.prepare(`SELECT session_hash AS id, session_id, email, plan, language, live_mode, slot, paid_at
      FROM sponsor_checkouts WHERE status='paid' AND session_hash NOT IN (SELECT id FROM sponsor_orders)
      ORDER BY paid_at DESC LIMIT 100`).all();
    return Response.json({ orders: result.results.map(order => ({ ...order, displayStatus: orderStatus(order) })),
      awaitingArtwork: payments.results.map(({ session_id, ...payment }) => ({ ...payment, resumeUrl: '/advertise?session_id=' + encodeURIComponent(String(session_id)) })) }, { headers });
  } catch { return Response.json({ error: 'Queue unavailable' }, { status: 503, headers }); }
}

const schema = z.object({ id: z.string().regex(/^[a-f0-9]{64}$/),
  action: z.enum(['approve', 'request-changes', 'pause', 'resume', 'close']),
  startsAt: z.string().datetime().optional(), note: z.string().trim().max(500).optional() });

export async function PATCH(request: Request) {
  if (!authorized(request)) return Response.json({ error: 'Unauthorized' }, { status: 401, headers });
  if (request.headers.get('origin') !== new URL(request.url).origin) return Response.json({ error: 'Invalid origin' }, { status: 403, headers });
  let input;
  try { input = schema.parse(JSON.parse(await readLimitedBody(request, 4096))); }
  catch { return Response.json({ error: 'Invalid request' }, { status: 400, headers }); }
  try {
    if (!env.DB) throw Error();
    const order = await getSponsorOrder(input.id);
    if (!order) return Response.json({ error: 'Order not found' }, { status: 404, headers });
    if (order.payment_status !== 'paid') return Response.json({ error: 'Payment not confirmed' }, { status: 409, headers });
    const now = new Date().toISOString();
    if (input.action === 'approve') {
      if (order.slot === null) await env.DB.prepare(`UPDATE sponsor_checkouts SET slot=(SELECT seat FROM (SELECT 1 AS seat UNION ALL SELECT 2) WHERE NOT EXISTS (
        SELECT 1 FROM sponsor_checkouts other WHERE other.live_mode=sponsor_checkouts.live_mode AND other.slot=seat AND other.id!=sponsor_checkouts.id AND
        ((other.status='pending' AND other.expires_at>?) OR (other.status='paid' AND (other.ends_at IS NULL OR other.ends_at>?)))) LIMIT 1)
        WHERE session_hash=? AND status='paid' AND slot IS NULL`).bind(now, now, input.id).run();
      const start = input.startsAt ? Date.parse(input.startsAt) : Date.now();
      if (start < Date.now() - 60_000 || start > Date.now() + 90 * 86400_000) return Response.json({ error: 'Choose a start within the next 90 days' }, { status: 400, headers });
      const starts = new Date(start).toISOString(), ends = new Date(start + plans[order.plan].days * 86400_000).toISOString();
      const results = await env.DB.batch([
        env.DB.prepare(approveOrderSql).bind(starts, ends, now, input.id),
        env.DB.prepare(`UPDATE sponsor_checkouts SET ends_at=? WHERE session_hash=? AND EXISTS
          (SELECT 1 FROM sponsor_orders WHERE id=? AND status='approved' AND ends_at=?)`).bind(ends, input.id, input.id, ends),
      ]);
      if (!results[0].results.length) return Response.json({ error: 'Order is not awaiting review or has no reserved seat' }, { status: 409, headers });
    } else if (input.action === 'request-changes') {
      if (!input.note) return Response.json({ error: 'A review note is required' }, { status: 400, headers });
      const result = await env.DB.prepare("UPDATE sponsor_orders SET status='changes_requested', review_note=?, reviewed_at=? WHERE id=? AND status IN ('paid_materials_received','changes_requested')").bind(input.note, now, input.id).run();
      if (!result.meta.changes) return Response.json({ error: 'Order is not awaiting review' }, { status: 409, headers });
    } else if (input.action === 'pause' || input.action === 'resume') {
      const result = await env.DB.prepare('UPDATE sponsor_orders SET status=?, reviewed_at=? WHERE id=? AND status=? AND ends_at>?').bind(
        input.action === 'pause' ? 'paused' : 'approved', now, input.id, input.action === 'pause' ? 'approved' : 'paused', now,
      ).run();
      if (!result.meta.changes) return Response.json({ error: 'Invalid transition' }, { status: 409, headers });
    } else {
      // This stops delivery and releases the seat; financial refunds stay in Stripe.
      await env.DB.batch([
        env.DB.prepare("UPDATE sponsor_orders SET status='closed', reviewed_at=? WHERE id=?").bind(now, input.id),
        env.DB.prepare('UPDATE sponsor_checkouts SET ends_at=? WHERE session_hash=?').bind(now, input.id),
      ]);
    }
    return Response.json({ saved: true }, { headers });
  } catch { return Response.json({ error: 'Could not update order' }, { status: 503, headers }); }
}
