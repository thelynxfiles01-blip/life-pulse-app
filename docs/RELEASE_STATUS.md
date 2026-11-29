# Life Pulse — Release Readiness Ledger

**Status: release candidate only — not approved for public production launch.**

Last updated: 25 November 2026. This file records what was actually checked in the updated Cloudflare source package. It separates automated local checks from account setup and production verification.


## Cloudflare handoff checkpoint — 25 November 2026

- **Preview versus production:** AppDeploy remains a separate UI preview. The Cloudflare source must be deployed through GitHub Pages integration so the Vite build and `functions/` routes are both published. A dashboard drag-and-drop upload of the source ZIP is not the correct deployment path.
- **Packaging correction:** corrected the monthly Dodo product ID in the source, setup instructions and regression assertion to the complete identifier supplied for Life Pulse: `pdt_0NksHal3sXrCqCRxf6I4N`. This is a source consistency fix; its $7.99 recurring price and test/live environment still require confirmation inside Dodo.
- **Local release simulation:** `npm run test:release` passed on 25 November, including all current source/schema checks, 81 mocked route scenarios, handoff regression tests and 3 SEO tests. This is not a dependency-backed Vite build or a live Cloudflare deployment.
- **Repository and Cloudflare connection:** the currently connected GitHub account exposes no Life Pulse repository. No Cloudflare account connection is available in this session. The package is therefore not yet pushed to GitHub and no Cloudflare Pages deployment has been created.
- **Required before a staging Pages deploy:** create/connect a private GitHub repository; supply the Production and Preview D1 database IDs and matching Firebase project configuration; replace the Preview Dodo test product placeholders; add Dodo test API/webhook secrets and a Groq key directly in Cloudflare Pages secrets; then pass GitHub Actions and the staging D1 migration/smoke-test gates. Keep preview on test mode and noindex. Do not point production traffic or live Dodo payments at this candidate before staging passes.

## Current verification checkpoint — 24 November 2026

- **Cloudflare source package:** the landing-to-planner session-storage handoff is now repeat-safe under React StrictMode. Pure readers do not delete state during lazy initialization; a separate post-mount effect clears the same-tab storage only after the planner captures the draft and full recovery brief. The visitor's Park / Protect / Do Next decision and selected time window are shown in the first-use planner before the task is saved.
- **First-use experience:** the Quick Reset choice stage uses four large icon-led tiles, a large 5 / 15 / 30 minute selector, and a visual three-card result. Optional custom text, the seven-day explanation and AI Evidence Read are progressively disclosed instead of being presented as a wall of small text.
- **Local verification:** `npm run test:release` passed on 24 November: all migration/schema/source-invariant checks, **81 mocked API-route scenarios**, **12-file TypeScript/TSX syntax sweep**, Continuity and Life History tests, the new StrictMode handoff regression test, and all 3 SEO generation tests. These are repository-local checks and mocked routes, not a Vite production build or browser/payment integration tests.
- **Build and type gates:** dependency-backed Vite production build and complete cross-file TypeScript checks remain unverified because dependencies have not been successfully installed in this environment. GitHub Actions remains the required build gate after upload.
- **AppDeploy publication blocker:** an update was submitted for app `life-pulse-engine-wf8zaw`, but AppDeploy rejected deployment with `FREE_DEPLOYMENT_WINDOW_EXPIRED` and stated that the Free deployment window ended on 27 July 2026. The last successfully deployed preview remains snapshot `1795282604344` (Ready, last QA: zero frontend/network/backend errors). It has **not** received the 24 November handoff fix or visual-first Quick Reset redesign. The corresponding AppDeploy source change is therefore not live/published yet; publication requires AppDeploy deploy access to be restored.
- **Live integrations and commercial validation:** no real Cloudflare Pages preview, D1 migration, Firebase sign-up/sync, Dodo test payment/webhook/portal/cancellation, real Groq/Gonka request, browser E2E, load test, paid conversion or renewal cohort is claimed. Do not enable live customer payments until those account-level gates pass.

## Current verification checkpoint — 21 November 2026

- **AppDeploy:** snapshot `1795282604344` is deployed and Ready. The landing now uses the concise off-track-day proposition, keeps the Pulse Moment and free recovery path first, exposes a Premium link in the hero, collapses the longer four-step explanation and illustrative Premium example, and reduces the FAQ from seven questions to five. Latest AppDeploy QA reported zero frontend, network and backend errors. Its secret store remains empty, so live AI and Dodo integration are not verified.
- **Cloudflare landing:** the matching concise visitor path is in `src/LandingPage.tsx`; the source-invariant checks now also verify the icon imports and the first-screen Premium route, collapsed explanation and sample-free public copy.
- **Local verification:** `npm run test:release` passed after the landing rewrite: source/schema checks, 81 mocked API route scenarios, 11-file TS/TSX syntax sweep, Continuity and Life History unit tests, and three SEO scenarios. These are local simulations and syntax checks, not a Vite bundle, browser E2E or live provider test.
- **Dependency reproducibility:** `.github/workflows/verify.yml` now generates and commits the lockfile after the first successful push; later runs use `npm ci`. The current archive still has no committed lockfile because the local registry timed out. The GitHub-hosted build and semantic type-check have not run yet.
- **Still not production-cleared:** no connected GitHub repository, green GitHub workflow, Cloudflare Pages Preview, real D1 migrations, Firebase sign-up/sync, Dodo test checkout/webhook/portal/cancellation, or live Groq/Gonka request has been verified in this session.
- **Commercial quality:** the landing redesign reduces reading and makes the paid value easier to reach, but desirability, paid conversion, D1/D7 retention and renewals cannot be certified without real visitor and subscriber behaviour. The $100k target is an ambition—not a guaranteed outcome or a measured forecast.

