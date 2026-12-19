## Skeptic-first product experience
- [ ] A visitor can try the landing page Quick Reset without account creation, provider call, or AI billing.
- [ ] Each of the four recovery situations produces relevant guidance and carries the selection to `/app?mode=reset&intent=...`.
- [ ] The recovery decision lets the visitor optionally name what must not slip and select 5, 15 or 30 minutes.
- [ ] The decision displays “Park for now / Protect / Next N minutes” and creates one concrete first action.
- [ ] Leaving optional text blank still carries the suggested action into the planner.
- [ ] The same-tab handoff transfers the brief and action without putting private task text in the URL or analytics.
- [ ] On a fresh account/device, Today may show one optional Pulse Moment, and the real planner is immediately available without a check-in selection; there are no four-path tiles, manual reset menu or self-reported win form.
- [ ] A landing-page intent is not asked again in the planner; the transferred Park / Protect / Next Move brief appears above the task input and explains that the move is ready.
- [ ] “Use this move” saves a real action and explains that the next step is to try it and later record the honest outcome.
- [ ] The first day can still be completed and sealed while the starter flow is visible, but the primary seal action is hidden until a move/challenge exists and every task outcome is resolved.
- [ ] The Pulse Moment is optional and does not gate planning; returning visitors land on the normal Today view.
- [ ] The first Pulse Moment can be replayed, creates no task and grants no XP; reduced-motion preferences disable non-essential orb animation.
- [ ] Landing recovery intent/time choices and legacy daily check-in records survive reload; legacy check-ins restore through account sync without syncing private free-text landing fields.
- [ ] Completed moves and XP come only from genuine planner outcomes; no manually typed accomplishment can create a completed task or XP.
- [ ] Daily planning is explicitly optional; no missing-day catch-up list, streak threat, or guilt copy is introduced.
- [ ] Life Score is explained as follow-through, not a measure of worth, health, happiness or identity.
- [ ] Balance is explained as a weekly signal; no daily requirement to touch all seven life areas.
- [ ] Competitor comparison describes trade-offs without false claims, fabricated metrics, or implying Life Pulse is best for everyone.
- [ ] Premium comparison is discoverable on the first-use recovery screen without overpowering the first action. Deep Expert must review the visitor’s actual decision after paid access and provider configuration; Pattern Replay must remain evidence-limited until real history supports personal patterns.

# Release acceptance checklist

## Public landing page / conversion path
- [ ] `/` serves the public Life Pulse landing page; `/app` serves the planner.
- [ ] The first screen names the off-track-day problem and recovery outcome in plain language; a visitor sees a free recovery CTA and a Premium price link for the detected region without scrolling.
- [ ] The four motivation cards follow the implemented sequence: pleasure/relief, status after a real win, hope from recorded outcomes, and protection when weekly history supports it.
- [ ] A real completed move immediately shows its XP reward and updates the XP total before day sealing; the same XP is not counted a second time when the day is sealed.
- [ ] A completed challenge displays its XP reward once after its required timer or self-check; sealing a real day displays the separate day-close bonus.
- [ ] Honest missed outcomes do not subtract XP or trigger shame copy.
- [ ] Badge achievements unlock only when their stated activity criteria are met, persist across reloads, and show a clear milestone moment.
- [ ] The next badge shows its real progress count and proximity; no fabricated peer counts, fake rankings or invented cohort comparisons appear.
- [ ] Shareable Pulse imagery may include a badge only after the badge is genuinely earned.
- [ ] Copy does not imply overnight transformation, fabricated personal patterns, fake social proof, false urgency, or guaranteed revenue.
- [ ] The loop explains why returning helps: reset, record, notice repeated patterns when evidence exists, and adapt.
- [ ] Hero day-recovery flow works interactively without account/AI; the hero Premium link scrolls to pricing and the plan CTA opens `/app?tab=premium`, where each plan reflects its own active Dodo country rule or the USD base fallback.
- [ ] Home explains the recurring value loop: one realistic move today, an evidence-based handoff for tomorrow, and weekly Balance. Free/Premium difference is visible without hunting through navigation.
- [ ] Premium monthly and annual prices match active by-country rules returned by their respective Dodo products for NG, IN, BD, PH, ID, ZA, BR and EG; a product without a matching rule keeps its USD base price.
- [ ] Premium examples are marked as illustrative rather than real users, show evidence → cautious interpretation → experiment, and do not imply correlation proves cause.
- [ ] Page explains the intended difference from a checklist without fabricated testimonials, user counts, or outcome guarantees.
- [ ] Open Graph/title/description render, and the content remains readable on mobile.

## Build / deployment
- [ ] `npm install` completes cleanly on Node 20+.
- [ ] `npm run build` completes cleanly.
- [ ] Cloudflare Pages emits the `dist/` build and the Pages Functions routes.
- [ ] `wrangler.toml` contains actual D1 and Firebase project IDs (no `REPLACE_WITH_` values).
- [ ] D1 migrations `0001_initial.sql` through `0005_consent_analytics.sql` apply in order to the preview database; run the same reviewed sequence in production only after staging passes.

## Accounts and memory
- [ ] Email/password sign-up creates one Firebase account.
- [ ] Sign-in, password-reset email, sign-out and return sign-in work on mobile.
- [ ] `/api/sync/core` rejects missing/invalid Firebase tokens.
- [ ] Sync writes only to the authenticated Firebase UID and restores memory after reload/second device.

