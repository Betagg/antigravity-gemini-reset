CREATE TABLE sponsor_orders (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  destination_url TEXT NOT NULL,
  logo TEXT NOT NULL,
  email TEXT NOT NULL,
  plan TEXT NOT NULL,
  language TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_payment',
  created_at TEXT NOT NULL
);
