import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { paidSession, verifyStripeSignature, readLimitedBody, orderStatus, reserveSlotSql, approveOrderSql, activeSponsorsSql, sessionHash } from '../lib/sponsor-core.mjs';

const valid = { id: 'cs_test_12345678901234567890', metadata: { product: 'agy-sidebar', plan: 'monthly' },
  status: 'complete', payment_status: 'paid', mode: 'payment', livemode: false, currency: 'usd', amount_total: 29900, customer_details: { email: 'test@example.com' } };
test('payment verification rejects unpaid, mispriced, unrelated and mismatched test/live sessions', async () => {
  assert.deepEqual(paidSession(valid), { plan: 'monthly', email: 'test@example.com', live: false });
  assert.deepEqual(paidSession({ ...valid, id: valid.id.replace('cs_test_', 'cs_live_'), livemode: true }), { plan: 'monthly', email: 'test@example.com', live: true });
  assert.deepEqual(paidSession({ ...valid, metadata: { ...valid.metadata, plan: 'weekly' }, amount_total: 13900 }), { plan: 'weekly', email: 'test@example.com', live: false });
  for (const change of [{ status: 'open' }, { payment_status: 'unpaid' }, { amount_total: 13900 }, { currency: 'eur' },
    { metadata: { product: 'another-product', plan: 'monthly' } }, { metadata: { product: 'agy-sidebar', plan: '__proto__' } },
    { customer_details: null }, { livemode: true }, { id: 'not-a-session' }, { mode: 'subscription' }]) assert.equal(paidSession({ ...valid, ...change }), null);
  assert.equal(paidSession(null), null);
  assert.match(await sessionHash(valid.id), /^[a-f0-9]{64}$/);
});

test('webhook signatures authenticate exact bytes, support key rotation, and reject stale/future replay', async () => {
  const body = JSON.stringify({ type: 'checkout.session.completed' }), t = 1796200000, secret = 'whsec_test';
  const sign = value => createHmac('sha256', secret).update(`${t}.${value}`).digest('hex');
  const header = `t=${t}, v1=${'0'.repeat(64)},v1=${sign(body)},unknown=ok`;
  assert.equal(await verifyStripeSignature(body, header, secret, t * 1000), true);
  assert.equal(await verifyStripeSignature(body + ' ', header, secret, t * 1000), false);
  assert.equal(await verifyStripeSignature(body, header, 'another-secret', t * 1000), false);
  for (const offset of [-301, 301]) assert.equal(await verifyStripeSignature(body, header, secret, (t + offset) * 1000), false);
  assert.equal(await verifyStripeSignature(body, null, secret, t * 1000), false);
});

test('streaming payload bounds work without content-length and count UTF-8 bytes', async () => {
  const req = value => new Request('https://example.com', { method: 'POST', body: value });
  assert.equal(await readLimitedBody(req('abc'), 3), 'abc');
  await assert.rejects(() => readLimitedBody(req('中文'), 5));
  await assert.rejects(() => readLimitedBody(req('abcd'), 3));
});

const now = '2026-12-02T12:00:00.000Z', later = '2026-12-03T12:00:00.000Z', past = '2026-12-01T12:00:00.000Z';
function database() {
  const db = new DatabaseSync(':memory:');
  for (const name of ['0012_sponsor_orders.sql', '0013_sponsor_fulfillment.sql']) db.exec(readFileSync(new URL('../drizzle/' + name, import.meta.url), 'utf8'));
  return db;
}
function reserve(db, id, slot, live = 1) { return db.prepare(reserveSlotSql).run(id, 'monthly', 'en', live, slot, later, now, live, slot, now, now).changes; }
function artwork(db, id) { db.prepare(`INSERT INTO sponsor_orders (id,name,description,destination_url,logo,email,plan,language,status,created_at)
  VALUES (?,'Example','Build with AI','https://example.com/?utm_source=agy','data:image/png;base64,test','test@example.com','monthly','en','paid_materials_received',?)`).run(id, now); }
test('seats are claimed atomically, test and live inventories are separate, paid seats stay held until placement ends', () => {
  const db = database();
  try {
    assert.equal(reserve(db, 'one', 1), 1);
    assert.equal(reserve(db, 'duplicate', 1), 0);
    assert.equal(reserve(db, 'two', 2), 1);
    assert.equal(reserve(db, 'three', 2), 0);
    assert.equal(reserve(db, 'test', 1, 0), 1);
    db.prepare("UPDATE sponsor_checkouts SET status='paid',expires_at=? WHERE id='one'").run(past);
    assert.equal(reserve(db, 'still-full', 1), 0);
    db.prepare("UPDATE sponsor_checkouts SET ends_at=? WHERE id='one'").run(past);
    assert.equal(reserve(db, 'new', 1), 1);
    db.prepare("UPDATE sponsor_checkouts SET expires_at=? WHERE id='two'").run(past);
    assert.equal(reserve(db, 'expired-checkout-replaced', 2), 1);
  } finally { db.close(); }
});

test('review is idempotent, requires paid reserved seats, and visibility respects schedule, pause, refund and mode', () => {
  const db = database();
  try {
    reserve(db, 'checkout', 1); artwork(db, 'order');
    db.prepare("UPDATE sponsor_checkouts SET session_hash='order' WHERE id='checkout'").run();
    const approve = () => db.prepare(approveOrderSql).all(past, later, now, 'order');
    assert.equal(approve().length, 0);
    db.prepare("UPDATE sponsor_checkouts SET status='paid' WHERE id='checkout'").run();
    assert.equal(approve().length, 1);
    assert.equal(approve().length, 0);
    const active = (mode = 1, date = now) => db.prepare(activeSponsorsSql).all(mode, date, date);
    assert.equal(active().length, 1);
    assert.equal(active()[0].url, 'https://example.com/?utm_source=agy');
    assert.equal(active(0).length, 0);
    assert.equal(active(1, later).length, 0);
    db.prepare("UPDATE sponsor_orders SET status='paused'").run(); assert.equal(active().length, 0);
    db.prepare("UPDATE sponsor_orders SET status='approved',starts_at=?").run(later); assert.equal(active().length, 0);
    db.prepare('UPDATE sponsor_orders SET starts_at=?').run(past);
    db.prepare("UPDATE sponsor_checkouts SET status='refunded'").run(); assert.equal(active().length, 0);
  } finally { db.close(); }
});

test('customer status is derived at the exact start and end boundaries', () => {
  const order = { status: 'approved', starts_at: now, ends_at: later, payment_status: 'paid' };
  assert.equal(orderStatus(order, Date.parse(past)), 'scheduled');
  assert.equal(orderStatus(order, Date.parse(now)), 'live');
  assert.equal(orderStatus(order, Date.parse(later)), 'expired');
  assert.equal(orderStatus({ ...order, payment_status: 'refunded' }), 'refunded');
});
