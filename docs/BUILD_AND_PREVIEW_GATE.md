# Build and preview deployment gate

**Purpose:** make the first dependency-backed build and browser preview observable before attaching a custom domain or sending launch traffic.

## Current status

- Local ZIP integrity and source/schema/API simulations pass; these are not a dependency-backed browser build.
- Dependency installation timed out in the preparation environment, so the Vite production build and full semantic TypeScript checks are still unverified here.
- `.github/workflows/verify.yml` performs dependency install, production build, both strict project type-checks, and the complete source/schema/API/unit/SEO suite on push and pull request.
- On the first successful push, the workflow generates `package-lock.json`, saves it as a build artifact and commits it back to that branch. Subsequent runs use `npm ci` against the committed lockfile. Pull-request runs do not commit files.
- The Cloudflare landing now has a direct first-screen Premium route, a shorter recovery promise, a collapsed optional value-loop explainer, no illustrative customer statistics on the public page, and four focused FAQs. The no-account Pulse Moment and Quick Reset remain usable before signup.
- A Cloudflare Pages preview has not yet been created from this ZIP. It requires the release source to be present in GitHub and Cloudflare Pages to be connected to that repository. AppDeploy is a separate deployment/runtime and is not evidence that the Cloudflare package has built.

## Safe first deployment sequence

1. Upload the ZIP contents to the root of a private GitHub repository. Do not upload the ZIP as a single repository file. Keep credentials out of Git.
2. Create a branch named `conversion-preview` containing this release candidate. Open a pull request from `conversion-preview` into the intended production branch after the initial commit is present.
3. Connect Cloudflare Pages to the GitHub repository with Git integration. Set the production branch deliberately; keep the custom domain unattached until validation passes. Enable preview deployments for `conversion-preview` or all non-production branches.
4. Use the Vite build settings: `npm run build`, output directory `dist`, root directory blank, Node.js 22.12 or later.
5. Let GitHub Actions complete. A release pass requires successful dependency install, Vite build, both TypeScript checks, and `npm run test:release`. If TypeScript fails, fix the reported errors before treating the candidate as ready. On the first successful push, GitHub Actions commits the generated `package-lock.json` to that branch; verify the follow-up run uses `npm ci` and is green.
6. Open the preview URL shown in Cloudflare's deployment list. Complete the user journey below against the actual preview. The API health endpoint alone is not an end-to-end test.
7. Only merge the tested branch into the configured production branch after the preview checklist passes. Add the production hostname to Firebase Authentication's authorized domains and configure Dodo's test webhook against that exact host first.

Cloudflare Git integration generates preview deployments for non-production branches without replacing the production deployment. Cloudflare documents the Git integration and preview URL workflow here: https://developers.cloudflare.com/pages/configuration/git-integration/ and https://developers.cloudflare.com/pages/configuration/preview-deployments/.

## Real preview smoke-test journey

Use a fresh browser profile or clear site data before the first pass. Record results, not just screenshots.

1. Open `/` at 320px, 375px and desktop widths. Confirm the short hero explains the off-track-day problem, the Pulse Moment and free reset are immediately understandable, and the Premium link is visible without competing with the primary relief action. Check that the optional explanation/example accordions start closed and no horizontal overflow occurs.
2. Tap the landing Pulse Moment and replay it. Confirm it is free, creates no task and awards no XP. Continue to Quick Reset, choose one recovery reason, optionally name the outcome that must not slip, choose 5 / 15 / 30 minutes, and confirm the Park / Protect / Next Move decision. Continue to `/app` and confirm the brief and next action are handed off in the same tab without exposing private text in the URL. Repeat on 320px, 360px and 390px viewports.
3. Create a Firebase Email/Password account, verify the email, refresh and reopen the site. Confirm the user remains signed in on that device and can sign out deliberately.
4. On a fresh account, confirm Today shows an optional Pulse Moment and the real planner without requiring a choice. Add a real task, mark its outcome, seal the day, revisit Today/Tomorrow and reload. Confirm honest outcomes and history persist through sync, and confirm there are no four-path tiles, manual reset menu or free-text self-reported win form.
5. Open Journey and verify the rolling Continuity Score, its capped day/week credits, no-gap recovery rule, lifetime totals and monthly Life History. Sync the account and verify the monthly archive is present after restore.
6. Open Premium from the landing page and the first-use screen. Confirm both prices appear; test checkout only with Dodo test credentials and matching test product IDs.
7. Return from checkout without a webhook. Confirm Premium remains locked. Then send/receive a valid signed test subscription webhook and verify the entitlement updates.
8. Use an approved AI test key; verify responses and quota-denial messages. Confirm a missing/invalid key does not break the deterministic planner and does not trigger an unapproved paid fallback.
9. Confirm Deep Expert challenges the actual trade-off with configured paid test credentials; confirm Strategy Lab produces a testable experiment and Pattern Replay does not imply a personal pattern before enough sealed history exists.
10. Review Cloudflare Web Analytics for traffic. The app has source/API simulations but does not claim that these measure a live funnel; record actual visits, reset starts/completions, first account, first recorded outcome, Premium checkout, verified subscription and return visits from the deployed preview before estimating conversion.

Do not use fake user counts, testimonials or simulated payment success as live evidence. A successful preview build is not proof of conversion, production reliability, or $100k MRR.
