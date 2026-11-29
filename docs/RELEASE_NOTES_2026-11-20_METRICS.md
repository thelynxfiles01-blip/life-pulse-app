# Release notes — 20 November 2026: consent-based measurement parity

- Added optional pseudonymous analytics consent on the public landing page and planner. Visitors can decline or turn measurement off; no events are sent before consent.
- Added anonymous event pipeline and D1 migration `0005_consent_analytics.sql`. Only random visitor/session IDs, approved event names, plan/reset/check-in enums and UTC dates are stored. Task text, reflections, mood, account UID, email and IP addresses are not sent to analytics. Event receipts are idempotent and pruned after seven days; inactive pseudonymous visitor records are pruned after 90 days, and daily aggregates after 400 days.
- Added a private noindex `/metrics` dashboard protected by `LIFE_PULSE_METRICS_ADMIN_KEY`. It reports a 30-day funnel, exact Day 1/Day 7 cohort returns, seven-day activity, and test/live subscription activation, renewal and cancellation events from verified Dodo lifecycle webhooks.
- Checkout metadata carries a random visitor ID only when measurement consent is enabled, allowing signed provider activation events to attribute a unique paid visitor without exposing account identity to analytics.
- Added a Monthly Direction Review action that pre-fills the Deep Expert decision room with recorded monthly aggregates; it does not auto-submit.

## Verification boundary

Local source/route tests remain mocked; run the dependency-backed build, both TypeScript checks, migration tests, deployed Firebase/Dodo test flows and mobile browser checks before live sales. Analytics counts are opt-in product telemetry, not independent proof of customer demand or causality.
