# Start here — Life Pulse

**Important: this is a source ZIP, not a prebuilt `dist/` deployment ZIP.** Use Cloudflare Pages Git integration with GitHub. Dashboard drag-and-drop does not compile the project's Pages Functions, and uploading this source ZIP directly there would not deploy the API. See `docs/CLOUDFLARE_LAUNCH_CHECKLIST.md`.

The repository root contains the full project. The product is centered on one specific job: when a day goes off track, help the visitor choose what to park, what to protect, and one realistic next move. The supplied Dodo product IDs are mapped in `wrangler.toml`, but verify their price and environment in Dodo before use.

The private `/metrics` page reports opt-in funnel, Day 1/Day 7 return cohorts, and verified test/live subscription activation, renewal and cancellation counts. It requires the `LIFE_PULSE_METRICS_ADMIN_KEY` secret.

The public landing page is deliberately shorter: a concrete off-track-day promise, the relief-first Pulse Moment, a no-account Quick Reset, an early Premium link, one optional collapsed explanation, and four focused FAQs. The public landing omits illustrative customer statistics. Visitors choose what derailed the day, optionally name the outcome that must not slip, choose 5 / 15 / 30 minutes, and see Park / Protect / Next Move. The brief and move are handed to `/app` in same-tab session storage; the planner displays the transferred decision above the task input. Private move text is not added to URL parameters or analytics. Premium messaging sells a day-one Deep Expert review of the actual trade-off, a testable Strategy Lab experiment, and Pattern Replay only after sufficient recorded history. The planner now includes immediate earned XP (+15 for a completed move, +50 for a challenge self-check, +25 for sealing a real day) held in a persistent, deduplicated event ledger so unsealed rewards survive refresh and day rollover; XP and earned badge IDs are account-sync fields. Eight behavior-based badges, milestone unlock feedback and a closest next-achievement rung with exact steps remaining make progress visible. Missed outcomes do not remove XP. The milestone ladder is personal and shareable; the current package does not claim fabricated peer rankings.


## 18 November 2026 update: sharing and returning visitors

- Every share action now sends three things together where the receiving app supports them: the progress image, invitation text containing the full planner URL, and a separate `/app` URL share field. The image itself also prints **OPEN YOUR PLANNER** and the URL, so the destination remains visible if a social app strips the message text.
- After the visitor carries their first recovery into the planner, the landing page remembers completion. On the next visit it does not repeat the recovery exercise; it offers **Open my planner** and an optional **Start a fresh reset**. The optional four-step value explanation is collapsed by default and can be opened when useful.
- That completion marker is included in the existing authenticated account-memory snapshot. It follows the user to another device after Firebase sign-in and **Sync now**. The first reset still works without an account and stores no personal free-text in the landing completion record.
- A first-time visitor who chooses to sign in from the Premium checkout flow must sync their existing local planner before checkout proceeds; failed backup leaves them on Free and keeps their local records intact.
- The Premium page makes the difference explicit: Free Evidence Read gives one concise recommendation; Premium Deep Expert gives a fuller option/trade-off review, what to park/protect, a test to run and what could change the recommendation. The backend prompt was updated to match that distinction.
- The storage architecture remains Firebase Authentication for identity plus Cloudflare D1 for synced app state. Customers are not asked to provision a Google Cloud project or attach a personal cloud account.
- Paid checkout is fail-closed until Dodo and at least one AI provider (Groq or GonkaRouter) are configured, so a new customer is not charged for a Premium decision service that is unavailable at purchase time.

## 18 November 2026 update: subscription renewal recovery

- Dodo payment-attempt failures are not treated as cancelled subscriptions. Linked `payment.failed` events store a billing notice and retry count without revoking a currently active entitlement; `payment.succeeded` clears that notice but does not itself grant access.
- `subscription.past_due` respects the signed provider `past_due_ends_at`. Premium remains usable only until that actual deadline; no custom grace period is assumed. `on_hold`, cancelled, expired, failed and paused lifecycle events disable access; a verified active/renewed/unpaused event restores it.
- The Premium screen now gives an affected subscriber a clear billing recovery action to the secure Dodo portal, refreshes the verified state when they return, and includes a monthly direction review computed only from real sealed history.
- Apply `migrations/0004_subscription_renewal_recovery.sql` after 0001–0003, then `migrations/0005_consent_analytics.sql` for optional funnel and retention measurement. Configure the additional Dodo payment events and provider retry/grace behavior described in `docs/DODO_SETUP.md`.
- The 20 November update adds consent-based anonymous funnel measurement, a private `/metrics` dashboard and a Monthly Direction Review handoff to Deep Expert. See `docs/RELEASE_NOTES_2026-11-20_METRICS.md`. Runtime simulation counts are recorded by the current test run; real Dodo retries, D1 migration application, dependency-backed build/type checks, browser QA and Cloudflare production still require account-based verification.

## Updated first-session and continuity experience

The first screen offers an optional, tap-revealed Pulse Moment; the real planner is immediately available without choosing a check-in path. Life Pulse recommendations adjust direction instead of a manual Reset direction tile, and a completed move is recorded only from a real planner task marked `Did it`—there is no self-reported win form. Existing daily check-in records remain readable and included in signed-in account sync. Landing recovery intent and time choices persist across refresh; personal free-text fields are not stored by that landing-choice persistence.

