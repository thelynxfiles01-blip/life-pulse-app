PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS user_state (
  user_id TEXT PRIMARY KEY NOT NULL,
  state_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS entitlements (
  user_id TEXT PRIMARY KEY NOT NULL,
  level TEXT NOT NULL CHECK (level IN ('free', 'premium')),
  active INTEGER NOT NULL DEFAULT 0 CHECK (active IN (0, 1)),
  plan TEXT CHECK (plan IN ('monthly', 'annual')),
  subscription_id TEXT,
  customer_id TEXT,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS entitlements_subscription_idx ON entitlements(subscription_id);

CREATE TABLE IF NOT EXISTS dodo_events (
  event_id TEXT PRIMARY KEY NOT NULL,
  event_type TEXT NOT NULL,
  received_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_daily_usage (
  subject_id TEXT NOT NULL,
  day TEXT NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 0,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  reserved_tokens INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(subject_id, day)
);
CREATE INDEX IF NOT EXISTS ai_daily_usage_day_idx ON ai_daily_usage(day);

CREATE TABLE IF NOT EXISTS ai_monthly_usage (
  month TEXT PRIMARY KEY NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 0,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  estimated_cost_usd REAL NOT NULL DEFAULT 0,
  reserved_cost_usd REAL NOT NULL DEFAULT 0
);