## Historical cross-platform release state — 20 November 2026 (superseded by the 21 November checkpoint above)

- **AppDeploy:** at that 20 November checkpoint, snapshot `1795205520158` was the attempted release. It contains renewal/payment separation, bounded past-due grace, the Monthly Direction Review handoff, opt-in pseudonymous analytics/founder metrics and strict Dodo top-level `subscription_ids[]` mapping. Deployment status must be read from the latest AppDeploy status before treating this build as Ready.
- **Cloudflare source:** the November 20 package is the Firebase + D1 + Pages Functions implementation; it is not an AppDeploy export. It now includes the same user-facing Pulse Moment, four-path daily check-in, Monthly Direction Review handoff, consent-based measurement, private noindex `/metrics` dashboard, renewal recovery and malformed multi-subscription fail-closed behavior.
- **Local verification at that historical checkpoint:** 80 mocked API route scenarios, SQLite migration/source invariants, continuity/Life History unit tests, TypeScript/TSX syntax sweep and three SEO generation scenarios passed. The 21 November checkpoint above supersedes this count with 81 route scenarios. These are local simulations and syntax checks—not real payment, browser, production or type guarantees.
- **Build/type gate:** `npm install --no-audit --no-fund --fetch-retries=0 --fetch-timeout=30000` timed out in this preparation environment. Vite production build and strict semantic TypeScript checks are therefore unverified here. The GitHub Actions workflow is configured to run install, build, both strict type-checks, source/route/unit/SEO tests after the package is pushed.
- **Live integration gate:** no GitHub repository was accessible in the connected GitHub account; no Cloudflare Pages staging deployment, real D1 migration, Firebase auth/sync, Dodo test checkout/webhook/portal, Groq/Gonka request or mobile-browser E2E has been performed. AppDeploy's secret store was empty at the last check. Do not accept live payments until these gates pass.
- **10/10 verdict:** not certified. Product quality is a continuous engineering target; real desirability, first-payment conversion and renewal performance can only be judged using actual visitors and paying cohorts. The founder metrics dashboard is now included specifically to measure those outcomes rather than invent them.

See `docs/RELEASE_NOTES_2026-11-20_METRICS.md` and `docs/RELEASE_NOTES_2026-11-20_DODO_PAYMENT_PAYLOAD.md` for the latest source-level changes.

## Cloudflare candidate verification — renewal recovery update, 18 November 2026

- Paid checkout now fails closed when neither Groq nor GonkaRouter is configured. This prevents a new subscriber from being charged while the core Premium Deep Expert service is unavailable.
- Added `.env.example` and `.dev.vars.example`; the release simulation now verifies both setup templates exist and match the documented workflow.

- The current release ZIP adds `migrations/0004_subscription_renewal_recovery.sql` and separates payment-attempt state from subscription lifecycle state. A failed payment alone no longer deactivates an active Premium subscription.
- Dodo `subscription.past_due` retains access only to the exact provider-supplied `past_due_ends_at`. No future deadline means no added grace. An expired deadline is enforced by the Premium status, Deep Expert and AI-usage checks even before a delayed `subscription.on_hold` event arrives.
- Verified `subscription.renewed`, `subscription.active` and `subscription.unpaused` restore active billing state. Stale payment-failure webhooks cannot overwrite a newer lifecycle renewal.
- The Premium UI includes payment recovery through the secure Dodo customer portal and a monthly direction review computed from actual sealed-history records. An empty history is shown as empty, not backfilled with invented activity.
- `npm run test:routes`: **67 mocked route scenarios passed at the 18 November checkpoint** in this package, including failed charge, successful charge, stale payment delivery, grace-period access/expiry and renewal recovery.
- Full source/schema checks, continuity/Life History unit suites, and SEO checks pass. TypeScript/TSX syntax transpilation reports zero syntax errors across 9 application and Cloudflare Function source files. The dependency-backed Vite build and semantic TypeScript checks remain unverified because dependency installation could not complete in this preparation environment. Real D1 migrations, Firebase identity, Dodo checkout/webhook retries, provider APIs, visual mobile browser QA and Cloudflare deployment remain account-level launch gates.
- This is a **release candidate, not proof of live revenue readiness**. API keys alone are not enough: database bindings/IDs, migrations, Firebase build configuration, matching Dodo products and webhook subscriptions, build settings and test-mode round-trips are required.

