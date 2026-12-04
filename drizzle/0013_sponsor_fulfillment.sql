CREATE TABLE sponsor_checkouts (
  id TEXT PRIMARY KEY NOT NULL,
  session_hash TEXT UNIQUE,
  session_id TEXT,
  plan TEXT NOT NULL CHECK(plan IN ('weekly', 'monthly')),
  language TEXT NOT NULL,
  email TEXT,
  live_mode INTEGER NOT NULL DEFAULT 0,
  slot INTEGER CHECK(slot IN (1, 2)),
  status TEXT NOT NULL DEFAULT 'pending',
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  paid_at TEXT,
  ends_at TEXT,
  payment_intent TEXT
);
CREATE INDEX sponsor_checkout_inventory ON sponsor_checkouts(live_mode, slot, status, ends_at, expires_at);
CREATE INDEX sponsor_checkout_intent ON sponsor_checkouts(payment_intent);
CREATE TABLE sponsor_refunds (payment_intent TEXT PRIMARY KEY NOT NULL, created_at TEXT NOT NULL);
ALTER TABLE sponsor_orders ADD COLUMN starts_at TEXT;
ALTER TABLE sponsor_orders ADD COLUMN ends_at TEXT;
ALTER TABLE sponsor_orders ADD COLUMN reviewed_at TEXT;
ALTER TABLE sponsor_orders ADD COLUMN review_note TEXT NOT NULL DEFAULT '';
CREATE INDEX sponsor_order_schedule ON sponsor_orders(status, starts_at, ends_at);
