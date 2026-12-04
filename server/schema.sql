-- Playbook checkout D1 schema. Apply once per database:
--   wrangler d1 execute playbook-checkout --file=schema.sql
-- (and again with --local after `wrangler dev` first run, if needed).
-- All timestamps are ISO-8601 UTC strings; booleans are 0/1 integers.

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  token TEXT NOT NULL,
  product_id TEXT NOT NULL,
  email TEXT NOT NULL,
  amount INTEGER NOT NULL,
  currency TEXT NOT NULL,
  status TEXT NOT NULL,
  provider TEXT NOT NULL,
  provider_ref TEXT,
  test_mode INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  paid_at TEXT,
  last_event_id TEXT,
  email_error TEXT
);
CREATE INDEX IF NOT EXISTS idx_orders_provider_ref ON orders (provider, provider_ref);
CREATE INDEX IF NOT EXISTS idx_orders_email_status ON orders (email, status);

-- Processed webhook event ids (duplicate-delivery protection).
CREATE TABLE IF NOT EXISTS webhook_events (
  id TEXT PRIMARY KEY,
  record TEXT NOT NULL,
  processed_at TEXT NOT NULL
);

-- Create-session idempotency keys.
CREATE TABLE IF NOT EXISTS idempotency (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  stored_at TEXT NOT NULL
);

-- Append-only download log (JSON per row).
CREATE TABLE IF NOT EXISTS downloads (
  rowid INTEGER PRIMARY KEY AUTOINCREMENT,
  entry TEXT NOT NULL,
  at TEXT NOT NULL
);
