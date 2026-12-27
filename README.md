# Life Pulse — Cloudflare-ready source migration

Life Pulse helps a person recover a day that no longer fits the original plan: decide what can wait, what must be protected, and the one action worth doing with the time they actually have left. A no-account, no-AI recovery decision carries a Park / Protect / Next Move brief into the planner. Real outcomes create earned progress; repeated patterns appear only when enough history exists. A person who only needs to store tasks may not need Life Pulse.

## 24 November 2026 — Quick Reset reliability and visual-first update

- Fixed the landing-to-planner handoff so it is safe under React StrictMode: reading the draft and recovery brief is repeat-safe, and session storage is cleared only after the planner has committed its initial state.
- The same-tab handoff now carries the complete Park / Protect / Do Next decision and the chosen 5 / 15 / 30 minute window, not only the task text. The planner displays that decision above the first action field.
- Reworked the first-time Quick Reset into large icon-led situation tiles, prominent numeric time choices, and three visual outcome cards. Optional customization and the AI Evidence Read are collapsed until requested. No small-print instructions are required to complete the free reset.
- Added a dedicated StrictMode handoff regression test to `npm run test:unit` and release-source assertions for the visual flow and complete transfer.
- Latest local release run: all source/schema checks passed, 81 mocked API route scenarios passed, 12 TypeScript/TSX files passed syntax transpilation, Continuity/Life History/Quick Reset handoff unit suites passed, and all 3 SEO checks passed.
- AppDeploy publication of the matching source change was attempted but blocked by the account message `FREE_DEPLOYMENT_WINDOW_EXPIRED`. The existing AppDeploy preview remains on snapshot `1795282604344`; it has not received this 24 November fix. See `docs/RELEASE_STATUS.md` for the exact boundary.

## Stack

- React + Vite frontend
- Firebase Authentication for email/password sign-up, sign-in, verification email and password recovery
- Cloudflare Pages Functions for the API
- Cloudflare D1 for user memory, paid entitlement and AI usage records
- Dodo Payments for recurring Premium subscriptions and the customer billing portal
- Groq as primary AI with optional GonkaRouter fallback; request/token use and conservative estimated exposure are metered in D1

## 20 November 2026 release update

- Optional consent-based analytics, the private `/metrics` founder dashboard, D1 migration `0005_consent_analytics.sql`, and the recorded-history-to-Deep-Expert review handoff are included. Details and privacy boundaries: `docs/RELEASE_NOTES_2026-11-20_METRICS.md`.

## What is already coded in this source package

- The AppDeploy client dependency has been removed from the frontend.
- Firebase auth client helpers and a sign-in/sign-up/reset-password modal are included.
- The Pages Function implements Firebase JWT verification, account memory sync, Premium status, Dodo checkout, Dodo customer portal sessions, webhook verification, idempotency, and AI usage quotas. Subscription recovery separates payment-attempt failures from subscription lifecycle state, maps Dodo Payment webhooks through the provider's top-level `subscription_ids[]` only when exactly one subscription is referenced and `is_multi_subscription` is false, honours Dodo's signed `past_due_ends_at`, and never grants extra grace by assumption. The Premium screen surfaces billing recovery and a monthly evidence review computed from the user's sealed history.
- The public landing/pricing page is served at `/`; the planner is served at `/app`; private founder measurement is served at `/metrics` behind a Cloudflare secret. The landing page leads with the off-track-day problem and a no-account, no-AI recovery decision: choose what derailed the day, optionally name what must not slip, select a 5 / 15 / 30 minute window, and review Park / Protect / Next Move. The full brief and proposed action travel into the planner through same-tab session storage, not URL parameters, and are consumed once. The landing page presents the four psychological drivers in sequence—pleasure/relief, status after a real completed move, hope from recorded outcomes, and protection when real history supports it. Premium is framed as Deep Expert review of today's trade-off, a testable Strategy Lab experiment, and Pattern Replay only as real history accumulates. Fresh app sessions display the transferred recovery decision above the first action input; the first-use view keeps that action primary while exposing Today / Replay / Premium navigation and the Life Score / Life Balance measurement rings from day one. Replay opens with an honest empty-state preview before history exists; account controls and deeper analytics remain deferred until they are useful. The weekly-signal footer and reflection are also hidden during this first move. Dated tasks that are still open when a new date begins move into a collapsed “Saved from an earlier plan” shelf; nothing is forced into a catch-up list, and bringing a task forward gives it a fresh pending outcome. Inside the planner, the Today page includes one adaptive-engine section that changes with Premium status and recorded sealed history. It explains today’s next move, tomorrow’s handoff and weekly Balance, and offers a clear Free/Premium comparison. Checkout returns to `/app?status=success&plan=...&tab=premium`; the redirect itself does not grant Premium.
- A D1 schema and Wrangler Pages configuration template are included. The supplied Dodo product IDs are prefilled: monthly `pdt_0NksHal3sXrCqCRxf6I4N` and annual `pdt_0NkuPkdN95tA8tTDURZEA`. Verify their prices and environment in Dodo before testing.
- Monthly and annual Premium card prices are set to $7.99/month and $59.99/year (annual price is the recommended launch default; change both the UI and Dodo product if you decide otherwise).
- The progress loop now gives +15 XP for a recorded completed move immediately, +50 XP for a challenge completed with its required timer/self-check, and +25 XP for sealing a real day. A persistent, deduplicated XP event ledger means a completed move's reward survives refreshes and day rollover even if the visitor never seals that day; day history also records the day's XP total, so no event is counted twice. XP and earned badge IDs are included in account-memory sync. Missed outcomes never remove XP. Eight behavior-based badges unlock from real recorded milestones; the progress panel shows the closest unfinished rung and exact steps remaining. Earned badges can appear on share cards.

