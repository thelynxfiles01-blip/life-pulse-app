> Historical audit (19 November 2026). Its parity findings were superseded by the 20 November port; consult `docs/RELEASE_STATUS.md` and the 20 November release notes for current status.

# Life Pulse — Cross-Platform Parity & Launch Audit

**Audit date:** 19 November 2026  
**Decision:** Cloudflare source is a tested release candidate, not cleared for live production. AppDeploy is a separate preview and is not yet synchronized to the Cloudflare renewal release.

## 1. Are the ZIP, website and AppDeploy the same version?

No. The ZIP contains the Cloudflare implementation (Vite/React, Pages Functions, D1, Firebase Authentication and Dodo). AppDeploy runs a separate implementation with its own deployment snapshot, backend SDK, data store and secret bindings. They share the Life Pulse product direction and overlapping UI/flows, but they are not a shared codebase or release artifact. There is no automatic migration of accounts, local browser data or Premium entitlements between them.

At this audit, AppDeploy reports snapshot `1795016793875`, status `ready`, at https://life-pulse-engine-wf8zaw.v2.appdeploy.ai/. Its secret store was empty. Its latest runtime log includes HTTP 503 for `/api/expert/pulse`: no external AI provider is configured. The backend webhook currently lists `subscription.past_due` as a revocation event, and it does not implement the Cloudflare package's distinct `payment.failed` / `payment.succeeded` attempt-state logic. The AppDeploy Premium tab does not contain the Cloudflare monthly direction review. So do not claim AppDeploy is at parity with this ZIP.

## 2. First-day paid path

The Cloudflare source has a day-one purchase route: public landing/recovery first, visible Premium pricing (`$7.99/month`, `$59.99/year`), in-app day-one decision preview, then secure checkout. Checkout requires a Firebase account and a successful local-to-account sync before checkout proceeds. The server refuses checkout unless Dodo is configured for a valid environment and at least one AI provider key is present. A signed Dodo subscription lifecycle webhook—not the checkout return URL—grants Premium. This is designed to allow a motivated first-session visitor to subscribe; it is not a conversion guarantee or an observed first-day purchase rate.

## 3. Continuity and renewal scope

The Cloudflare build provides local-first check-ins, earned XP/badges, a rolling 30-day Continuity signal, a 90-day detailed Replay, month-by-month history aggregates and account sync. Premium monthly review is a factual summary computed from actual sealed records (sealed days, planned/completed moves, Pulse movement and Balance movement). It is useful continuity scaffolding, but it is not yet a complete monthly strategic coaching workflow or evidence that a subscriber will keep paying.

Renewal recovery distinguishes payment attempts from subscription lifecycle: `payment.failed` records a billing notice without independently revoking an active subscription; `payment.succeeded` clears that notice but does not itself grant Premium; provider-verified subscription lifecycle events control activation. `subscription.past_due` access is bounded by Dodo's provider-supplied `past_due_ends_at`; without a valid future deadline, the app does not invent grace time. On-hold/cancelled/expired/failed/paused lifecycle states are handled as access restrictions, and a verified renewal/unpause restores active state.

## 4. Checks actually completed

- 67 mocked API route scenarios passed.
- Local SQLite/schema/source-invariant simulations passed.
- Continuity and Life History unit tests passed.
- 3 SEO generation tests passed.
- TypeScript/TSX syntax transpilation passed for the checked implementation files.
- `.env.example` and `.dev.vars.example` are present and checked by the release simulation.
- The ZIP uses test mode by default; no real payment should be accepted from this release configuration until staging passes and production is explicitly configured.

## 5. Still unverified / must pass before live sales

- Dependency-backed Vite production build and full semantic TypeScript checks. Dependency installation timed out in the preparation environment; the GitHub Actions workflow is included to run these after push.
- GitHub Actions green result, then Cloudflare Pages Preview build and browser smoke test.
- Real D1 creation, bindings and migrations 0001–0004 applied successfully (staging first).
- Firebase sign-up/sign-in, email/account behavior and sync tested on the deployed domain.
- Dodo test checkout and real signed webhook round-trip for activation, renewal, payment failure/recovery, past-due deadline, portal, cancellation and plan changes. Product IDs must match the exact Dodo environment and recurring prices/cadence must be checked in Dodo.
- Groq (and optional GonkaRouter) credentials, quotas and response quality checked with real API calls.
- Mobile/browser visual E2E, concurrent webhook behavior, payment double-click behavior, monitoring, spend alerts, rollback and real user research.
- A live paid cohort sufficient to calculate checkout conversion, first renewal, subsequent retention, cancellation and payment recovery.

## 6. What “10/10” would require

No honest code review can certify that first-use payment conversion, desirability, continuity or renewal is 10/10 before actual visitors use the deployed product. Instrument and evaluate the funnel: landing view → recovery/decision action → Premium view → account creation/sync → checkout start → verified paid activation → first renewal → next renewal/cancellation. Separate test-mode purchases from live money. Improve the weakest observed step; do not manufacture a conversion score.


## 20 November superseding note

This 19 November audit is historical. AppDeploy snapshot `1795069089863` now contains the payment-attempt recovery and bounded grace-period logic, Monthly Direction Review, and the corrected Dodo Payment webhook mapping from top-level `subscription_ids[]`, with ambiguous multi-subscription events failing closed. The updated Cloudflare package ports the same payment-event mapping rule while retaining its Firebase + Pages Functions + D1 architecture. The two apps remain separate implementations. AppDeploy's optional consent-based analytics and founder metrics dashboard remain outside the Cloudflare release candidate.