## Sharing, returning-visitor and day-one Decision Room update — 18 November 2026

- Share image creation is now accompanied by a visible `/app` planner address on the image, a clickable `/app` URL in the native share metadata, and the same destination in the invitation text. When image sharing is unsupported, the text share/clipboard fallback retains the URL.
- The first no-account landing recovery records a completion timestamp locally. Returning visitors see a compact return card rather than the full recovery exercise and the four-step walkthrough is collapsed by default. The walkthrough can be reopened or deliberately restarted.
- Landing recovery completion is included in Firebase-authenticated account memory sync through the existing Cloudflare D1 `user_state` record, so the completed-first-visit state can follow a visitor to a second device after they sign in and sync. The landing flow still works without sign-in and remains local-first.
- A free Decision Room is available on the Premium screen before checkout. It explicitly contrasts the concise Free Evidence Read with the richer Premium Deep Expert decision review. Landing and in-app Expert requests support bounded multi-turn context; Premium Deep Expert may use up to 30 recent sealed days. The share and conversational journeys are source-updated but still require a built/browser acceptance run.
- **Storage decision:** do not make each customer provision a Google Cloud project. Firebase Authentication remains the identity/sign-in layer; Cloudflare D1 remains the synced state store. Google Cloud Storage's Always Free allowance is regional and is not a 300 MB per-user storage entitlement. A customer-owned Drive backup can be explored later as an optional export/backup, not a sign-up requirement.
- This ZIP remains a release candidate until dependency-backed build/type checks, real Firebase/D1/Dodo/provider configuration, 320px/mobile browser E2E, share-target testing and CI pass. AppDeploy's QA status does not certify the separate Cloudflare build.

## First-session desirability and continuity reconciliation — 17 November 2026

- AppDeploy preview is on snapshot `1795016793875` and reports `ready`. Its latest QA screenshot snapshot shows no frontend/network errors, but a later request log records a 503 because no external AI provider is configured. The AppDeploy source has not yet received this Cloudflare package’s renewal recovery changes.
- Cloudflare source now includes the pleasure-first landing and first-use Pulse Moment, replay, four connected daily paths, persistent landing recovery choices, and syncable daily check-ins.
- Both builds use fair rolling Continuity scoring: unique recorded days (65%), active weeks (25%), and recovery (10%). No-gap consistency receives full recovery credit; recorded-day/week display values are capped.
- Both builds retain monthly Life History aggregates separately from the 90-day detailed Replay and include the archive in account sync. Earlier detailed history that had already aged out cannot be reconstructed retroactively.
- Continuity and Life History unit tests, source/release simulations, all 50 mocked route scenarios, and SEO tests pass. TypeScript/JSX syntax transpilation passes for the changed Cloudflare source files.
- A dependency-backed Cloudflare build/type-check is still not verified because `npm install` timed out and Vite was unavailable. The real Cloudflare staging preview, live provider/payment integrations and browser E2E flows remain outstanding.
- AppDeploy's optional pseudonymous analytics consent and private Metrics Dashboard are still AppDeploy-only; they are operator tools, not user-facing planner features. Do not claim total operator-tool parity until ported.
- Desirability 10/10 and durable paid retention have not been proven by real visitor or subscription cohort data. The source changes target those outcomes but do not make the scores empirically true.

See `docs/SOURCE_PARITY_AUDIT_2026-11-17.md` and `docs/RELEASE_NOTES_2026-11-17.md` for the exact parity boundary and test details.

## Recovery-first product update — 5 November 2026

- Narrowed the core job from general life-management to: **when the day goes off track, recover what still matters**. The landing hero and first CTA now say this directly.
- The no-account, no-AI recovery interaction asks what derailed the plan, optionally captures the outcome that must not slip, and lets the visitor choose 5, 15 or 30 minutes. It displays a Park / Protect / Next Move decision rather than a generic motivational paragraph.
- The visitor's recovery decision and suggested action are transferred to `/app` through same-tab session storage. The planner consumes both once and displays the decision above the first action input. Private task text is not placed in query parameters or analytics.
- Reordered the four motivation messages to **pleasure / relief → status after a real completed move → hope from honest outcomes → protection when history supports it**. XP is still earned only for real completed actions, not taps or plans.
- Reframed Premium as a day-one Deep Expert review of the real trade-off, Strategy Lab as a testable follow-up, and Pattern Replay as an evidence-dependent longer-term feature. The Deep Expert system prompt now requests Park / Protect / Next Move reasoning and prohibits invented deadlines, consequences or personal patterns.
- Updated SEO title/description, Cloudflare handoff notes and the source acceptance checks to match the recovery-first product job.
- Local source/schema checks now pass 92 invariants; 50 mocked API route scenarios and 3 SEO generation scenarios pass. TypeScript syntax transpilation reported zero syntax diagnostics across 6 implementation files.
- `npm install` timed out in this preparation environment. A dependency-backed Vite build and full semantic TypeScript checks therefore remain **unverified**. The real Firebase, D1, Dodo, Groq, Cloudflare Pages and mobile-browser paths have not been exercised here. Keep this a release candidate until the GitHub Actions workflow and Cloudflare Preview gates pass.

