# Renewal recovery release notes — 18 November 2026

## What changed

- Separated Dodo `payment.failed` / `payment.succeeded` charge-attempt events from subscription lifecycle events. A failed charge attempt is now a billing notice, not a cancellation signal.
- Payment-attempt updates must match an existing subscription-to-user mapping. Metadata alone cannot claim a subscription or grant access.
- Added migration `0004_subscription_renewal_recovery.sql` with billing status, the provider's `past_due_ends_at`, payment failure timestamp, retry attempt, and payment-event ordering fields.
- `subscription.past_due` (including an `updated` event whose status is `past_due`) retains access only while a valid future Dodo grace deadline exists. No deadline or an expired deadline means no extra access.
- `subscription.on_hold`, cancellation, expiry, failure and pause disable Premium. A verified `subscription.active`, `subscription.renewed` or `subscription.unpaused` event restores active billing state. Late payment-failure events older than a newer lifecycle event are ignored.
- `/api/premium/status`, Deep Expert authorization, checkout guard and AI quotas now use the same effective-access rule. When grace expires, Premium limits are removed on the next API request even if Dodo's later `on_hold` webhook is delayed.
- The app's Premium view displays a payment recovery notice with a secure billing-portal action, and refreshes billing state when the member returns to the tab.
- Added a Premium monthly direction review derived from the user's real monthly sealed-history archive. Empty history is stated honestly; no example stats or progress are invented.

## Verification in this package

- 67 mocked API route scenarios pass, including failed payment, successful payment, stale payment after renewal, grace retention/expiry, and renewal recovery.
- Vite build and dependency-backed semantic TypeScript checks, live Dodo checkout/renewal, real D1 migration application, visual mobile QA, and Cloudflare production deployment must still be completed in the account environment. All nine application/Function TypeScript files pass syntax transpilation; this is not a substitute for semantic type-checking.

## Required launch actions

1. Apply D1 migrations 0001–0004 in order to staging, verify, then production.
2. Enable `payment.failed`, `payment.succeeded`, `subscription.past_due`, `subscription.on_hold`, `subscription.renewed`, `subscription.unpaused`, and the other lifecycle events listed in `docs/DODO_SETUP.md` on the Dodo webhook endpoint.
3. Configure Dodo automatic retry/dunning and grace-period behavior in the provider dashboard. Life Pulse uses the signed grace deadline Dodo sends; it does not create a custom grace window.
4. Verify a failed renewal, a recovery payment, an expired grace period, a new renewal and a cancellation in Dodo test mode before switching to live mode.
5. Keep API keys and webhook secrets encrypted in Cloudflare. Do not commit them to GitHub.
