# Launch decision audit — 29 December 2026

## Production finding (before this PR)

A synthetic guest, arriving at Premium/Decision Room, asked: I have 90 minutes tonight; a client proposal due tomorrow needs 60 minutes, and a test tomorrow needs 45 minutes of revision. What should I do? Production displayed its local worksheet after waiting for the AI. This is not a successful AI response. The cause is unconfirmed until production Function logs are inspected. No live transaction was made.

## Acceptance benchmark, not an actual model result

The answer should identify the 105-minute workload versus 90 available, explicitly acknowledge the 15-minute shortfall, distinguish minimum viable proposal from full proposal, give a realistic sequence (e.g. reserve the full 45-minute revision, spend the other 45 minutes on the proposal's most essential sections if the test is the harder deadline), state what would reverse that recommendation, and identify a checkpoint to reconsider or request an extension. It must not promise completing both as specified.

## Seven simulated situations

The route regression suite sends realistic decision questions and checks entitlement, prompt instructions, evidence bounds, response delivery, token/provider settings and error paths using provider fixtures. Fixtures do not prove real model quality.

Use a legitimate paid test account and compare live Free and Deep Expert against at least these situations: conflicting deadlines; caregiver constraints; career choice; first-time user without history; returning student with actual mission history; overloaded user; entrepreneur choosing between actions. Score each 0–2 on factual grounding, relevant trade-offs, specificity of next action, feasibility, checkpoint/conditions, and honest history use. Require a grounded, feasible next move and no invented history in every result. Deep Expert should improve depth and follow-through rather than deliberately weaken free answers.

## Release gates

- CI typechecks, release simulations, browser regressions and preview build.
- Real production AI free response succeeds and is materially useful; outage recovery displays no upsell.
- A real paid-entitlement account demonstrates Deep Expert quality, same-tab decision restoration and follow-up; verify authorized payment lifecycle separately without charging an unsuspecting person.
- Regional checkout quotes, payment webhook and entitlement are verified against applicable plan/region. Never display a payment success that was not confirmed.
- Confirm deployed AI provider bindings, actual budget, spending runway, rate limits, and safe alert thresholds with the owner. Repository fallback monthly AI budget is $1; this PR does not raise it or change account credentials. Real traffic capacity has not been validated. Budget preflight is not a guarantee of provider availability.
- Measure actual activation, repeat use and conversion with consent-respecting analytics. Never assert emotions or revenue based on synthetic users alone.