## Latest hosted-preview fixes mirrored into the Cloudflare candidate — 26 October 2026

- Quick Reset now presents a concrete Park / Keep in Focus / Start in Five Minutes plan and carries the suggested first action into the planner when the optional text field is left blank.
- When a visitor has already selected a reset on the landing page, the planner skips the repeated intent chooser. The planner labels the handoff state and encourages the visitor to try the move rather than continue planning.
- The first-use seal control stays hidden until there is a real move or a verified challenge and no unresolved task outcomes. The first-use CTA reads “Use this move”; saving a move explains what to do next.
- Landing and in-app Premium examples show evidence, a cautious interpretation, and a next-week experiment. Both are explicitly labelled as example data, not a real user; they state that correlation does not prove cause.
- Added regression assertions for these behaviours. The candidate is still not approved for production until the unchecked build, browser, auth, payment, provider, database and load gates pass.

## Reward and near-peer progression update — 31 October 2026

- A recorded completed move now awards +15 XP immediately. A daily challenge completed with its required timer/self-check awards +50 XP. Sealing a real day adds +25 XP.
- XP is held in a persistent event ledger and synchronously credited by unique task ID, challenge/day key and seal date. Rewards survive refresh and rollover even when a visitor does not seal a day; sealed-day history records the day XP total without awarding it again. Older history is migrated with its previous XP calculation for compatibility. The ledger and badge IDs are included in account memory sync.
- Honest missed outcomes never subtract XP. Rewards are tied to recorded outcomes, not simply opening the app.
- Added eight behavior-based badges: First Move, Three Wins, First Seal, Challenge Finisher, Rhythm Builder, Wide-Life Week, Seven Seals and Thirty-Day Memory. Criteria are visible in the source and achievement unlocks are persisted and celebrated.
- The progress panel now selects the closest unfinished milestone first and shows its real numerator/target plus exact steps remaining, prioritizing the smallest unfinished gap. The earned badge shelf and shareable earned achievement markers provide visible, portable status without inventing peer rankings or participant counts.
- A real peer comparison is deliberately not claimed: the app does not yet have an opt-in friend cohort with comparable activity records. A small-circle competition feature requires authenticated group membership, consent, privacy controls and actual shared results before it can be enabled.
- Added source regression checks and acceptance criteria for instant XP, no duplicate XP, non-punitive misses, earned-only badges, next-rung proximity and honest social sharing.

## Conversion and positioning update — 24 October 2026

- Landing page restructured to lead with immediate relief and a credible long-term outcome: “Feel lighter now. Make progress that survives real life.”
- Monthly Premium price is visible in the sticky navigation and hero action; annual price is explicit in the Free/Premium comparison.
- Added four customer-motivation benefit cards: immediate relief, hope with a practical path, identity/visible progress, and awareness of life-area drift. These are messaging hypotheses, not claims of proven conversion impact.
- Clarified the ongoing loop: reset → record → notice patterns only when evidence exists → adapt.
- Updated first-use, Home and Premium-screen copy to make the recurring value and $7.99/month tier easier to discover.
- Fixed an Expert-button runtime fault: React click events were being passed into a string-question handler; click handlers now call it without an event, the handler validates question type, and non-string provider advice falls back safely. Added source regression checks.
- Added `.github/workflows/verify.yml` to run a dependency-backed production build, both TypeScript checks, and release tests on GitHub Actions. Added `docs/BUILD_AND_PREVIEW_GATE.md` with the real preview smoke-test path.
- Added `docs/POSITIONING_AND_CONVERSION.md` with the funnel, measurement plan and revenue-math caution.
- Automated checks now cover 83 source/schema invariants, 50 mocked API route scenarios and 3 SEO-generation scenarios. Full production build and real browser/provider testing remain unverified.

## Architecture boundary

- **AppDeploy preview:** `https://life-pulse-engine-wf8zaw.v2.appdeploy.ai/` (latest snapshot `1795016793875`, status ready). This is a separate preview/runtime; its clean deployment status does not validate this Cloudflare ZIP, Firebase/D1/Dodo integrations, or this recovery-first source package. This is a user-facing UI/workflow preview using AppDeploy's own runtime, auth, and storage; it is not the Cloudflare deployment and does not validate Firebase/D1/Dodo production integrations.
- **Cloudflare ZIP:** this repository uses React/Vite, Firebase Authentication, Cloudflare Pages Functions, D1, Dodo Payments, Groq primary, and optional GonkaRouter fallback. Its public marketing page is `/`; the planner is `/app`.
- **Cloudflare preview:** not yet created from this package. The connected GitHub account currently exposes no repositories in this session, and the package has not been pushed to a repo connected to the owner's Cloudflare account. See `docs/BUILD_AND_PREVIEW_GATE.md` for the required GitHub Actions and Pages preview gate.
- There is no automatic migration of account memory or Premium entitlements between AppDeploy storage and Cloudflare D1. Treat those as distinct environments until a deliberate migration is built and verified.

