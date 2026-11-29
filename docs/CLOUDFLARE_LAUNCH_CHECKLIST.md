# Life Pulse: Cloudflare deployment, API secrets and search-indexing checklist

This guide is for the updated **source ZIP** `Life-Pulse-Cloudflare-GitHub-Renewal-Fix-2026-11-18.zip`.

## Important: choose Git integration, not dashboard drag-and-drop

This project has Cloudflare Pages Functions under `functions/api/[[path]].ts`. Cloudflare's dashboard drag-and-drop Direct Upload does not compile a `functions/` folder. Uploading the source ZIP to the drag-and-drop frame would not deploy the API endpoints. Use Cloudflare Pages **Git integration with GitHub** so Cloudflare runs the build and deploys both `dist/` and the Functions bundle. Direct Upload can be used only through a supported Wrangler workflow, not by dragging the source ZIP into the dashboard. Official docs: https://developers.cloudflare.com/pages/get-started/git-integration/ and https://developers.cloudflare.com/pages/get-started/direct-upload/.

## A. Get the source into GitHub

1. Download and extract the ZIP. The repository root is the folder containing `package.json`, `wrangler.toml`, `functions/`, `migrations/` and `src/`.
2. Create a **private** GitHub repository named `life-pulse` (or another name you choose). Do not add a second README/license template because the package already has a README.
3. Upload the extracted files with their folder structure, or use GitHub Desktop/command line to commit and push them. GitHub does not unpack a ZIP just because the ZIP file itself was uploaded.
4. Confirm `.env`, `.dev.vars`, `node_modules/`, and real API keys are not in the repository. The included `.env.example` and `.dev.vars.example` are placeholders only.
5. Wait for the included GitHub Actions workflow to run. It builds the Vite frontend, type-checks the frontend and Cloudflare Functions, and runs the local simulations. If any required step fails, fix that before production. The workflow creates a `package-lock.json` artifact after a successful install; download and commit that generated lockfile back to GitHub so future builds are reproducible. There is currently no committed lockfile because package installation could not resolve the npm registry in the preparation environment.

## B. Create the Pages project using Git integration

1. In Cloudflare, open **Workers & Pages → Create application → Pages → Connect to Git**.
2. Authorize GitHub and select the private Life Pulse repository.
3. Set the production branch to `main` and use:
   - Framework preset: Vite (or no preset if that selection causes incorrect overrides)
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Root directory: the repository root (leave blank)
4. Keep the custom domain disconnected until the staging smoke tests below pass. Build output depends on environment variables; configure these before treating the site as launch-ready.
5. Use a non-production branch for previews. Set `NOINDEX=true` under Cloudflare Pages **Preview** build variables so test URLs are not indexed.

## C. Create and bind Cloudflare D1

1. Open **Storage & Databases → D1 SQL Database** (or the current D1 area in your dashboard) and create `life-pulse-prod`. For initial smoke tests, create a separate staging DB if practical.
2. Create **both** databases: `life-pulse-staging` for Preview and `life-pulse-prod` for Production. Do not share a database between Preview and Production.
3. Replace `REPLACE_WITH_D1_DATABASE_ID` with the production DB ID and `REPLACE_WITH_D1_STAGING_DATABASE_ID` with the staging DB ID in `wrangler.toml`. The `DB` binding must remain named exactly `DB`. The `[env.preview]` block intentionally uses a separate DB.
4. From a terminal in the extracted project root, install dependencies and authenticate Wrangler:

```bash
npm install
npx wrangler login
```

5. After checking the active Cloudflare account and target database names/IDs, apply migrations to staging first:

```bash
npx wrangler d1 migrations apply life-pulse-staging --remote --env preview
```

6. Verify all migrations (`0001_initial.sql`, `0002_ai_provider_usage.sql`, `0003_subscription_event_ordering.sql`, `0004_subscription_renewal_recovery.sql`, and `0005_consent_analytics.sql`) are applied in staging. Only after the staging suite passes, apply the same ordered migrations to Production:

```bash
npx wrangler d1 migrations apply life-pulse-prod --remote
```

Never point a test command at the production database by accident.

## D. Configure Firebase Authentication

