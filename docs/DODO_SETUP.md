# Dodo Payments setup — Life Pulse Premium

Dashboard: https://app.dodopayments.com/

The supplied monthly and annual Live product IDs are wired into this source package. Production uses `DODO_ENVIRONMENT = live_mode`; Preview is separately configured for `test_mode`. Source configuration does not prove a product's current price, billing cadence, or that a successful live checkout has been tested. Verify those details in Dodo without creating an unnecessary Live subscription.

## Product 1 — Monthly plan (verify current Dodo settings)

- **Dodo product name supplied:** `Life Pulse Premium` (confirm it is configured as monthly recurring)
- **Billing type:** Subscription / recurring
- **Billing interval:** Monthly
- **Price:** `$7.99 USD per month`
- **Trial:** None for launch
- **Short description:** `A personal decision engine that connects your sealed-day history, recurring friction and chosen direction to help you make a better next move.`
- **Long description:** `Life Pulse Premium adds deeper Pulse Expert reasoning across your sealed history, Pattern Replay (what changed, what repeats, what to do next), and Strategy Lab tools for Stabilize, Accelerate and Rebalance. Your core planner and local progress remain available on the free plan. AI recommendations are subject to reasonable service and safety limits. Subscription renews monthly until cancelled.`
- **Key features (if Dodo has feature bullets):**
  - Deeper reasoning across sealed-day evidence
  - Pattern Replay: what changed, what repeats, what to do next
  - Apply a Stabilize, Accelerate or Rebalance strategy
  - A more contextual next-step recommendation as evidence accumulates
- **Image file name:** `life-pulse-premium-monthly.png`

### Image prompt — Monthly

> Create a premium 1:1 square SaaS product image, 1024×1024, for “Life Pulse Premium Monthly”. Deep graphite and midnight-navy background, a precise luminous mint-green pulse line passing through three elegant translucent rings, the rings subtly connected by fine data pathways, visual metaphor for daily actions turning into useful evidence and a clearer next decision. Sophisticated minimal product art, high contrast, controlled glow, refined glass-and-matte materials, excellent small-thumbnail readability, quiet premium software aesthetic. Centered composition, generous dark negative space, no people, no text, no letters, no numerals, no dollar signs, no calendars, no checkmark icons, no fake interface screenshot, no stock-photo look, no watermark, no mockup frame.

## Product 2 — Life Pulse Premium Annual (verify current Dodo settings)

- **Product name:** `Life Pulse Premium Annual`
- **Billing type:** Subscription / recurring
- **Billing interval:** Yearly / annual
- **Recommended price:** `$59.99 USD per year`
- **Savings message for your own website:** `Save about 37% compared with 12 monthly payments` (12 × $7.99 = $95.88; annual savings = $35.89).
- **Trial:** None for launch
- **Short description:** `The full Life Pulse adaptive decision engine, billed annually.`
- **Long description:** `Get the Premium intelligence layer for the year: deeper Pulse Expert reasoning across sealed history, Pattern Replay, and strategy tools that connect repeated friction to your next plan. Life Pulse still relies on recorded evidence and never pretends a pattern is certain before enough history exists. Core planning remains available on the free plan. AI recommendations are subject to reasonable service and safety limits. Subscription renews annually until cancelled.`
- **Key features:** Use the same feature list as monthly.
- **Image file name:** `life-pulse-premium-annual.png`

### Image prompt — Annual

> Create a premium 1:1 square SaaS product image, 1024×1024, for “Life Pulse Premium Annual”, matching the same visual family as the monthly Life Pulse image. Deep graphite and midnight-navy background, seven fine mint-green signal pathways gradually converging into one stable luminous pulse core, subtle concentric horizon arcs that suggest patterns compounding across time, balanced symmetrical geometry, translucent dark glass with restrained green light, premium strategic software aesthetic, designed to read clearly as a small product thumbnail. The concept is accumulated evidence becoming direction over time. No people, no text, no letters, no numerals, no dollar signs, no trophies, no calendars, no checkmark icons, no fake interface screenshot, no stock-photo look, no watermark, no mockup frame.

## Product IDs already wired into the source package

The two supplied product IDs are prefilled in `wrangler.toml`. `.dev.vars.example` contains local secret placeholders only:

- Monthly → `pdt_0NksHal3sXrCqCRxf6I4N` → `DODO_PREMIUM_PRODUCT_ID`
- Annual → `pdt_0NkuPkdN95tA8tTDURZEA` → `DODO_ANNUAL_PRODUCT_ID`

Before testing, confirm in the Dodo dashboard that the monthly product is actually configured as **$7.99 USD/month** and the annual product as **$59.99 USD/year**. A product ID does not prove its current price or billing cadence. Keep the API key and webhook signing secret out of chat and GitHub.