## Checks completed in this preparation environment

- Latest candidate run on 5 November after the recovery-first update: `python tests/simulate_release.py` passed all 92 source/schema checks; `node tests/simulate_routes.cjs` passed all 50 mocked route scenarios; `node tests/test_seo.mjs` passed all 3 SEO scenarios; Python compile and Node syntax checks for the harnesses passed.
- Archive integrity and source structure checked.
- 92 SQLite/source-invariant simulations passed, including the Park / Protect / Next Move recovery flow, selected time window, privacy-aware same-tab handoff, first-use decision display, psychological message sequence, D1 migrations, entitlement isolation, event-ordering and duplicate-webhook logic, daily/monthly AI reservations, body bounds, Premium gate, URL cleanup, optional attendance, optional archived tasks after missed days, score semantics, and weekly Balance semantics.
- 50 route simulations passed using a D1 test double, signed test Firebase token, and mocked Dodo/provider HTTP responses. Scenarios include invalid signature rejection, checkout-return not granting access, an asserted checkout success URL under `/app` with the Premium tab selected, configured-product mapping, duplicate webhook delivery, current-vs-old subscription cancellation, delayed old activation, unknown-product plan change, missing-product resurrection denial, past-due/unpaid/suspended status, Free-user Deep Expert denial, oversized prompts, guest/free/Premium request limits, provider fallback, and budget denial.
- A TypeScript syntax transpile reported zero syntax diagnostics across 6 `.ts`/`.tsx` implementation files (excluding declaration files) after the recovery-first, Premium-prompt and XP-ledger changes. This is a syntax check, not a complete dependency-backed compile.
- Strict checking of the Cloudflare API source passed against temporary local D1/PagesFunction type stubs. The official project typecheck against `@cloudflare/workers-types` remains unverified because dependencies are not installed; dependency installation timed out.
- Static scan confirmed frontend code does not include provider or Dodo secret values.

## Checks not completed / not claimed

- `npm install` timed out again in the preparation environment; Vite, React and project type packages are not installed locally. `npm run build` then failed with `vite: not found`. A dependency-backed production build and full semantic project type-check are **not verified**. The global TypeScript CLI reported missing project dependencies, so its full type-check output is not treated as a project failure or a successful check. `.github/workflows/verify.yml` makes GitHub Actions perform the actual dependency-backed checks after the source is pushed; the workflow has not run in this session.
- No live Firebase Authentication sign-up/sign-in/verification/password-reset test.
- No deployed D1 migration test against the real Cloudflare database.
- No real Dodo test checkout, signature verification using the configured Dodo secret, subscription activation, customer portal, renewal, cancellation, refund, or dispute test. Source and mocked route tests verify the success return routes to `/app?status=success&plan=...&tab=premium`; the real hosted checkout round-trip is still unverified.
- No Groq/GonkaRouter live API test with the user's own provider account or account-specific quota.
- No real 320px/mobile-browser visual regression test, concurrent webhook race test, rate/load test, penetration test, or high-volume traffic test. Sequential simulations include out-of-order event payloads but do not simulate truly simultaneous D1 commits.
- The new recovery brief and task are passed between pages through session storage, not URL query parameters; source-level checks confirm the handoff contract, but no full browser test has yet confirmed the data survives real navigation across supported mobile browsers.
- The first-use header hides primary navigation and account/sign-in controls, while showing a more legible `Premium · $7.99/month · See the deeper layer` option beneath the first action; the weekly signal footer and reflection remain hidden until the visitor skips the reset; this is source-checked, but cold-user comprehension and conversion still require observed testing. Dated tasks left open across days are moved to a collapsed saved tray rather than silently shown as today’s tasks. Only reliably dated tasks strictly older than today are moved; future-dated or legacy tasks with an invalid/missing timestamp remain active to avoid accidental data loss. Restoring an archived task creates a new pending task ID and never reuses an earlier outcome.
- The route simulation harness is sequential; it is not a proof of correctness under concurrency.
- The conversion funnel is not yet backed by deployed, event-level analytics. The preview checklist requires recording real visitor, Quick Reset, account, first-outcome, Premium checkout, webhook-confirmed subscriber, and return-visit numbers before using conversion rates as evidence.

## Must pass before production

