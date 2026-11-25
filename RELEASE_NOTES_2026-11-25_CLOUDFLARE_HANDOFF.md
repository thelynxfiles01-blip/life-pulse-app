# 25 November 2026 — Cloudflare handoff correction

- Corrected the monthly Dodo product ID from the truncated string to the complete identifier supplied for Life Pulse: `pdt_0NksHal3sXrCqCRxf6I4N`. Updated Wrangler configuration, setup documentation and the regression check together.
- Kept recurring billing in `test_mode`; this source update does not verify the product price/cadence or environment inside Dodo. Preview still requires its own test product IDs and API/webhook secrets.
- Re-ran `npm run test:release`: source/schema simulations, 81 mocked API route scenarios, TypeScript/TSX syntax sweep, continuity and Life History tests, repeat-safe Quick Reset handoff test, and SEO scenarios passed.
- The package remains a Cloudflare Pages Git-integration candidate, not a live deployment. The connected GitHub account has no Life Pulse repository and no Cloudflare account connection is available in this session.
- A dependency-backed Vite build, complete semantic type checks, GitHub Actions, real D1 migrations, Firebase auth/sync, Dodo checkout/webhook/portal/cancellation, live AI provider requests and browser QA remain outstanding.
