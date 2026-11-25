# Recovery-first product update — 5 November 2026

## Product job

Life Pulse is focused on a specific situation: the user's day no longer matches the plan. The product helps answer three practical questions:

1. What can wait without creating a larger consequence?
2. What outcome must be protected today?
3. What is the one physical next action that fits the time left?

This is a positioning and product hypothesis, not validated demand. It should be tested with cold visitors and real users before traffic or ad spend is scaled.

## First-use experience

- Landing hero names the off-track-day problem and offers a recovery action.
- Visitor chooses one of four situations: too much competing, cannot start, day off track, or another life area taking over.
- The visitor may name the outcome that must not slip and chooses a 5-, 15- or 30-minute window.
- The page shows Park / Protect / Next Move. The default advice is deliberately conservative and does not invent deadlines or personal history.
- The recovery brief and action move into `/app` through same-tab `sessionStorage`; the text is not placed in URL parameters or analytics.
- The first-use planner displays the brief above the proposed action. The visitor remains responsible for editing/saving a move that fits reality and recording the actual outcome later.

## Psychological order in the product

1. **Pleasure / relief:** get a useful reduction in uncertainty immediately.
2. **Status:** make a real completed action visible through earned XP and milestones. Taps and plans never earn status credit.
3. **Hope:** use honest outcomes to create more realistic next-day handoffs and testable experiments.
4. **Protection:** identify repeated friction or neglected areas only when recorded history supports that interpretation.

This order is a design hypothesis. Do not treat a click, XP animation, or first-session satisfaction as proof of retention or willingness to pay.

## Premium job

Premium is framed around a more rigorous review of the decision in front of the user (Deep Expert), then turning reasoning into a testable plan (Strategy Lab). Pattern Replay is a longer-term benefit and must never pretend a brand-new account already has personal patterns. Deep Expert needs a configured provider key and an active paid entitlement; neither live AI nor Dodo checkout was tested in this preparation run.

## Files changed

- `src/LandingPage.tsx` — recovery-first hero, 5/15/30-minute decision, Park / Protect / Next Move, same-tab brief handoff, updated motivation order and Premium wording.
- `src/App.tsx` — one-time recovery-brief consumption and first-use rendering above the task input; Premium language clarifies day-one decision value versus history-based replay.
- `src/styles.css` — mobile-responsive recovery controls and decision summary.
- `functions/api/[[path]].ts` — Deep Expert prompt focuses on evidence-supported trade-offs and prohibits invented deadlines/consequences/patterns.
- `index.html` — updated title, description and Open Graph copy.
- `docs/`, `tests/` — deployment instructions, acceptance criteria, source checks and positioning updated.

## Verification status

- 92 local SQLite/source-invariant checks passed.
- 50 mocked API-route scenarios passed.
- 3 SEO generation scenarios passed.
- TypeScript transpile syntax checks: zero diagnostics across 6 implementation files.
- `npm install` timed out. Vite build, dependency-backed type-check, real browser/mobile interaction, Firebase, D1, Dodo, Groq, Cloudflare Preview, load, and conversion/retention remain unverified.

## Cloudflare configuration boundary

The ZIP contains no real `.env`, `.dev.vars`, Firebase service account, Dodo API key, Dodo webhook secret, Groq key, or GonkaRouter key. Configure encrypted server secrets in Cloudflare Pages → Settings → Variables and Secrets. Configure `VITE_FIREBASE_*` as build-time public web configuration. Keep Dodo in `test_mode` until test checkout, signed webhook, portal and cancellation tests pass. See `START_HERE.md` and `docs/CLOUDFLARE_LAUNCH_CHECKLIST.md`.