1. Install dependencies successfully, run `npm run build`, `npm run typecheck`, and `npm run typecheck:cloudflare`; fix every error.
2. Create D1 in the intended Cloudflare account, replace the database ID and Firebase project ID placeholders, apply migrations to the **preview/staging database first**, and run the same migration against production only after review.
3. Configure Firebase web settings and authorized domains; verify authentication, token expiry, sign-out, password recovery, cross-device sync, and error recovery.
4. Configure Dodo **test mode**, matching test product IDs and keys; exercise monthly and annual checkout, signed lifecycle webhooks, delayed/duplicate events, unknown product, missing subscription ID, payment-only success event, past-due/failed/cancelled status, old-subscription cancellation, billing portal, and Premium status refresh. Keep live mode off until these pass.
5. Test AI with the actual intended provider keys. Keep `GONKAROUTER_API_KEY` absent unless fallback spending is explicitly accepted. Verify provider-specific limits in the provider dashboards and compare usage to D1's estimate.
6. Run visual tests on 320px, 360px, 375px, 390px, tablet and desktop. Check onboarding comprehension, no horizontal overflow, every button, seal guard, score persistence, local-first behavior, account sync, locked Premium areas, and low/empty/error states.
7. Perform concurrency tests for simultaneous AI requests, duplicate webhook delivery, repeated checkout clicks and plan transitions. Perform controlled load/abuse tests before scaling. App-side quotas reduce risk but do not replace provider billing alerts or Cloudflare quotas.
8. Set monitoring, provider spending alerts (where supported), rollback plan and service-limit messages. Do not publish a promise of unlimited/free AI or one-million-user capacity on free tiers.

## Deployment-platform limits that affect the launch target

Current official Cloudflare documentation lists Workers Free at **100,000 requests per day**. Cloudflare D1 Free lists **5 million rows read/day, 100,000 rows written/day, 500 MB per database and 5 GB total storage per account**; since 1 September 2026, D1 Free daily row quotas are enforced and queries fail until reset when exceeded. These are account-plan ceilings, not a capacity test or guarantee. See https://developers.cloudflare.com/workers/platform/limits/ and https://developers.cloudflare.com/d1/platform/pricing/.

The current published Groq free-tier table lists `openai/gpt-oss-20b` with **30 requests/minute, 1,000 requests/day, 8,000 tokens/minute and 200,000 tokens/day**; limits apply at the organization level and may depend on the selected plan. Verify actual limits in the owner's console before enabling it. See https://console.groq.com/docs/rate-limits. The app's lower internal monthly/daily caps should be understood as an intentional product restriction, not a replacement for provider quotas.

A traffic target of 50,000–1,000,000 **site visits** is not the same as video views. The free Cloudflare ceilings are not designed to promise that one million visitors can all use authenticated sync and AI without quota errors. For larger spikes, measure traffic first and deliberately upgrade or degrade optional API usage safely rather than silently enabling paid providers.

## AI cost and provider fail-safe policy

- AI calls are bounded by per-subject daily request/token limits, a global monthly request cap, request-body size checks, and a conservative estimated paid-provider budget.
- Every AI request reserves and commits a conservative paid-rate estimate even if the owner expects the provider key to be on a free tier. This reduces the risk that a mistaken assumption about provider billing silently bypasses the app budget, but can pause AI before a true provider invoice reaches that estimate. A free provider quota is not guaranteed capacity.
- If a paid fallback is configured, reserve an estimated cost before provider use. The estimate may differ from the provider invoice. For the strictest no-paid-fallback behavior, leave GonkaRouter's key unset; AI then pauses on Groq outages/rate limits while deterministic planning continues.
- These are application guardrails, not provider-side hard billing caps.

## Revenue expectations: calculation, not forecast

At $7.99 per monthly subscriber, $60,000 MRR requires about **7,510 active monthly subscribers**, and $100,000 MRR requires about **12,516**. If all are monthly subscriptions, that would require about 15.0% and 25.0% conversion from 50,000 actual website visitors, or 0.75% and 1.25% from 1,000,000 actual website visitors. Video views are not website visits; click-through and visitor-to-paid conversion happen in separate steps.

At $59.99/year, the monthly recurring-revenue equivalent is about $5.00 per subscriber, so the subscriber counts needed are higher (about 12,003 annual subscribers for $60k MRR-equivalent and 20,004 for $100k). Annual cash collection is not the same thing as MRR. These calculations exclude fees, taxes, refunds, failed payments, churn, annual-vs-monthly mix, and operating costs. Neither traffic nor revenue is guaranteed.


## 2026-10-26 follow-up: Cloudflare and SEO preparation

