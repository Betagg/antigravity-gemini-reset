export const plans = { weekly: { days: 7, amount: 13900 }, monthly: { days: 30, amount: 29900 } };
export const SPONSOR_SLOTS = 2;

export async function sessionHash(value) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), v => v.toString(16).padStart(2, '0')).join('');
}

export function paidSession(session) {
  const plan = session?.metadata?.plan;
  if (!session || !Object.hasOwn(plans, plan) || !/^cs_(test|live)_[a-zA-Z0-9]{12,160}$/.test(session.id) ||
      session.metadata.product !== 'agy-sidebar' || session.status !== 'complete' ||
      session.payment_status !== 'paid' || session.mode !== 'payment' || session.currency !== 'usd' ||
      session.amount_total !== plans[plan].amount || typeof session.livemode !== 'boolean' ||
      session.livemode !== session.id.startsWith('cs_live_') || !session.customer_details?.email) return null;
  return { plan, email: session.customer_details.email, live: session.livemode };
}

export async function verifyStripeSignature(body, header, secret, now = Date.now()) {
  if (!header || !secret) return false;
  const parts = header.split(',').map(part => part.trim().split('='));
  const timestamp = parts.find(([key]) => key === 't')?.[1];
  if (!/^\d+$/.test(timestamp ?? '') || Math.abs(now / 1000 - Number(timestamp)) > 300) return false;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  for (const [name, value] of parts) {
    if (name !== 'v1' || !/^[a-f0-9]{64}$/.test(value ?? '')) continue;
    const signature = Uint8Array.from(value.match(/../g), hex => parseInt(hex, 16));
    if (await crypto.subtle.verify('HMAC', key, signature, encoder.encode(`${timestamp}.${body}`))) return true;
  }
  return false;
}

export async function readLimitedBody(request, maxBytes) {
  if (Number(request.headers.get('content-length')) > maxBytes) throw Error('Body too large');
  const reader = request.body?.getReader();
  if (!reader) throw Error('Missing body');
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) { await reader.cancel(); throw Error('Body too large'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return new TextDecoder().decode(bytes);
}

export function orderStatus(order, now = Date.now()) {
  if (order.payment_status === 'refunded') return 'refunded';
  if (order.status !== 'approved') return order.status;
  if (!order.starts_at || !order.ends_at) return 'paid_materials_received';
  if (Date.parse(order.ends_at) <= now) return 'expired';
  return Date.parse(order.starts_at) > now ? 'scheduled' : 'live';
}

// A single SQLite statement claims a seat; simultaneous requests cannot both win it.
export const reserveSlotSql = `INSERT INTO sponsor_checkouts
  (id, plan, language, live_mode, slot, status, expires_at, created_at)
  SELECT ?, ?, ?, ?, ?, 'pending', ?, ? WHERE NOT EXISTS (
    SELECT 1 FROM sponsor_checkouts WHERE live_mode = ? AND slot = ? AND
      ((status = 'pending' AND expires_at > ?) OR (status = 'paid' AND (ends_at IS NULL OR ends_at > ?)))
  ) ON CONFLICT(id) DO NOTHING`;

export const approveOrderSql = `UPDATE sponsor_orders SET status='approved', starts_at=?, ends_at=?, reviewed_at=?, review_note=''
  WHERE id=? AND status='paid_materials_received' AND EXISTS (
    SELECT 1 FROM sponsor_checkouts WHERE session_hash=sponsor_orders.id AND status='paid' AND slot IN (1,2)
  ) RETURNING id`;

export const activeSponsorsSql = `SELECT o.id, o.name, o.description, o.destination_url AS url, o.logo, c.slot, o.ends_at AS endsAt
  FROM sponsor_orders o JOIN sponsor_checkouts c ON o.id=c.session_hash
  WHERE o.status='approved' AND c.status='paid' AND c.live_mode=? AND o.starts_at<=? AND o.ends_at>?
  ORDER BY c.slot LIMIT 2`;
