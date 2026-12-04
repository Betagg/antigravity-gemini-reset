import { env } from 'cloudflare:workers';
import { plans, reserveSlotSql, sessionHash, SPONSOR_SLOTS, paidSession, activeSponsorsSql } from './sponsor-core.mjs';
import { stripeRequest, stripeLiveMode, type StripeSession } from './sponsor-payment';
import { sponsorshipPaused } from './sponsor-availability';

export type SponsorAd = { id: string; name: string; description: string; url: string; logo: string; slot: number; endsAt: string };
export type SponsorOrder = { id: string; name: string; description: string; destination_url: string; logo: string;
  email: string; plan: 'weekly' | 'monthly'; language: string; status: string; created_at: string;
  starts_at: string | null; ends_at: string | null; review_note: string; live_mode: number; slot: number | null; payment_status: string };
export type Payment = { id: string; plan: 'weekly' | 'monthly'; email: string; live_mode: number; status: string; slot: number | null };
const db = () => { if (!env.DB) throw Error('Database unavailable'); return env.DB; };

export async function reserveCheckout(plan: 'weekly' | 'monthly', language: string) {
  const now = new Date().toISOString();
  const expires = new Date(Date.now() + 35 * 60_000).toISOString();
  const id = crypto.randomUUID();
  const live = stripeLiveMode() ? 1 : 0;
  for (let slot = 1; slot <= SPONSOR_SLOTS; slot++) {
    const result = await db().prepare(reserveSlotSql).bind(id, plan, language, live, slot, expires, now, live, slot, now, now).run();
    if (result.meta.changes) return { id, expires };
  }
  return null;
}

export async function releaseCheckout(id: string) {
  await db().prepare("UPDATE sponsor_checkouts SET status='canceled' WHERE id=? AND status='pending'").bind(id).run();
}

export async function cancelCheckout(id: string) {
  if (!/^[a-f0-9-]{36}$/.test(id)) return;
  const row = await db().prepare("SELECT session_id FROM sponsor_checkouts WHERE id=? AND status='pending'").bind(id).first<{session_id: string}>();
  if (!row?.session_id) return;
  // Expire at Stripe before releasing the local seat, so an old tab cannot pay for it.
  const session = await stripeRequest('/' + encodeURIComponent(row.session_id) + '/expire', new URLSearchParams());
  if (session?.status === 'expired') await releaseCheckout(id);
}

export async function recordPayment(session: StripeSession) {
  const paid = paidSession(session);
  if (!paid) return null;
  const id = await sessionHash(session.id);
  const existing = await db().prepare('SELECT status FROM sponsor_checkouts WHERE session_hash=?').bind(id).first<{ status: string }>();
  if (existing?.status === 'refunded') return null;
  const reservation = session.metadata.reservation;
  if (!reservation) return null;
  if (session.payment_intent && await db().prepare('SELECT payment_intent FROM sponsor_refunds WHERE payment_intent=?').bind(session.payment_intent).first()) return null;
  // All fields come from a verified Stripe session, never from an advertiser POST.
  await db().prepare(`UPDATE sponsor_checkouts SET session_hash=?, session_id=?, email=?, status='paid', paid_at=COALESCE(paid_at,?), payment_intent=?,
    slot=CASE WHEN EXISTS (SELECT 1 FROM sponsor_checkouts other WHERE other.id!=sponsor_checkouts.id AND other.live_mode=sponsor_checkouts.live_mode
      AND other.slot=sponsor_checkouts.slot AND ((other.status='pending' AND other.expires_at>?) OR (other.status='paid' AND (other.ends_at IS NULL OR other.ends_at>?)))) THEN NULL ELSE slot END
    WHERE id=? AND plan=? AND live_mode=? AND status IN ('pending','paid') AND (session_hash IS NULL OR session_hash=?)
    AND NOT EXISTS (SELECT 1 FROM sponsor_refunds WHERE payment_intent=?)`).bind(
    id, session.id, paid.email, new Date().toISOString(), session.payment_intent ?? null,
    new Date().toISOString(), new Date().toISOString(),
    reservation, paid.plan, paid.live ? 1 : 0, id, session.payment_intent ?? null,
  ).run();
  return db().prepare("SELECT session_hash AS id, plan, email, live_mode, status, slot FROM sponsor_checkouts WHERE session_hash=? AND status='paid'").bind(id).first<Payment>();
}

export async function confirmedPayment(sessionId: string) {
  if (!/^cs_(test|live)_[a-zA-Z0-9]{12,160}$/.test(sessionId)) return null;
  const id = await sessionHash(sessionId);
  const saved = await db().prepare('SELECT session_hash AS id, plan, email, live_mode, status, slot FROM sponsor_checkouts WHERE session_hash=?').bind(id).first<Payment>();
  if (saved?.status === 'paid') return saved;
  if (saved?.status === 'refunded') return null;
  const session = await stripeRequest('/' + encodeURIComponent(sessionId));
  return session?.id === sessionId ? recordPayment(session) : null;
}

export async function getSponsorOrder(id: string) {
  return db().prepare(`SELECT o.*, c.live_mode, c.slot, c.status AS payment_status FROM sponsor_orders o
    LEFT JOIN sponsor_checkouts c ON c.session_hash=o.id WHERE o.id=?`).bind(id).first<SponsorOrder>();
}

export async function getSponsorInventory() {
  if (sponsorshipPaused) return { available: 0, total: SPONSOR_SLOTS };
  try {
    const now = new Date().toISOString();
    const result = await db().prepare(`SELECT COUNT(*) AS occupied FROM sponsor_checkouts WHERE live_mode=? AND slot IN (1,2) AND
      ((status='pending' AND expires_at>?) OR (status='paid' AND (ends_at IS NULL OR ends_at>?)))`).bind(stripeLiveMode() ? 1 : 0, now, now).first<{ occupied: number }>();
    return { available: Math.max(0, SPONSOR_SLOTS - (result?.occupied ?? 0)), total: SPONSOR_SLOTS };
  } catch { return null; }
}

export async function getActiveSponsors(): Promise<SponsorAd[]> {
  try {
    const now = new Date().toISOString();
    // Test payments never appear on the public site. The local preview opts in explicitly.
    const mode = env.AGY_SPONSOR_PREVIEW_TEST_ADS === 'true' && !stripeLiveMode() ? 0 : 1;
    const result = await db().prepare(activeSponsorsSql).bind(mode, now, now).all<SponsorAd>();
    return result.results;
  } catch { return []; }
}

export { plans };
