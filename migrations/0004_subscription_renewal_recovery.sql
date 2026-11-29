-- Keep charge-attempt failures separate from actual subscription lifecycle state.
-- Dodo's subscription.past_due event carries the provider-defined grace deadline.
ALTER TABLE entitlements ADD COLUMN billing_status TEXT NOT NULL DEFAULT 'active';
ALTER TABLE entitlements ADD COLUMN past_due_ends_at TEXT;
ALTER TABLE entitlements ADD COLUMN last_payment_failed_at TEXT;
ALTER TABLE entitlements ADD COLUMN payment_retry_attempt INTEGER NOT NULL DEFAULT 0;
ALTER TABLE entitlements ADD COLUMN last_payment_event_at TEXT;
