-- Preserve the provider event timestamp so delayed webhook deliveries cannot restore an older subscription state.
ALTER TABLE entitlements ADD COLUMN last_event_at TEXT;