1. Create a Firebase project and add a Web App.
2. In Firebase Authentication → Sign-in method, enable Email/Password.
3. Add the initial Cloudflare `*.pages.dev` hostname to Firebase Authentication → Settings / Authorized domains, then add your custom domain after configuring it.
4. Add the following **Cloudflare Pages build environment variables** for both Production and Preview as appropriate:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_APP_ID`
   - Optional: `VITE_FIREBASE_STORAGE_BUCKET`
   - Optional: `VITE_FIREBASE_MESSAGING_SENDER_ID`
5. Replace `REPLACE_WITH_FIREBASE_PROJECT_ID` in the top-level `wrangler.toml` with the Production Firebase project ID. Replace `REPLACE_WITH_STAGING_FIREBASE_PROJECT_ID` in `[env.preview.vars]` with a separate staging Firebase project ID (recommended) or the same ID only if you deliberately accept shared staging/production authentication. Each runtime `FIREBASE_PROJECT_ID` must match its corresponding `VITE_FIREBASE_PROJECT_ID` exactly.
6. Redeploy after build variables are saved. Verify sign-up, sign-in, verification email, password reset, sign-out, re-login, and the authenticated `/api/sync/core` round-trip.

The Firebase web API key is browser configuration, not a private server credential. Apply Firebase Authentication authorized-domain and API restrictions as appropriate; never expose a Firebase service-account private key in a browser bundle.

## E. Configure Cloudflare Pages variables and secrets

Open **Workers & Pages → your Pages project → Settings → Variables and Secrets**. Separate build-time public values, non-secret runtime values, and encrypted secrets.

### Build-time variables (Production)

| Name | Value |
|---|---|
| `SITE_URL` | The canonical public origin, e.g. `https://your-domain.com` (origin only; no path/trailing route) |
| `VITE_FIREBASE_API_KEY` | From Firebase Web App config |
| `VITE_FIREBASE_AUTH_DOMAIN` | From Firebase Web App config |
| `VITE_FIREBASE_PROJECT_ID` | From Firebase Web App config |
| `VITE_FIREBASE_APP_ID` | From Firebase Web App config |
| `VITE_FIREBASE_STORAGE_BUCKET` | Optional Firebase config value |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Optional Firebase config value |
| `NOINDEX` | `false` only when the public production URL is ready for indexing |

For Preview builds, use `NOINDEX=true`. The Preview runtime is separately configured in `[env.preview]` with a staging D1 database, staging Firebase project ID and explicit test-mode Dodo product IDs. You must replace all Preview placeholders before using it. A build with no `SITE_URL` intentionally outputs `noindex` and omits the sitemap, preventing an unconfigured preview from being indexed by accident.

### Non-secret runtime variables

These are configured in `wrangler.toml` now. If you change values in the Cloudflare dashboard, do not leave conflicting values in the checked-in config.

- `FIREBASE_PROJECT_ID` — the exact Firebase project ID.
- `DODO_ENVIRONMENT` — leave `test_mode` for staging.
- `DODO_PREMIUM_PRODUCT_ID` — verify the environment-specific $7.99/month subscription product ID.
- `DODO_ANNUAL_PRODUCT_ID` — verify the environment-specific $59.99/year subscription product ID.
- Preview additionally requires `REPLACE_WITH_DODO_TEST_PREMIUM_PRODUCT_ID` and `REPLACE_WITH_DODO_TEST_ANNUAL_PRODUCT_ID` to be replaced with actual test-mode products in `[env.preview.vars]`.
- AI models and quotas — current values in `wrangler.toml`; leave the conservative limits in place until usage is observed.
- `SITE_URL` is build-time for SEO file generation; the optional runtime `LIFE_PULSE_APP_URL` can be set to the same canonical origin but is not required when requests arrive on the correct host.

### Encrypted runtime secrets — enter in Cloudflare, never in GitHub or this chat

| Secret name | Where it comes from | When to add |
|---|---|---|
| `DODO_PAYMENTS_API_KEY` | Dodo API key | Test key for staging |
| `DODO_PAYMENTS_WEBHOOK_KEY` | Signing secret from the Dodo webhook endpoint | Test webhook secret for staging |
| `GROQ_API_KEY` | Groq console | Primary AI provider; test quotas and costs |
| `GONKAROUTER_API_KEY` | GonkaRouter account | Optional fallback only; it may consume paid credits, so omit initially unless fallback spending is approved |
| `LIFE_PULSE_METRICS_ADMIN_KEY` | Generate a long random value (at least 32 random bytes) | Recommended private `/metrics` dashboard access; keep encrypted and never expose it to the frontend |

Cloudflare dashboard path: **Settings → Variables and Secrets → Add → Encrypt**. Save secrets before deploying or redeploy after adding them so the Pages Function environment includes them. Never paste actual secret values into GitHub issues, source code, screenshots or chat.

## F. Configure Dodo test mode