- Added a separate `[env.preview]` Wrangler configuration using `life-pulse-staging`, a staging Firebase project ID and explicitly test-mode Dodo product placeholders. Preview and production D1 must not share a database.
- Added `scripts/generate-seo.mjs`: production builds create `robots.txt`, a homepage-only `sitemap.xml`, absolute canonical metadata and Open Graph URL when `SITE_URL` is configured and `NOINDEX` is false. Builds without an explicit site origin default to noindex and do not publish a sitemap; Preview should be configured with `NOINDEX=true`.
- Added a route-level `noindex,nofollow` directive for `/app`; the public landing page remains the only initial sitemap URL.
- Added basic static response headers through `public/_headers`. These headers still need verification against deployed behavior.
- Added automated SEO generator tests for production origin, missing origin and preview noindex behavior; all three pass.
- Added `docs/CLOUDFLARE_LAUNCH_CHECKLIST.md` with GitHub→Pages path, exact variable/secret names, Firebase, D1, Dodo test mode, staging smoke tests and Search Console steps.
- **Critical deployment clarification:** this source ZIP must go into a GitHub repository connected to Cloudflare Pages via Git integration, or be deployed with Wrangler. Cloudflare dashboard drag-and-drop does not compile this project's `functions/` folder, so the ZIP must not be dragged into Direct Upload if API routes are required.
- Validation: `python tests/simulate_release.py` passed 72 checks; `node tests/simulate_routes.cjs` passed 50 mocked route scenarios; `node tests/test_seo.mjs` passed all 3 SEO scenarios. `wrangler.toml` also parses and keeps Preview isolated from Production D1. ZIP integrity checks are run before delivery.
- `npm install` still times out in this preparation environment. Therefore, the Vite production build and full dependency-backed type-checks remain blocked/unverified here. The included GitHub Actions workflow is configured to run them once the source is pushed to GitHub. The first successful CI run must produce a `package-lock.json` artifact; commit that lockfile for reproducible future deployments.
- No live Cloudflare account, custom domain, D1 database, Firebase project, Dodo test checkout/webhook, AI key, Search Console, real mobile browser, or load test was configured in this session. Do not treat the ZIP as production verified until the launch checklist passes.


## 2026-10-31 reward-loop refinement

- The next milestone is now selected by smallest remaining step count, and the progress card displays the exact steps remaining instead of a vague 'in reach' label.
- XP is held in a local event ledger and synchronously written for each task, verified challenge and day-seal reward. Reward keys prevent duplicate credit, and unsealed rewards survive refresh and date rollover. XP ledger and badge IDs travel with account-memory sync.
- Wide-Life Week copy now matches its calculation, which includes recent sealed history and today's recorded wins.
- This is near-peer-style achievable progression, not a live peer leaderboard; no comparative claims are shown until an opt-in cohort with real comparable data exists.
- Regression harnesses at the badge-refinement milestone: 84 source/schema checks, 50 mocked route scenarios and 3 SEO-generation scenarios passed. The subsequent persistent XP-ledger revision is tested separately in the latest 89-check run.

## 17 November 2026 source parity audit

- Historical checkpoint only: AppDeploy and Cloudflare were inspected as separate source trees. The Cloudflare source is still the production-source base for Firebase + Pages Functions + D1 + Dodo + Groq/Gonka; AppDeploy files cannot be copied wholesale because its runtime, auth and backend differ.
- At that checkpoint, the AppDeploy build had consent-based funnel analytics and a metrics dashboard that were not yet ported. Those gaps were closed in the 20 November Cloudflare update below; the current source-parity state is recorded at the end of this file.
- See `docs/SOURCE_PARITY_AUDIT_2026-11-17.md` for the historical comparison and the reason the two backend implementations must remain separate.
- The continuity metric display now caps credited days/weeks at the score denominators while showing actual 30-day counts separately.


## Historical cross-platform parity checkpoint — 19 November 2026 (superseded by 20 November update)

- This Cloudflare ZIP and AppDeploy preview are separate implementations, not one shared build/version. Cloudflare uses Vite + Pages Functions + D1 + Firebase Authentication + Dodo; AppDeploy uses its own runtime, backend SDK, storage and secret bindings. Account data and Premium entitlements do not automatically migrate between them.
- The Cloudflare package now contains the 67-route renewal test suite, the Dodo payment-attempt recovery state, provider-supplied `past_due_ends_at` enforcement, the AI-configuration checkout guard, and an actual-record monthly Premium direction summary. The first-day paid path exists but still requires Firebase sign-up/sign-in and sync, configured AI, matching Dodo recurring products, a signed webhook and a real hosted checkout round-trip.
- Historical note: the AppDeploy findings in the 19 November audit were superseded by snapshot `1795069089863` on 20 November. That preview added separate payment-attempt recovery, provider-bounded past-due access, a monthly direction review and top-level Dodo Payment `subscription_ids[]` handling. The subsequent 20 November Cloudflare parity update now includes the consent-based measurement and founder dashboard as a Cloudflare-native implementation. The two backends remain separate and are not interchangeable.
- No source/test suite can establish a “10/10” first-payment conversion or renewal rate. Those outcomes need real visitor cohorts: first-session completion, paid activation, subscription renewal, payment recovery, cancellation and D1/D7 return behaviour.


## Historical AppDeploy parity findings — 19 November 2026 (superseded)

