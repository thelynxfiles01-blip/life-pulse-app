# Simulated Life Pulse User Journeys

These are **model-based test scenarios and product hypotheses**, not interviews, analytics or proof of conversion. The goal is to catch predictable confusion and unsafe states before a staged launch.

## Visitor and user expectations

### 1. Skeptical short-video visitor

**Likely thought:** “I have seen dozens of planners. What will this do for me today?”

**Expected experience:** landing page states one clear outcome quickly; the visitor can preview/try the core planner without being forced into Premium; prices and AI limits are not hidden; no fabricated reviews, claims or user-count badges.

**Failure to watch:** page explains too many concepts before a visitor can start. **Acceptance:** the primary CTA opens the planner, pricing links to the right route, and the first useful action is obvious on a phone.

### 2. First-time free user

**Likely thought:** “Do I have to set up my whole life before I get value?”

**Expected experience:** add one meaningful move, optionally choose a life area, record whether it happened, see how the day close works. Extra task fields should be optional rather than a wall of required setup.

**Failure to watch:** users are overwhelmed by score mechanics or empty-state data. **Acceptance:** a new user sees useful guidance even with zero sealed history and is not shown made-up patterns.

### 3. User trying to seal too early

**Likely thought:** “I am done planning; why won't the day close?”

**Expected experience:** pending tasks are named; each can be marked `Did it` or `Didn't do it` or an unresolved task can be deleted. No premature XP/score credit is issued before an honest close.

**Failure to watch:** seal appears broken because the reason is unclear. **Acceptance:** a clear message points to unresolved outcomes and closing works after the user resolves them.

### 4. User with mixed wins and misses

**Likely thought:** “If I miss one task, is my score ruined?”

**Expected experience:** outcomes are explicit, misses have bounded consequences, pending outcomes do not silently count as wins, Life Score persists into tomorrow and is not reset to zero, Balance reflects evidence across lanes rather than punishing one missed task.

**Failure to watch:** scoring feels arbitrary or over-punitive. **Acceptance:** repeatable scoring examples are checked across all-win, all-miss, mixed, empty and fully resolved days. The score must be explainable from stored outcomes.

### 5. Returning user after several sealed days

**Likely thought:** “Does this remember my past and actually improve tomorrow?”

**Expected experience:** sealed history restores; pattern confidence grows only with enough evidence; strategy and Expert responses refer to real history; signing out does not erase local data; sync conflicts/errors are communicated.

**Failure to watch:** false zero-state after sealing, duplicate day records, or invented confidence. **Acceptance:** close/reload/return tests preserve history and deterministic features work without AI.

### 6. Free user pressing a Premium feature

**Likely thought:** “What exactly am I paying for, and why can't I use this now?”

**Expected experience:** a clear distinction between core free planning and deeper cross-history Expert/Pattern Replay/Strategy Lab value; no false “Premium active” state; no paid AI work runs through a client-side flag.

**Failure to watch:** Premium is only text, or the paywall blocks core utility. **Acceptance:** server-side entitlement is authoritative; Free is the default when no active entitlement exists; Deep Expert returns 403 for Free users.

### 7. Buyer returning from Dodo checkout

**Likely thought:** “I paid. Why isn't the feature unlocked?”

**Expected experience:** a short pending-verification message while the server checks the signed webhook; the browser return URL alone grants nothing; a valid subscription event then activates access; retries/duplicate webhooks do not duplicate or corrupt access.

**Failure to watch:** URL query parameter grants Premium or UI declares success before server confirmation. **Acceptance:** checkout return without an entitlement remains Free; the correct configured product ID and a verified recurring subscription event are required.

### 8. Cancelled, failed or past-due subscriber

**Likely thought:** “What access do I retain and how do I manage billing?”

**Expected experience:** account is tied to the exact subscription; old cancellation events do not deactivate a replacement subscription; failed/on-hold/paused/past-due/expired states are tested against the actual Dodo payload/status rules; the billing portal works.

**Failure to watch:** a late event removes current access or access persists after the authoritative subscription becomes inactive. **Acceptance:** test both event orderings and exact subscription-ID matching against Dodo test mode.

### 9. User asks Expert during a provider outage

**Likely thought:** “Did the button do anything, and will this charge someone?”

**Expected experience:** local deterministic planning still works; a clear message says AI is unavailable or the safe limit was reached; invalid/absent provider keys do not cause a hidden jump to an unmetered platform AI service.

