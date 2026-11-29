# Dodo Payments setup — Life Pulse Premium

Dashboard: https://app.dodopayments.com/

The two recurring products have already been created in your Dodo account and their IDs are wired into this source package. Before testing, verify that the Monthly product is a **$7.99 USD/month subscription** and the Annual product is a **$59.99 USD/year subscription** (not one-time purchases). The repo defaults to `DODO_ENVIRONMENT = test_mode`; use product IDs and keys from the same Dodo environment.

## Product 1 — Monthly plan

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

## Product 2 — Life Pulse Premium Annual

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

Then create an API key in Dodo for **test mode first** and copy the webhook signing secret. Store secrets only in Cloudflare Pages → Settings → Variables and Secrets (or Wrangler secret configuration), never in source code or GitHub.

## Dodo webhook configuration

Set webhook endpoint to:

`https://YOUR-CLOUDFLARE-DOMAIN/api/dodo/webhook`

Enable the subscription lifecycle and payment events your Dodo dashboard exposes. The current handler recognises the following subscription lifecycle events (confirm the exact event names available in your Dodo dashboard):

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

Also enable these payment-attempt events so Life Pulse can show a recovery notice without treating a failed charge as a cancelled subscription:

- `payment.failed`
- `payment.succeeded`

Apply D1 migrations in order, including `0003_subscription_event_ordering.sql` and `0004_subscription_renewal_recovery.sql`. Migration 0004 stores billing status, the actual Dodo grace deadline, and separate payment-attempt timestamps. A `payment.failed` event never revokes Premium by itself. A `subscription.past_due` event retains access only until Dodo's supplied `past_due_ends_at`; with no valid future grace deadline, access is not extended. `subscription.on_hold`, cancelled, expired, failed or paused events disable Premium. A later verified `subscription.renewed`, `subscription.active` or `subscription.unpaused` event restores active billing state.

In Dodo subscription settings, enable automatic retries/dunning where available and choose the grace-period behavior your business intends. The code does not invent a grace period or configure Dodo's retry schedule for you; it respects the provider's signed lifecycle event and deadline. Do not use the browser return URL itself to activate Premium; the backend waits for a verified webhook and stores the entitlement in D1. During test mode, confirm that the relevant subscription event contains the `app_user_id` and `plan` checkout metadata. If Dodo's event payload does not preserve those keys for your selected flow, do not switch to live mode until a Dodo-supported mapping is implemented and verified.

## Test checklist

1. Confirm these two product IDs belong to the same Dodo environment as the API key. Use test-mode IDs + test key with `DODO_ENVIRONMENT=test_mode`; for live products, use matching live IDs + live key and set `DODO_ENVIRONMENT=live_mode` only after test checkout/webhook checks pass.
2. Make a new account and start Monthly Premium.
3. Complete a Dodo test checkout.
4. Confirm `/api/premium/status` reports `level: premium` only after the subscription webhook is accepted.
5. Confirm the Today page changes to the Premium adaptive-engine state, and Deep Expert responds.
6. Open **Manage subscription** and confirm the Dodo customer portal opens.
7. Cancel the test subscription through the portal; confirm the cancellation webhook turns off Premium according to Dodo's event/status semantics.
8. Test a failed/abandoned checkout. It must not unlock Premium.
9. Trigger a recurring charge failure for an already-active test subscription. Confirm `payment.failed` records a billing notice but leaves access active; confirm a `payment.succeeded` clears the notice.
10. Test Dodo's configured grace period. Confirm `subscription.past_due` keeps access only until the exact `past_due_ends_at`; after expiry, Deep Expert and Premium AI limits must be denied even if a later `on_hold` event is delayed.
11. Confirm `subscription.renewed` clears the grace marker and the member can still open the billing portal.
12. Only after these pass should test keys/product IDs be replaced by live-mode ones and `DODO_ENVIRONMENT` changed to `live_mode`.