## Important: still requires your accounts and live verification

This package is source-prepared for Cloudflare setup, not a deployed production service. You must supply your Firebase web settings, create the Cloudflare D1 database, add the Dodo API/webhook secrets and Groq/GonkaRouter API keys, replace the D1 ID and Firebase project ID placeholders, verify both Dodo prices/environment, and deploy from GitHub. The test-mode subscription/webhook/cancel flow still must be run against your Dodo account before moving to live mode.

## Local start

1. Copy `.env.example` to `.env` and fill in the Firebase web config.
2. Install dependencies with `npm install`.
3. Run `npm run dev` for the frontend. API routes require Cloudflare Pages Functions, so use `npm run build` and `npx wrangler pages dev dist` after setting up a local `.dev.vars` and D1 binding to test the full stack.

See `docs/RELEASE_NOTES_2026-11-20_DODO_PAYMENT_PAYLOAD.md` for the latest Payment webhook correction, then `docs/CLOUDFLARE_LAUNCH_CHECKLIST.md` for the correct Git integration path, exact environment variables/secrets, D1 migration order (0001–0005), staging verification, and Search Console indexing. `docs/RELEASE_NOTES_2026-11-18_RENEWAL.md` documents the payment-retry/grace-period repair and the remaining external launch gates. Do not use Cloudflare dashboard drag-and-drop for this source package: the Pages Functions under `functions/` would not be deployed. See `docs/CLOUDFLARE_DEPLOYMENT.md`, `docs/DODO_SETUP.md`, `docs/AI_TOKEN_BUDGET.md`, `docs/PRODUCT_POSITIONING.md`, `docs/POSITIONING_AND_CONVERSION.md`, `docs/COMPETITOR_AUDIT.md`, `docs/BUILD_AND_PREVIEW_GATE.md`, and `tests/20_SKEPTICAL_VIEWER_SIMULATIONS.md` before production use.

## Simulation and release gates

- Run `npm run test:release` for the local SQLite migration/source-invariant checks and mocked API route simulations. The route harness uses signed test JWTs, an in-memory D1 test double, and mocked provider/Dodo responses; it does not contact real services.
- Run `npm run typecheck` and `npm run typecheck:cloudflare` after installing dependencies. A strict Cloudflare backend check against temporary local type stubs passed in the preparation environment, but that is not the same as a full check against installed Cloudflare types.
- Use `tests/USER_JOURNEY_SIMULATIONS.md` for the persona, billing, quota and abuse scenarios and `tests/ACCEPTANCE.md` for the release checklist.
- Read `docs/RELEASE_STATUS.md` before deploying. Do not treat simulated tests as proof of working live Firebase, Dodo, D1, provider, browser, load, or production behavior.

In the 20 November 2026 final preparation run, all local SQLite/source-invariant checks passed; 81 mocked API-route scenarios passed; the 11-file TypeScript/TSX syntax sweep reported zero syntax diagnostics; the Continuity and Life History unit tests passed; and all 3 SEO-generation scenarios passed. The 0005 analytics migration, consent-based funnel measurement, opt-out deletion and private `/metrics` dashboard are included. No live Cloudflare, Firebase, Dodo or AI-provider run is claimed. Immediate XP rewards, eight behavior-based milestones and next-rung progression are source-checked; a peer leaderboard is not implemented because there is no verified opt-in friend cohort yet. The latest `npm install` attempt timed out, so dependencies were unavailable: the production build and full semantic TypeScript checks remain unverified. `.github/workflows/verify.yml` runs dependency installation, the Vite build, both TypeScript checks and release tests on GitHub Actions. AppDeploy snapshot `1795282604344` is separately deployed and Ready with zero reported frontend, network and backend errors; its secret store is empty, so its AI and Dodo integrations are not live-verified. No Cloudflare Pages preview has been created and no GitHub repository is connected from this session.

