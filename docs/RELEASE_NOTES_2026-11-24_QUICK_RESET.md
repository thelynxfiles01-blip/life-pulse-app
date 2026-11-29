# Quick Reset handoff and visual-first experience — 24 November 2026

## Bug fixed in the Cloudflare source package

The old landing-to-planner handoff removed its `sessionStorage` keys inside lazy `useState` initializers. The app is rendered under React StrictMode, which can call those initializers more than once in development. A first read could remove the key before a second read captured it, losing the visitor's chosen move. The previous AppDeploy implementation had the same destructive-read pattern and only sent the draft text, not the complete recovery decision.

The Cloudflare package now has `src/quickResetHandoff.ts` with repeat-safe, validated readers for the draft and structured recovery brief. A separate `clearQuickResetHandoff()` is called from a mount effect after the committed component has initialized. The brief is bounded and contains the selected reset intent, time window, Park, Protect and Do Next text. It is kept in same-tab session storage, not exposed in a URL or analytics payload.

## Visual-first redesign

The first-time Quick Reset now uses four large, icon-led situation cards. The next stage presents 5 / 15 / 30 minute choices as prominent numeric controls. Visitors can reveal optional custom details only when they want to. The result is a large visual Park / Protect / Do Next composition; the seven-day explanation and AI Evidence Read remain optional, collapsed disclosures. The planner displays the same three-part recovery decision above its first task field. Layout rules preserve two situation cards per row on narrow phones and stack the three outcome cards vertically.

## Regression and release checks

- `npm run test:handoff`: passes repeated reads of both storage keys, validates structured data, confirms post-mount cleanup and rejects malformed state.
- `python tests/simulate_release.py`: passes source/schema/visual-flow invariants.
- `npm run test:release`: all local checks passed, including 81 mocked API routes, 12-file TS/TSX syntax sweep, Continuity, Life History, handoff unit tests and 3 SEO cases.

These checks do not replace a real browser run at 320px / 375px / desktop, a dependency-backed Vite build, Cloudflare Pages staging, or live Firebase/D1/Dodo/AI integration tests.

## AppDeploy publication state

The matching source update was submitted to AppDeploy, but deployment was blocked by the account-level `FREE_DEPLOYMENT_WINDOW_EXPIRED` response. The last live AppDeploy snapshot remains `1795282604344`; it does not contain this 24 November patch. Restore AppDeploy deployment access before publishing the corresponding update there.
