-- Persist shared daily Pulse content, subscription paid-through access, and
-- provider payment references needed to audit refunds and disputes.
ALTER TABLE entitlements ADD COLUMN access_until_at TEXT;

CREATE TABLE IF NOT EXISTS pulse_feed (
  feed_date TEXT PRIMARY KEY NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('generating', 'ready', 'unavailable')),
  content TEXT,
  provider TEXT,
  updated_at TEXT NOT NULL,
  lease_until TEXT
);

CREATE TABLE IF NOT EXISTS dodo_payment_subscriptions (
  payment_id TEXT PRIMARY KEY NOT NULL,
  subscription_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  recorded_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS dodo_payment_subscriptions_subscription_idx
  ON dodo_payment_subscriptions(subscription_id);

CREATE TABLE IF NOT EXISTS dodo_risk_events (
  event_id TEXT PRIMARY KEY NOT NULL,
  event_type TEXT NOT NULL,
  case_id TEXT,
  payment_id TEXT,
  subscription_id TEXT,
  user_id TEXT,
  event_at TEXT NOT NULL,
  outcome TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS dodo_risk_events_subscription_idx
  ON dodo_risk_events(subscription_id, event_at);

CREATE TABLE IF NOT EXISTS dodo_risk_cases (
  case_id TEXT PRIMARY KEY NOT NULL,
  risk_type TEXT NOT NULL CHECK (risk_type IN ('refund', 'dispute')),
  payment_id TEXT NOT NULL,
  subscription_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('review', 'open', 'lost', 'resolved')),
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS dodo_risk_cases_subscription_idx
  ON dodo_risk_cases(subscription_id, status);
