-- Optional, consent-based product measurement.
-- Visitor and session IDs are random browser UUIDs; task text, reflections,
-- email, Firebase UID and IP addresses are never stored in these tables.
CREATE TABLE IF NOT EXISTS analytics_visitors (
  visitor_id TEXT PRIMARY KEY NOT NULL,
  first_seen_date TEXT NOT NULL,
  last_seen_date TEXT NOT NULL,
  last_session_id TEXT NOT NULL,
  total_sessions INTEGER NOT NULL DEFAULT 1,
  returned_d1 INTEGER NOT NULL DEFAULT 0 CHECK (returned_d1 IN (0, 1)),
  returned_d7 INTEGER NOT NULL DEFAULT 0 CHECK (returned_d7 IN (0, 1)),
  premium_viewed_date TEXT,
  monthly_checkout_date TEXT,
  annual_checkout_date TEXT,
  live_paid_date TEXT,
  live_monthly_paid_date TEXT,
  live_annual_paid_date TEXT,
  test_paid_date TEXT
);
CREATE INDEX IF NOT EXISTS analytics_visitors_first_seen_idx ON analytics_visitors(first_seen_date);
CREATE INDEX IF NOT EXISTS analytics_visitors_last_seen_idx ON analytics_visitors(last_seen_date);
CREATE INDEX IF NOT EXISTS analytics_visitors_premium_viewed_idx ON analytics_visitors(premium_viewed_date);
CREATE TABLE IF NOT EXISTS analytics_daily (
  date TEXT NOT NULL,
  event TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(date, event)
);
CREATE INDEX IF NOT EXISTS analytics_daily_date_idx ON analytics_daily(date);
CREATE TABLE IF NOT EXISTS analytics_event_receipts (
  event_id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS analytics_event_receipts_created_idx ON analytics_event_receipts(created_at);