## Scale and product claims

This repo is designed to keep normal task interaction local-first and use remote sync for account backup, while the API handles premium, AI usage and billing. It is **not** validated for one million simultaneous or daily active users. On Cloudflare Free, Workers have a 100,000-request/day limit and D1 Free has daily row-read/write/storage limits; Firebase Authentication and the AI provider also have plan-specific quotas. Plan paid capacity, load testing, observability, abuse protection and a migration strategy before a large launch. AI is an external metered service; it will not serve unlimited requests for free.

The source contains a price/product mapping, not proof of live Dodo configuration. This package has not been built with installed dependencies or deployed from this environment; complete the release checklist below first.

## SEO and search indexing

The build runs `scripts/generate-seo.mjs` after Vite. When `SITE_URL` is configured and `NOINDEX` is false it emits a homepage sitemap, `/robots.txt`, and absolute canonical/Open Graph URLs. Without a public origin the build deliberately stays `noindex` and skips sitemap generation; this avoids indexing an unconfigured preview. On Cloudflare Pages, set the Production build variables `SITE_URL` and `NOINDEX=false`, keep Preview `NOINDEX=true`, and submit `/sitemap.xml` in Google Search Console after HTTPS works. Indexing and traffic are not guaranteed.

## AI providers

Groq is the primary provider. GonkaRouter is used only if Groq returns a retryable temporary error/rate limit, or if Groq is not configured. Configure `GROQ_API_KEY` and optionally `GONKAROUTER_API_KEY` as Cloudflare secrets; never commit keys. The Gonka fallback consumes account credit and is not permanently free. With no Gonka key, temporary Groq failures result in AI pausing safely until Groq is available again.

## Product-risk review

The product thesis is now **recover what matters when the day goes off track** rather than “yet another planner.” `docs/PRODUCT_POSITIONING.md` and `docs/POSITIONING_AND_CONVERSION.md` document the four-motivation message architecture, product loop and measurement plan. `docs/COMPETITOR_AUDIT.md` compares official competitor capabilities and trade-offs; `tests/20_SKEPTICAL_VIEWER_SIMULATIONS.md` records 20 modeled skeptical visitors and user states with corresponding product acceptance rules. These are hypotheses, not real interviews or conversion evidence. Public copy must not promise guaranteed outcomes or $100k MRR.


## Current release focus

This source includes the pleasure-first Pulse Moment, planner-first Today experience, fair rolling Continuity Score, and monthly Life History archive. Today keeps planning immediately available; completed moves and XP come from genuine task outcomes, not self-reported wins. See `docs/RELEASE_NOTES_2026-11-17.md` and `docs/SOURCE_PARITY_AUDIT_2026-11-17.md` for historical scope, test results and remaining staging blockers.


## 20 November toolchain and parity update

The current Cloudflare source includes the recovery flows, a real-history Monthly Direction Review with lane distribution, consent-based pseudonymous funnel measurement and a private `/metrics` founder report. Legacy daily check-in records remain compatible with account sync. Renewal handling distinguishes payment attempts from subscription lifecycle events and fails closed when Dodo subscription references are malformed, multiple, or contradictory.

The build toolchain uses Vite 8.3.8, `@vitejs/plugin-react` 6.3.0, React 19.3.1, current Cloudflare Workers types and Wrangler 4.166.0. Build and type-check must be completed by the included GitHub Actions workflow after the project dependencies are installed; this archive does not claim a dependency-backed build succeeded in the preparation environment.


## 21 November 2026 — Shorter first-visit path and CI lockfile

The landing page now prioritizes a concrete recovery promise, a relief-first Pulse Moment, a useful no-account Quick Reset, and a visible day-one Premium decision-support route. The optional product loop is collapsed until requested; the public landing omits illustrative customer statistics and keeps four practical FAQs. This is a source-level conversion hypothesis, not measured conversion proof.

The GitHub Actions release workflow creates `package-lock.json` during the first successful push, uploads it with the build artifact and commits it to the same branch. Later runs use `npm ci`. Pull-request runs verify but do not commit generated files.


Latest handoff correction: see `docs/RELEASE_NOTES_2026-11-25_CLOUDFLARE_HANDOFF.md` and `docs/RELEASE_STATUS.md` for the 25 November deployment prerequisites and exact verification boundary.
