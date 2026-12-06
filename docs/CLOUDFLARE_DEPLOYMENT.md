# GitHub → Cloudflare Pages deployment

**Use Git integration.** This project contains Pages Functions under `functions/`. Dashboard drag-and-drop Direct Upload does not compile that folder, so uploading the source ZIP there would leave the API routes undeployed. Follow the full `docs/CLOUDFLARE_LAUNCH_CHECKLIST.md` for secrets, staging gates and SEO. Official docs: https://developers.cloudflare.com/pages/get-started/git-integration/ and https://developers.cloudflare.com/pages/get-started/direct-upload/.

This is the production deployment path for `thelynxfiles01-blip/life-pulse-app`. The repository now names the production Pages project and contains the production `life-pulse-db` binding, Firebase project ID, and Dodo Live product configuration. Cloudflare's deployed settings, secrets, migration state, and connected domain still need provider-side verification; do not infer them from this source file.

## 0. Configure safe indexing defaults

Set `SITE_URL` only to an already verified HTTPS production origin. Do not invent a custom domain or guess the Pages hostname. Until the production URL is verified, leave canonical indexing disabled; set `NOINDEX=true` for Preview. Production should use `NOINDEX=false` only after the public host and HTTPS work. `npm run build` then generates the sitemap, robots file and absolute canonical metadata. Builds without `SITE_URL` intentionally stay noindex.

## 1. Verify the existing Firebase configuration