**Failure to watch:** repeated retries, false success copy, or surprise fallback spend. **Acceptance:** no-provider, 401/403, 429, timeout, 5xx, daily cap, monthly cap and budget cap are tested. Paid fallback is opt-in by secret configuration and budget reservation.

### 10. Abusive or malformed client

**Likely thought:** the client may send an oversized prompt, fake `userId`, invalid token, unknown Dodo product, missing subscription ID or forged webhook signature.

**Expected experience:** errors are controlled; no other user's data changes; no Premium grant; no provider call for oversized requests; request limits block runaway usage.

**Acceptance:** route simulations validate size bounds, verified Firebase UID ownership, webhook signature/product/subscription checks, idempotency and quotas. Additional billing cases now include delayed old activation, an unknown-product plan change, an active event missing product ID after cancellation, retry recovery after a simulated entitlement-write failure, and a forged metadata-user ID on an already-mapped subscription. These tests use mocks and must be repeated with staging credentials.

### 11. Mobile user on a narrow screen

**Likely thought:** “Can I finish the full loop with one hand?”

**Expected experience:** Add task, outcome controls, Seal My Day, Premium information and account controls are touch-friendly; text is readable; the app has no horizontal scrolling at 320–390px; modals and toasts remain visible.

**Acceptance:** actual browser QA at 320, 360, 375 and 390px. Static CSS review is not enough.

### 12. Owner operating on a free service tier

**Likely thought:** “Could a video suddenly create a provider bill I cannot pay?”

**Expected experience:** usage caps stop requests, unknown/failed provider states fail closed, key secrets stay server-side, costs and request counts can be monitored, free functions remain available during AI outages.

**Acceptance:** verify Cloudflare quotas, D1 quotas, Firebase quotas and provider rate limits for the chosen plans. Application estimates do not cap the provider invoice. Turn off paid fallback until its risk is accepted.

## Current simulated results

- **50 API route scenarios passed** with an in-memory D1 test double, signed test Firebase token and mocked Dodo/AI responses.
- **70 local migration/source-invariant checks passed**, including the regression invariant for Expert button handlers.
- TypeScript source syntax transpilation passed for all 9 TypeScript/JavaScript source and config files; Cloudflare backend strict check passed against temporary local type stubs.
- The dependency-backed Vite production build and full project type-check remain unverified because the preparation environment could not resolve the npm registry. GitHub Actions is configured to run them after push. Live auth/billing/provider integrations, Cloudflare Pages preview smoke tests, visual mobile-browser tests, concurrent-event race tests and load testing remain unverified.

### 13. Subscriber with a delayed or conflicting billing event

**Likely thought:** “I paid for the right plan. Why did access disappear—or remain after a plan change?”

**Expected experience:** a delayed event from an old subscription cannot overwrite a replacement; a newer cancellation cannot be undone by an older activation; a subscription changed to an unconfigured product loses Life Pulse Premium; an activation missing the configured product cannot resurrect an inactive subscription.

**Acceptance:** the sequential route simulations cover these payload orders. Truly concurrent D1 webhook execution still needs a staging test.

### 14. Visitor spike that exceeds free infrastructure limits

**Likely thought:** “The video went viral; why are sync or AI requests failing?”

**Expected experience:** core local planning continues if optional API services are unavailable; quota errors are visible; no paid provider is added automatically; the owner receives usage signals before increasing capacity.

**Acceptance:** no claim of one-million-visitor capacity is made until controlled load tests, provider quota review and an operational budget are complete.

## Release gate

Do not describe the product as “fully tested” based only on this document. Use `tests/ACCEPTANCE.md` and `docs/RELEASE_STATUS.md`, complete the staging checks, and fix any failed journey before enabling live payments or public launch traffic.


## 26 October 2026 addendum — Quick Reset activation and Premium clarity

These are code-backed hypotheses, not results from real people. The release tests now check that (1) a selected landing reset is not asked again in the planner, (2) the recommended first physical action transfers when the optional field is blank, (3) the first-use seal control stays hidden until there is a real move or verified challenge and all task outcomes are resolved, (4) save feedback points the visitor toward trying the move, and (5) Premium examples are explicitly illustrative and state that correlation does not prove causation. Observe actual first-move completion and return visits before calling retention improved.