## Premium / Dodo
- [ ] Free status is default without an active D1 entitlement.
- [ ] Monthly checkout uses the monthly product ID and annual checkout uses the annual product ID. Unknown `DODO_ENVIRONMENT` values fail closed rather than silently routing to test mode.
- [ ] Checkout alone and return URL alone do not unlock Premium. A successful return routes to `/app?status=success&plan=...&tab=premium`, refreshes entitlement state, and does not activate access without a signed webhook.
- [ ] Only a valid, signed Dodo subscription-active event creates an active entitlement.
- [ ] Duplicate webhook delivery is idempotent.
- [ ] Wrong webhook signature returns 401.
- [ ] Cancellation, expiry, subscription failure, on-hold and pause events disable the matching entitlement. A `payment.failed` attempt alone must not revoke it. A `subscription.past_due` event retains access only until a valid future `past_due_ends_at` supplied by Dodo; missing/expired deadline means no extra grace.
- [ ] An old subscription cancellation cannot disable a newer subscription; delayed old activation cannot overwrite a newer plan; unknown-product plan changes revoke access; missing-product activation cannot resurrect access; payment-only events, invalid signatures, and missing subscription IDs cannot grant Premium.
- [ ] Premium home module appears noticeably different for an active subscriber.
- [ ] The customer portal opens and permits customer billing/subscription management. Billing attention includes a one-action route to the secure portal, and billing state refreshes when a member returns to the app.
- [ ] Monthly Direction Review uses only the member's recorded sealed-history archive; new accounts see an honest empty state, never example or invented personal metrics.

## AI controls
- [ ] Standard and deep endpoints select the correct model/token limit.
- [ ] Deep endpoint rejects non-Premium users.
- [ ] Per-day limit is enforced for guest/free/Premium. The global 5,000/month cap and `$1` estimate are clearly treated as shared safety ceilings, not guarantees that each Premium user can always use the full per-day allocation.
- [ ] App-wide monthly budget and global request-cap refusal are tested, including the first request of a new month.
- [ ] If no approved provider is configured or an allowance is exhausted, the local planner remains usable and no unbounded provider fallback is attempted.
- [ ] API key is never sent to the client bundle.
- [ ] Usage is recorded; provider dashboard spend is compared to the D1 estimate.

## Continuity and long-term Life History
- [ ] Continuity uses unique sealed dates in a rolling 30-day window; duplicate sync records cannot inflate the score.
- [ ] Continuity credits at most 12 recorded days and four active weeks; the display also shows actual counts without exceeding its denominators.
- [ ] When no 2+ day recovery gap occurred, the recovery component is neutral/full; a completed move after a gap earns recovery credit.
- [ ] A missed day does not remove earned XP, lifetime milestones, or monthly history.
- [ ] Your Life History shows lifetime totals and month-by-month sealed days, completed moves, score/balance change and active lanes.
- [ ] Monthly history is saved separately from the latest 90 detailed Replay days, deduplicates by date, persists after reload, and is included in account sync.
- [ ] Existing older lifetime totals remain visible; the UI does not pretend it can reconstruct monthly details that had already aged out before the archive was introduced.
- [ ] Premium Pattern Replay and decision reasoning become more specific only when the user's recorded history supports the interpretation; no pattern is invented for a new user.

## Earned progress and account memory
- [ ] A completed task immediately awards +15 XP; refreshing or crossing midnight without sealing does not erase that earned reward.
- [ ] A verified challenge awards +50 XP only once for its date and challenge ID.
- [ ] Sealing a real day awards +25 XP only once for that date; the sealed record mirrors the event total without adding duplicate XP.
- [ ] An honest missed outcome does not subtract XP.
- [ ] Earned badge IDs, progress and the closest unfinished milestone remain accurate after refresh and account sync.
- [ ] Badge celebrations appear only when observable milestone criteria are met; sharing never exposes private task text.

## Consent-based analytics and founder measurement
- [ ] No analytics request is sent before explicit opt-in; declining leaves the product fully usable.
- [ ] Only allow-listed event names, v4 random visitor/session IDs and plan/reset/check-in enums are accepted; arbitrary text fields are ignored and never persisted.
- [ ] Event IDs are idempotent so replayed browser requests cannot inflate aggregate counts.
- [ ] Turning measurement off clears local visitor/session identifiers and asks the server to delete the pseudonymous visitor record; daily aggregate counts already recorded are retained. Inactive visitor rows expire after 90 days and detailed daily counters after 400 days.
- [ ] `/metrics` is noindex and requires a random `LIFE_PULSE_METRICS_ADMIN_KEY` of at least 32 characters; the key is stored as an encrypted Cloudflare secret and never built into the client.
- [ ] New visitor, unique session, Day 1 and Day 7 cohorts are calculated from recorded UTC dates; paid conversion counts only after verified signed Dodo subscription events and distinguishes test from live.
- [ ] Apply `0005_consent_analytics.sql` to both Preview and Production D1 only after the staged migration is reviewed.

## UX / reliability
- [ ] Screens work at 320px, 360px, 390px, tablet and desktop without horizontal overflow.
- [ ] Every visible button has a meaningful action and disabled/loading states.
- [ ] Premium status refreshes correctly after Dodo webhook activation.
- [ ] A payment failure alone never grants Premium or revokes an already-active subscription; it records the retry state and surfaces a recovery notice. A newer verified subscription renewal clears stale payment notices; delayed older payment events cannot restore them.
- [ ] A Dodo Payment webhook with exactly one top-level `subscription_ids[]` entry and `is_multi_subscription=false` maps to that already-linked Life Pulse subscription.
- [ ] A Payment webhook with `is_multi_subscription=true` or more than one `subscription_ids[]` entry is acknowledged but ignored; no arbitrary subscription is selected and no entitlement or payment-warning state changes.