- This Cloudflare ZIP and the AppDeploy preview are separate implementations, not one shared build/version. Cloudflare uses Vite + Pages Functions + D1 + Firebase Authentication + Dodo; AppDeploy uses its own runtime, backend SDK, storage and secret bindings. Account data and Premium entitlements do not automatically migrate between them.
- The Cloudflare package contains payment-attempt recovery state, provider-supplied `past_due_ends_at` enforcement, a server-side AI-configuration checkout guard, a real-record monthly Premium summary, and a 67-scenario mocked route suite. The monthly summary is a factual record/review surface; it is not a fully automated monthly coaching service or proof of retention.
- The day-one paid path exists for a motivated visitor: the free recovery experience and day-one decision preview are available first; Premium pricing and the checkout entry point are discoverable on the first visit. Checkout requires Firebase authentication/account creation and sync, configured Dodo products and webhook credentials, and at least one configured AI provider. The app intentionally blocks checkout when AI is absent. A source path is not evidence that a visitor will pay.
- AppDeploy is not yet feature/logic parity for this update. Its webhook currently treats `subscription.past_due` as an immediate entitlement revocation, it does not implement the Cloudflare package's separate `payment.failed`/`payment.succeeded` recovery state, and its monthly Premium screen does not contain the Cloudflare monthly direction review. Its secret store was empty at the last check and a recent AI request returned HTTP 503 for missing provider configuration.
- No source inspection or mocked test suite can establish a “10/10” first-payment conversion, desirability, continuity or renewal rate. Those outcomes require completed browser/payment tests and real cohorts measuring first-session completion, paid activation, renewal, payment recovery, cancellation and D1/D7 return behaviour.


## Dodo Payment payload correction — 20 November 2026

- Ported the latest AppDeploy webhook mapping rule into the Cloudflare Pages Function: use top-level Dodo `data.subscription_ids[]` only when exactly one ID is present and `is_multi_subscription !== true`. A multi-subscription payment is never guessed into one account.
- Changed the mocked failed/success Payment event fixtures to use the provider's top-level subscription array. Added regression cases for `is_multi_subscription=true` with a single ID and multiple IDs with the flag false.
- Latest local checks at the time of this historical Dodo addendum: source/schema simulations pass; 69 mocked API route scenarios pass; all three SEO generator cases pass. The final 20 November verification state supersedes these interim counts: 81 mocked route scenarios passed.
- Remaining release gates are unchanged: dependency-backed Vite build and full type-check, GitHub Actions green, Cloudflare Pages Preview browser test, D1 migrations, Firebase auth/sync, real Dodo test checkout + signed lifecycle and Payment webhooks + portal/cancellation, configured AI provider and mobile/browser E2E.
- This is an updated Cloudflare release candidate, not a live production deployment or evidence of paid conversion/renewal.

## Cross-platform status correction — 20 November 2026

- The customer-facing Cloudflare package now includes the relief-first landing Pulse Moment, connected Daily Check-In Hub, landing recovery persistence, the monthly evidence review and the renewal-recovery flow. These were compared against the current AppDeploy snapshot rather than copied wholesale.
- The latest AppDeploy snapshot and this Cloudflare release now share the same payment-attempt/lifecycle boundary and safe Dodo top-level Payment mapping rule. Each backend has its own implementation.
- The Cloudflare package now has its own opt-in pseudonymous funnel measurement, D1 aggregates, opt-out deletion route and access-key-protected `/metrics` dashboard. It is a deliberate Cloudflare-native implementation, not copied AppDeploy API code. The customer-facing consent state remains optional and off by default.


## Final engineering checkpoint — 20 November 2026

- **AppDeploy:** snapshot `1795205766298` was deployed and Ready at that 20 November checkpoint; the current 21 November AppDeploy snapshot is `1795282604344`. Its latest QA reported zero frontend, network and backend errors. The AppDeploy secret store was empty at final inspection, so real AI and Dodo billing remain unavailable/unverified there. Ready status verifies deployment and QA state, not paid checkout or AI quality.
- **Cloudflare:** the release source now contains the relief-first landing and daily check-in flows, persistent first-use handoff, real-record monthly review with lane/mode distribution and prior-month comparison, renewal/payment recovery, top-level Dodo Payment array mapping, conflicting-reference fail-closed handling, consent-based analytics, opt-out deletion, a private noindex founder dashboard, Firebase auth, D1 and Groq/Gonka provider integration.
- **Regression checks:** final run passed all local SQLite/source-invariant checks, 81 mocked route scenarios, the 11-file TS/TSX syntax sweep, Continuity and Life History unit tests, and all three SEO generation scenarios. These are simulations and source checks, not live-provider tests.
- **Toolchain refresh:** Vite `8.3.8`, React plugin `6.3.0`, React/React DOM `19.3.1`, Cloudflare Worker types `5.20261120.1`, Wrangler `4.166.0`, and Node `>=22.12.0`. These versions are chosen from stable registry releases as of 20 November 2026; the dependency-backed build still must run in CI.
- **Unverified hard gates:** dependency installation timed out; no dependency-backed Vite production build or full TypeScript check; no GitHub Actions result; no Cloudflare Pages Preview; no live D1 migrations, Firebase sign-up/sync, Dodo test checkout and signed webhook/portal/cancellation, live Groq/Gonka request, or real browser E2E/load test. Do not mark the release as production-cleared until these pass.
- **10/10 standard:** the engineering candidate has expanded safeguards and passing simulations, but it is not certified 10/10. Dependency-backed build, live integration and browser gates remain open. First-session desirability, paid conversion, D1/D7 retention, successful renewals and churn recovery cannot be scored until real visitors and paying subscribers generate data. No fabricated 10/10 score is used.