Production Live API and webhook keys are configured as Cloudflare Pages secrets. Do not copy, print, or commit them. For Preview testing, configure separate Dodo Test keys and Test product IDs in the Preview environment.

## Dodo webhook configuration

Set the webhook endpoint to the verified production HTTPS origin plus:

`/api/dodo/webhook`

Enable the subscription lifecycle and payment events your Dodo dashboard exposes. The handler recognizes the following documented lifecycle events:

- `subscription.active`
- `subscription.renewed`
- `subscription.unpaused`
- `subscription.updated`
- `subscription.plan_changed`
- `subscription.cancelled`
- `subscription.expired`
- `subscription.failed`
- `subscription.on_hold`
- `subscription.paused`
- `subscription.past_due` (also inspect the actual `data.status` value on `subscription.updated`)
- `subscription.update_payment_method`

Also enable these payment-attempt events so Life Pulse can show a recovery notice without treating a failed charge as a cancelled subscription:

- `payment.failed`
- `payment.succeeded`

Also enable the refund and dispute events if they are available for the endpoint:

- `refund.succeeded`
- `refund.failed`
- `dispute.opened`, `dispute.challenged`, `dispute.accepted`, `dispute.cancelled`, `dispute.expired`, `dispute.won`, `dispute.lost`

Apply D1 migrations in order through `0006_shared_feed_paid_through_and_risk.sql` before deploying the code that uses it. Migration 0004 stores the provider-supplied `past_due_ends_at` and payment-attempt timestamps. Migration 0006 stores the paid-through cancellation date, one shared daily feed, payment-to-subscription links and refund/dispute audit state.

A `payment.failed` event never revokes Premium by itself. A `subscription.past_due` event retains access only until Dodo's documented `past_due_ends_at`; without a valid future deadline, access is not extended. `subscription.on_hold`, paused, failed, expired, or immediate cancellation disables Premium. A verified `subscription.renewed`, `subscription.active`, or `subscription.unpaused` event restores active billing state.

Dodo subscription payloads provide `cancel_at_next_billing_date` and `next_billing_date` (the end of the current billing period). Life Pulse persists a future `next_billing_date` when cancellation is scheduled and enforces the end on every entitlement read. A cancellation explicitly marked immediate revokes access immediately. A later `subscription.expired` event is terminal. Do not change the Dodo cancellation event mapping without retaining these distinctions.

Successful refunds pause Premium for review and are audited. Failed refunds are audited but do not change access. An open/challenged dispute pauses Premium; `dispute.won` or `dispute.cancelled` resolves the block, while accepted, expired, or lost disputes remain blocked. Refund review currently requires an operator to resolve the risk case in D1 after checking the Dodo dashboard; no self-service review tool is provided. Do not claim refund/dispute events are handled unless they are selected on the webhook endpoint.

In Dodo subscription settings, enable automatic retries/dunning where available and choose the grace-period behavior your business intends. The code does not invent a grace period or configure Dodo's retry schedule for you; it respects the provider's signed lifecycle event and deadline. Do not use the browser return URL itself to activate Premium; the backend waits for a verified webhook and stores the entitlement in D1. During test mode, confirm that the relevant subscription event contains the `app_user_id` and `plan` checkout metadata. If Dodo's event payload does not preserve those keys for your selected flow, do not switch to live mode until a Dodo-supported mapping is implemented and verified.

## Test checklist

1. In Preview, confirm test product IDs match the Dodo Test key and use `DODO_ENVIRONMENT=test_mode`. Production is configured to use the supplied Live product IDs and `DODO_ENVIRONMENT=live_mode`; verify product settings in Dodo without initiating an unnecessary Live charge.
2. Make a new account and start Monthly Premium.
3. Complete a Dodo test checkout.
4. Confirm `/api/premium/status` reports `level: premium` only after the subscription webhook is accepted.
5. Confirm the Today page changes to the Premium adaptive-engine state, and Deep Expert responds.
6. Open **Manage subscription** and confirm the Dodo customer portal opens.
7. Cancel a Preview test subscription through the portal; verify that a scheduled cancellation retains Premium through `next_billing_date`, while an immediate cancellation ends access at once.
8. Test a failed/abandoned checkout. It must not unlock Premium.
9. Trigger a recurring charge failure for an already-active test subscription. Confirm `payment.failed` records a billing notice but leaves access active; confirm a `payment.succeeded` clears the notice.
10. Test Dodo's configured grace period. Confirm `subscription.past_due` keeps access only until the exact `past_due_ends_at`; after expiry, Deep Expert and Premium AI limits must be denied even if a later `on_hold` event is delayed.
11. Confirm `subscription.renewed` clears the grace marker and the member can still open the billing portal.
12. Keep Production on the Live API, Live product IDs, and `DODO_ENVIRONMENT=live_mode`. Preview remains isolated on Test credentials and Test product IDs. Never use a browser redirect as proof of entitlement.