The configured production Firebase project is `life-pulse-a48a8`; do not create a replacement project. Confirm that Email/Password authentication and the verified production Pages host are authorized. Check that the existing Cloudflare build variables match that project; do not ask for or display credentials that the owner has already configured:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_APP_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET` (optional)
   - `VITE_FIREBASE_MESSAGING_SENDER_ID` (optional)
The runtime `FIREBASE_PROJECT_ID` in Wrangler/Cloudflare must equal `VITE_FIREBASE_PROJECT_ID`; this ID is not a secret and is used to verify signed Firebase ID tokens. Preview requires separate staging values.

## 2. Create Cloudflare D1

The root `wrangler.toml` binds Production to D1 database `life-pulse-db` using the configured production database ID. Preview has its own staging D1 binding placeholder plus separate Firebase and Dodo Test placeholders; Preview is not ready for deployment until those are replaced with real staging resources.

Check migration state before deploying. Apply migrations in order through `0006_shared_feed_paid_through_and_risk.sql` to the verified production D1 database only after confirming the target account and database:

```bash
npx wrangler d1 migrations list life-pulse-db --remote
npx wrangler d1 migrations apply life-pulse-db --remote
```

Never apply a migration to Production until the account and database name/ID have been independently checked. Do not deploy the Pages Function before migration 0006 is present: the API reads its paid-through, shared-feed, and refund/dispute tables.

## 3. Verify the existing Cloudflare Pages project

The target Pages project is `life-pulse-app`; verify its existing settings rather than creating a duplicate. The public marketing/pricing page is served at `/`. The planner is served at `/app`, and the in-app Premium page is `/app?tab=premium`. Dodo checkout returns to `/app?status=success&plan=...&tab=premium`.

- Framework preset: Vite
- Build command: `npm run build`
- Build output directory: `dist`
- Root directory: the folder containing this `package.json` and `wrangler.toml`

The `functions/api/[[path]].ts` Pages Function catches `/api/*` routes. Confirm Cloudflare deploys both the `dist/` frontend and the Functions bundle.

## 4. Verify runtime variables and secrets

The owner has confirmed that production Dodo API and webhook secrets are already configured. Verify names and environment scope without printing values, replacing credentials, or asking the owner to repeat them.

- **Non-secret runtime defaults** (model names, product IDs, limits, environment and D1 binding) are already in the root `wrangler.toml`. Edit them in the repository when you intentionally change them; avoid configuring conflicting duplicate values in the dashboard. Replace the Preview-only D1/Firebase/Dodo placeholders before deploying Preview.
- **Build-time Firebase web config** (`VITE_FIREBASE_*`) belongs in Cloudflare Pages → Settings → Environment variables for Production (and Preview if needed). These values appear in the browser bundle and are not service-account private keys.
- **Private credentials** must be added as Cloudflare **Secrets** through Pages → Settings → Variables and Secrets, or with the Wrangler secret command below. Never put these in GitHub.

Add these secrets: 

**Dodo:**
- Production `DODO_PAYMENTS_API_KEY` and `DODO_PAYMENTS_WEBHOOK_KEY` must be the confirmed Live credentials in Cloudflare Production Secrets.
- Preview must use separate Dodo Test credentials and Test product IDs.
- `DODO_PAYMENTS_WEBHOOK_KEY` = signing secret for the webhook configured at `/api/dodo/webhook`.

Production uses `DODO_ENVIRONMENT=live_mode` and the supplied Live monthly `pdt_0NksHal3sXrCqCRxf6I4N` and annual `pdt_0NkuPkdN95tA8tTDURZEA` products. Preview remains in `test_mode`. Do not replace configured credentials; verify only their presence and scope without displaying values. `LIFE_PULSE_APP_URL` may be set to an already verified production origin.

**AI:**
- `GROQ_API_KEY` = primary AI API key.
- `GONKAROUTER_API_KEY` = optional fallback API key; requests routed here consume GonkaRouter credit.

AI defaults already included in `wrangler.toml`:
- `GROQ_MODEL = openai/gpt-oss-20b`; each request is charged against the app-side *estimated exposure budget* at conservative paid-rate floors even if your Groq account is believed to be on a free tier.
- `GONKAROUTER_MODEL = MiniMaxAI/MiniMax-M2.7`; `GONKAROUTER_PRICE_PER_MILLION = 0.012` is a planning estimate only. Verify the current model identifier and account price before enabling fallback.
- Groq's current model page lists `openai/gpt-oss-20b` at $0.17/1M input and $0.36/1M output tokens; these estimates are configured in `wrangler.toml` and should be rechecked against your account.
- `AI_MONTHLY_BUDGET_USD = 1` (app-level estimated spend guard for fallback usage, not provider billing enforcement).
- Guest/free/Premium defaults: 2/3/12 AI requests per day and token caps 2,500/5,000/15,000 respectively. Standard/deep output limits default to 250/500 tokens.

The budget meter reserves conservatively before each provider request, records each provider attempt including failed primary/fallback calls, and stores estimated cost from reported or bounded estimated tokens. Shared daily-feed generation uses this same backend route and global budget; it is generated once per UTC day and cached for all visitors. This is not an invoice-exact ledger or a provider-side billing cap; compare D1 estimates to provider dashboards. Feed fallback copy is labelled local and never reported as AI output.

Add `LIFE_PULSE_METRICS_ADMIN_KEY` as an encrypted Pages secret to enable the optional noindex founder dashboard at `/metrics`. It is not a Vite `VITE_` variable and must never be committed.

Firebase web config is not a service-account credential; Dodo API/webhook keys and Groq/GonkaRouter keys are secrets. Never print them or place them in Git. If a truly missing setting is found, name the exact variable and Cloudflare environment; do not invent replacement values.

## 5. Dodo webhook

Set the Dodo webhook URL to the verified production HTTPS origin plus `/api/dodo/webhook`. Select subscription lifecycle, payment-attempt, refund and dispute events listed in `docs/DODO_SETUP.md`. Enable provider retries/dunning and configure any grace period in Dodo; Life Pulse respects the signed `past_due_ends_at` and never invents extra time. The signing secret and API key must come from the same Dodo environment as the product IDs.

## 6. Smoke checks after deploy

- `https://VERIFIED-PRODUCTION-ORIGIN/api/_healthcheck` returns JSON and shows whether database, Dodo config, and AI config are present (never returns secret values).
- Create a user, verify sign-in, password reset, sign-out and sign-in.
- Sync data, reload on a second browser/device, and confirm it restores the state.
- Check the 320px mobile layout; no horizontal scrolling; verify keyboard controls, reduced motion and focus states.
- Check `/api/challenge/today`.
- Test AI daily limit and the configured monthly AI budget in a test deployment.
- Test paid checkout, webhook activation, a failed renewal charge, payment recovery, the full Dodo grace deadline, Premium gating, customer portal and cancellation.

## Limits and non-goals

- There is no magic zero-cost path to one million daily users: user accounts, database reads/writes, AI usage and webhook traffic are all operational costs/limits to manage.
- Firebase web config is intended to be public; Dodo keys, the Dodo webhook signing key, and Groq/GonkaRouter API keys are secrets.
- No secret credential is baked into this ZIP. The two user-supplied Dodo product IDs are non-secret configuration values and are prefilled in the Wrangler and local example settings.
- Source configuration does not prove that the Cloudflare dashboard deploy, production D1 migration, secrets, Firebase client build variables, canonical URL, or live provider flows are deployed or correct. Verify them without printing any secret values.