Paid checkout is intentionally blocked until Dodo is configured **and** at least one AI provider key (Groq or GonkaRouter) is present. This avoids charging a new customer before Deep Expert can run. The provider still needs a real request test and adequate quota; the presence of a key alone is not proof of working AI service.


1. Keep Preview `DODO_ENVIRONMENT=test_mode`, `DODO_PAYMENTS_API_KEY`, webhook signing secret and product IDs all in test mode. The Preview IDs are deliberately placeholders: replace them with actual test-mode product IDs in `[env.preview.vars]`.
2. Verify that the Production product IDs in the root `wrangler.toml` belong to the same environment as the Production key. Production remains `test_mode` during initial validation. Confirm monthly is recurring at $7.99 USD/month and annual is recurring at $59.99 USD/year; an ID alone does not prove its current price or interval.
3. In Dodo, create a webhook pointed to `https://YOUR-STAGING-HOST/api/dodo/webhook` and copy that endpoint's signing key into `DODO_PAYMENTS_WEBHOOK_KEY` as an encrypted Cloudflare secret.
4. Select the subscription lifecycle events supported by your Dodo dashboard and the handler, including `payment.failed`, `payment.succeeded`, `subscription.past_due` and `subscription.unpaused`; see `docs/DODO_SETUP.md`. Configure automatic retries/dunning and a grace period in Dodo if desired. Life Pulse honors Dodo's real `past_due_ends_at` and will not invent extra grace time. Keep webhook signature verification enabled.
5. Test monthly and annual checkouts, signed webhook activation, Premium refresh after webhook, customer portal, cancellation, duplicate delivery, stale/old subscription events, abandoned checkout, failed/past-due states and product mismatches. Checkout return alone must never unlock Premium.
6. Do not replace test keys/products with live equivalents or set `DODO_ENVIRONMENT=live_mode` until the full sequence passes. Use the live product IDs that belong to the live environment if Dodo has environment-specific products.

## G. Test the API after staging deploy

Open `https://YOUR-STAGING-HOST/api/_healthcheck`. It should return JSON with `status: "ok"`, `database: true`, and the expected configured flags. It does not return the secret values. If database is false, stop and check the DB binding and migration state. If payment or AI config is false, verify the corresponding variables/secrets.

Then run through `tests/ACCEPTANCE.md`. The app is designed to remain useful without AI, but account sync and paid entitlements cannot be called verified until the Firebase and Dodo round-trips work with real services.

## H. Enable search indexing after the real domain is correct

1. Connect the production custom domain in Cloudflare Pages and wait for HTTPS to work. Choose one canonical host (`www` or apex) and redirect the other to it; do not advertise two separate versions.
2. Set Production `SITE_URL` to the exact HTTPS origin and `NOINDEX=false`. Keep Preview set to `NOINDEX=true`. Trigger a fresh production build/deploy. The build script creates `/robots.txt`, `/sitemap.xml`, an absolute canonical URL and an Open Graph URL.
3. Verify in a browser:
   - `https://YOUR-DOMAIN/robots.txt` allows the public site and points to the sitemap, but disallows `/api/`.
   - `https://YOUR-DOMAIN/sitemap.xml` returns valid XML and includes the public homepage.
   - Homepage source has the exact absolute canonical and accurate title/description.
   - `/app` gets a `noindex,nofollow` robots directive. This is a utility interface, not the main SEO landing page.
4. Add the domain as a property in [Google Search Console](https://search.google.com/search-console/about), verify ownership (DNS verification is a strong option), submit `/sitemap.xml`, and use URL Inspection → Request indexing for the homepage. Sitemap submission is a discovery hint, not a guarantee that Google will index a page or send traffic: https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap.
5. Optionally add the verified site to [Bing Webmaster Tools](https://www.bing.com/webmasters/about) and enable Cloudflare Web Analytics. Measure actual visits and the Quick Reset → task saved → outcome recorded → account → Premium checkout → confirmed subscription funnel. Do not use video views as website visitors.
6. Indexing and traffic are not immediate or guaranteed. Avoid buying traffic or scaling paid AI until conversion, abuse and actual provider spend are measured.

## Release decision

Do not announce a live launch until: (1) the dependency-backed Vite build and both type-checks pass, (2) D1 migrations and bindings are verified in staging, (3) Firebase auth works with the real domain, (4) Dodo test checkout and signed webhook/cancellation pass, (5) SEO URLs and `NOINDEX` settings are verified, and (6) the mobile and API acceptance tests pass. Read `docs/RELEASE_STATUS.md` for the still-unverified items. A one-million-visitor target requires capacity, quota and cost planning; it is not guaranteed by the free tiers.
