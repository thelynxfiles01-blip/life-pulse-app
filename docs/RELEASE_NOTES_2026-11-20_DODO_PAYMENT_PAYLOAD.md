# Dodo top-level Payment webhook mapping — 20 November 2026

## Change

The Cloudflare Pages webhook parser now follows Dodo Payment webhook payloads that expose subscription references in the top-level `data.subscription_ids[]` array. It maps the payment to an existing Life Pulse entitlement only when the array contains exactly one non-empty string and `is_multi_subscription` is not `true`. Existing nested/single subscription fields remain supported for compatible provider payloads.

The handler fails closed for ambiguous payments: `is_multi_subscription=true`, a malformed or multi-item `subscription_ids` array, or conflicting IDs across top-level and nested references results in no subscription mapping. A payment event cannot create, move, activate, or revoke an entitlement based only on metadata. The existing linked-subscription, event-ordering, signature, idempotency and payment-attempt checks remain in place.

## Regression coverage

- A failed Payment webhook with one top-level subscription ID records retry state and leaves active Premium access intact.
- A successful Payment webhook with one top-level subscription ID clears the payment-attempt warning but does not independently grant or restore Premium.
- A delayed failure cannot reintroduce a warning after a newer verified subscription renewal.
- A true multi-subscription flag fails closed even when a malformed payload contains one ID.
- Multiple IDs fail closed even when the boolean flag is false.

## Verification boundary

The local SQLite/source-invariant suite, 81 mocked API route scenarios and three SEO generation scenarios pass. These use test doubles and do not verify a live Dodo webhook, live checkout, Cloudflare deployment, Firebase, Groq/Gonka, browser rendering or a dependency-backed Vite build. Keep Dodo in test mode until staging checkout, signed webhook, renewal recovery, portal and cancellation are verified.