The Journey screen now explains a fair rolling 30-day Continuity Score. It uses recorded days, active weeks and successful return wins after gaps. When no recovery gap occurred, the recovery component is neutral/full rather than a penalty. Display credits are capped at 12 recorded days and four active weeks, while the actual counts remain visible. Missed days do not remove XP or lifetime milestones.

Your Life History keeps monthly aggregates separately from the last 90 detailed Replay records. It summarizes sealed days, completed moves, Life Score and Balance movement, and active lanes; the archive is persisted locally and included in account sync. Existing lifetime totals remain intact. Older detailed monthly breakdowns that were already outside the previous 90-day record cannot be reconstructed retroactively; the archive starts from the records available when this release is first opened.

## Before you deploy

For local setup, copy `.env.example` to `.env` and `.dev.vars.example` to `.dev.vars`. These contain blank/placeholder values only; keep real secrets in local ignored files or Cloudflare secrets, never in the repository.

1. **Check the Dodo products.** Confirm `pdt_0NksHal3sXrCqCRxf6I4N` is the $7.99 USD/month recurring product and `pdt_0NkuPkdN95tA8tTDURZEA` is the $59.99 USD/year recurring product. These IDs must belong to the same Dodo environment as the API key. The root config currently says `test_mode`; `[env.preview]` has placeholders for separate test product IDs that must be replaced before using Preview.
2. **Create a Firebase project.** Enable Email/Password Authentication and add the eventual Pages hostname to the authorized domains. Fill the `VITE_FIREBASE_*` build variables and the matching `FIREBASE_PROJECT_ID` in `wrangler.toml`.
3. **Create two Cloudflare D1 databases.** Use `life-pulse-staging` for Preview and `life-pulse-prod` for Production. Replace both database ID placeholders in `wrangler.toml`; apply `migrations/` (0001–0005) to staging first, then production only after staging passes.
4. **Configure secrets directly in Cloudflare, separately for Preview and Production.** Add environment-appropriate `DODO_PAYMENTS_API_KEY`, `DODO_PAYMENTS_WEBHOOK_KEY`, and `GROQ_API_KEY`. Add `GONKAROUTER_API_KEY` only if you explicitly accept fallback requests consuming GonkaRouter credits; omit it for fail-closed behavior if Groq is unavailable. Never put secret values in this repository or in chat.
5. **Connect this repository to Cloudflare Pages through Git integration.** Use build command `npm run build` and build output directory `dist`. Keep the project root as the root directory. Do not use dashboard drag-and-drop for this full-stack package; it will not compile `functions/`.
6. **Configure Dodo webhook.** Point it to `https://YOUR-DOMAIN/api/dodo/webhook` and select the subscription lifecycle and payment-attempt events documented in `docs/DODO_SETUP.md`; configure Dodo retries/grace there too.
7. **Run every acceptance test.** Read `tests/ACCEPTANCE.md`; do not turn live payments on until test checkout, verified webhook, Premium unlock, customer portal and cancellation all work.

8. **Only when staging passes:** for real charges, set the Production `DODO_ENVIRONMENT` to `live_mode`, use the matching live Dodo API key, webhook signing secret and live recurring product IDs. Keep Preview on `test_mode`. The current repository config intentionally does not start charging real customers by default.

## SEO and indexing

The production build emits `/robots.txt`, `/sitemap.xml`, and absolute canonical/Open Graph URLs when `SITE_URL` is configured. Builds without `SITE_URL` intentionally stay `noindex` and omit the sitemap. Configure `SITE_URL=https://your-real-domain.com` and `NOINDEX=false` only in Production; use `NOINDEX=true` for Preview. After HTTPS is live, verify the files and submit the sitemap in Google Search Console. This improves discovery; it does not guarantee indexing or traffic.

## Where the site lives

- `/` — public landing and pricing page.
- `/app` — planner dashboard.
- `/app?tab=premium` — in-app Premium page.
- `/api/_healthcheck` — non-secret API configuration check after deployment.
- `/metrics` — private, noindex founder dashboard protected by `LIFE_PULSE_METRICS_ADMIN_KEY`.

## Important limits

This source package is configured but is not a live deployment. The D1 database ID, Firebase project/web config, Dodo API/webhook secrets, and Groq/GonkaRouter API keys must be supplied. The Vite build could not be verified in this preparation environment because dependency installation timed out; no dependency-backed build result is claimed. The GitHub Actions workflow runs the dependency-backed build, both TypeScript checks and release simulations after you push the source. On the first successful push it commits the generated `package-lock.json` back to the branch; subsequent CI runs use `npm ci`. Follow `docs/BUILD_AND_PREVIEW_GATE.md` to create a Cloudflare branch preview before connecting the custom domain. The current AppDeploy preview is separate from Cloudflare and does not validate Firebase/D1/Dodo live integration. The Cloudflare `/metrics` page will remain empty until a deployed version has the fifth migration applied and visitors explicitly opt in. Free hosting/provider quotas do not support unlimited one-million-user traffic or unlimited AI calls; use a measured launch, cost controls, and load tests before scaling.
