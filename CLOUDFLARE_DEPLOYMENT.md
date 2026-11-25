# GitHub → Cloudflare Pages deployment

**Use Git integration.** This project contains Pages Functions under `functions/`. Dashboard drag-and-drop Direct Upload does not compile that folder, so uploading the source ZIP there would leave the API routes undeployed. Follow the full `docs/CLOUDFLARE_LAUNCH_CHECKLIST.md` for secrets, staging gates and SEO. Official docs: https://developers.cloudflare.com/pages/get-started/git-integration/ and https://developers.cloudflare.com/pages/get-started/direct-upload/.

This is the target deployment path. The included source is no longer based on AppDeploy's API/auth/database runtime, but it still needs your account-specific infrastructure IDs and secrets before it can go live.

## 0. Configure safe indexing defaults

Set `SITE_URL` in Cloudflare Pages build environment to the canonical HTTPS origin (e.g. `https://your-domain.com`), and set `NOINDEX=true` for Preview. Production should use `NOINDEX=false` only after the real host and HTTPS work. `npm run build` then generates the sitemap, robots file and absolute canonical metadata. Builds without `SITE_URL` intentionally stay noindex. See the launch checklist for Google Search Console submission.

## 1. Create the Firebase project

1. Create a Firebase project and add a Web app.
2. In Authentication → Sign-in method, enable Email/Password.
3. Add the eventual Cloudflare Pages domain (and production custom domain, if any) to the Authentication authorised domains.
4. Copy the web config values. In Cloudflare Pages → Settings → Environment variables, set these **build-time public config variables** for Production and Preview as appropriate:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_APP_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET` (optional)
   - `VITE_FIREBASE_MESSAGING_SENDER_ID` (optional)
5. Also set runtime `FIREBASE_PROJECT_ID` in Wrangler/Cloudflare to the **same project ID**. This value is not an API secret; the Worker uses it to verify signed Firebase ID tokens.

## 2. Create Cloudflare D1

The updated `wrangler.toml` defines different DB bindings for production and `[env.preview]`. Replace both `REPLACE_WITH_D1_DATABASE_ID` and `REPLACE_WITH_D1_STAGING_DATABASE_ID`. Preview also has separate Firebase and test-mode Dodo product placeholders; do not use the production database or live payment keys for preview tests. Use the full `docs/CLOUDFLARE_LAUNCH_CHECKLIST.md` for exact commands.

1. In Cloudflare, create a D1 database named `life-pulse-prod`.
2. Copy the new database ID and replace `REPLACE_WITH_D1_DATABASE_ID` in `wrangler.toml`.
3. Replace `REPLACE_WITH_FIREBASE_PROJECT_ID` in `wrangler.toml`.
4. From the project root, run:

```bash
npm install
npx wrangler login
npx wrangler d1 migrations apply life-pulse-prod --remote
```

Do not deploy while the D1 ID or Firebase project ID still contains `REPLACE_WITH_...`.

## 3. Connect GitHub to Cloudflare Pages

The public marketing/pricing page is served at `/`. The actual planner is served at `/app`, and the in-app Premium page is `/app?tab=premium`. Dodo checkout returns to `/app?status=success&plan=...&tab=premium`.

- Framework preset: Vite
- Build command: `npm run build`
- Build output directory: `dist`
- Root directory: the folder containing this `package.json` and `wrangler.toml`

The `functions/api/[[path]].ts` Pages Function catches `/api/*` routes. Confirm Cloudflare deploys both the `dist/` frontend and the Functions bundle.

## 4. Add runtime variables and secrets

There are two types of values:

- **Non-secret runtime defaults** (model names, product IDs, limits, environment and D1 binding) are already in `wrangler.toml`. Edit them in the repository when you intentionally change them; avoid configuring conflicting duplicate values in the dashboard. Replace the D1/Firebase placeholders before deploy.
- **Build-time Firebase web config** (`VITE_FIREBASE_*`) belongs in Cloudflare Pages → Settings → Environment variables for Production (and Preview if needed). These values appear in the browser bundle and are not service-account private keys.
- **Private credentials** must be added as Cloudflare **Secrets** through Pages → Settings → Variables and Secrets, or with the Wrangler secret command below. Never put these in GitHub.

Add these secrets: 

**Dodo (same environment as the IDs):**
- `DODO_PAYMENTS_API_KEY` = Dodo API key for test mode while testing.
- `DODO_PAYMENTS_WEBHOOK_KEY` = signing secret for the webhook configured at `/api/dodo/webhook`.

The product IDs are already prefilled in `wrangler.toml`: monthly `pdt_0NksHal3sXrCqCRxf6I4N` and annual `pdt_0NkuPkdN95tA8tTDURZEA`. Verify both price and renewal cadence in Dodo; expected values are $7.99/month and $59.99/year. Do not switch to `live_mode` until the full test checkout → signed webhook → entitlement → billing portal → cancellation sequence passes. `LIFE_PULSE_APP_URL` can optionally be set to your actual production origin.

**AI:**
- `GROQ_API_KEY` = primary AI API key.
- `GONKAROUTER_API_KEY` = optional fallback API key; requests routed here consume GonkaRouter credit.

AI defaults already included in `wrangler.toml`:
- `GROQ_MODEL = openai/gpt-oss-20b`; each request is charged against the app-side *estimated exposure budget* at conservative paid-rate floors even if your Groq account is believed to be on a free tier.
- `GONKAROUTER_MODEL = MiniMaxAI/MiniMax-M2.7`; `GONKAROUTER_PRICE_PER_MILLION = 0.012` (2x buffer against the $0.006/1M price observed on 20 November 2026; verify the actual dynamic account price before enabling fallback).
- `AI_MONTHLY_BUDGET_USD = 1` (app-level estimated spend guard for fallback usage, not provider billing enforcement).
- Guest/free/Premium defaults: 2/3/12 AI requests per day and token caps 2,500/5,000/15,000 respectively. Standard/deep output limits default to 250/500 tokens.

The budget meter reserves a conservative per-million-token estimate before each provider request and commits that estimate after success. If provider pricing or models change, update `wrangler.toml`. This is not an invoice-exact ledger or a provider-side billing cap; compare D1 estimates to provider dashboards.

Add `LIFE_PULSE_METRICS_ADMIN_KEY` as an encrypted Pages secret to enable the optional noindex founder dashboard at `/metrics`. It is not a Vite `VITE_` variable and must never be committed.

For Wrangler CLI setup, use `npx wrangler pages secret put SECRET_NAME --project-name life-pulse` for each secret. Firebase web config is not a service-account credential; Dodo keys/webhook key and Groq/GonkaRouter keys are secrets.

## 5. Dodo webhook

Set the Dodo webhook URL to `https://YOUR-DOMAIN/api/dodo/webhook`. Select subscription lifecycle and payment-attempt events listed in `docs/DODO_SETUP.md`, especially `payment.failed`, `payment.succeeded`, `subscription.past_due`, `subscription.on_hold`, `subscription.renewed` and `subscription.unpaused`. Enable provider retries/dunning and configure any grace period in Dodo; Life Pulse respects the signed `past_due_ends_at` and never invents extra time. The signing secret and API key must come from the same Dodo environment as the product IDs.

## 6. Smoke checks after deploy

- `https://YOUR-DOMAIN/api/_healthcheck` returns JSON and shows whether database, Dodo config, and AI config are present (never returns secret values).
- Create a user, verify sign-in, password reset, sign-out and sign-in.
- Sync data, reload on a second browser/device, and confirm it restores the state.
- Check the 320px mobile layout; no horizontal scrolling.
- Check `/api/challenge/today`.
- Test AI daily limit and the configured monthly AI budget in a test deployment.
- Test paid checkout, webhook activation, a failed renewal charge, payment recovery, the full Dodo grace deadline, Premium gating, customer portal and cancellation.

## Limits and non-goals

- There is no magic zero-cost path to one million daily users: user accounts, database reads/writes, AI usage and webhook traffic are all operational costs/limits to manage.
- Firebase web config is intended to be public; Dodo keys, the Dodo webhook signing key, and Groq/GonkaRouter API keys are secrets.
- No secret credential is baked into this ZIP. The two user-supplied Dodo product IDs are non-secret configuration values and are prefilled in the Wrangler and local example settings.
- This package has not been deployed against your Cloudflare account from this environment, and your live Dodo/Firebase flow is not claimed as verified until the checklist is completed.
