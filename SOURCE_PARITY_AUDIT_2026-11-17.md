# Life Pulse source parity and release audit — 17 November 2026

## Current state

- **AppDeploy:** Life Pulse v82 (`1794934100745`), deployed and reporting `ready`; the latest QA snapshot reported no frontend or network errors.
- **Cloudflare source:** this ZIP contains the current React/Vite + Firebase + Cloudflare Pages Functions + D1 + Dodo source. It is not a Cloudflare production deployment.
- **Objective work completed in both builds:** fair rolling Continuity scoring and a persistent monthly Life History archive. The Cloudflare source additionally now contains the pleasure-first landing Pulse Moment, the four-path Today check-in hub, and persistent landing reset choices that were present in the AppDeploy preview but missing from the earlier ZIP.

## User-facing feature parity

| Area | AppDeploy v82 | Cloudflare source in this ZIP |
|---|---|---|
| Relief-first landing Pulse Moment, reveal and replay | Present | Present |
| First-use Today Pulse Moment before planning | Present | Present |
| Four daily paths: Take stock, Reset direction, Plan a move, Celebrate a win | Present | Present |
| Landing reset intent/time persistence | Present | Present |
| Rolling 30-day Continuity Score | Present | Present |
| Recovery credit when there is no gap to recover from | Present | Present |
| 12-day/four-week display caps | Present | Present |
| Monthly Life History aggregate archive | Present | Present |
| Archive persisted locally and included in account memory sync | Present | Present |
| Premium: Deep Expert, Strategy Lab and evidence-based Pattern Replay | Present | Present |
| Dodo monthly/annual subscription and entitlement lifecycle | AppDeploy API | Cloudflare Functions + D1 webhook flow |

## Remaining environment-specific differences

AppDeploy includes an optional pseudonymous usage-measurement consent flow and a private operator Metrics Dashboard. That operator dashboard is not yet ported into the Cloudflare source ZIP. It is not part of the customer-facing planner experience, but it is useful for measuring the funnel and real D1/D7 return rates; do not claim exact operator-tool parity until it is ported.

The authentication, database, API, AI and billing implementations are intentionally different by environment: AppDeploy uses its own runtime and storage; the Cloudflare ZIP uses Firebase Auth, Cloudflare Pages Functions, D1, Dodo webhook verification, Groq with optional GonkaRouter fallback, and server-side AI usage budgets. Do not copy AppDeploy backend files wholesale into the Cloudflare project.

## Continuity scoring rules

The rolling 30-day score weights recorded-day rhythm at 65%, active weeks at 25%, and recovery at 10%. If there were no 2+ day gaps in the window, recovery receives full credit because no recovery was needed. If gaps occurred, the recovery component reflects the proportion of those gaps followed by a completed move. Duplicate dates are ignored. The score is not a measure of personal worth.

## Life History retention rules

Detailed Replay remains limited to the latest 90 sealed days to keep the daily record compact. A month-by-month aggregate is stored separately and grows with new sealed days. It is deduplicated by date, persisted in browser storage, and included in account memory sync. When first enabled, it can backfill only from detailed records still available; it cannot recreate historical day-by-day detail that had already aged out of the previous 90-day window.

## Checks completed in this preparation

- Continuity unit tests passed, including no-gap consistency, recovered gaps, duplicate dates, rolling 30-day boundaries and five-week display caps.
- Life History unit tests passed, including monthly aggregation and duplicate-seal deduplication.
- Release source/schema simulations passed.
- 50 route simulations passed using a D1 test double, simulated Firebase tokens and mocked Dodo/provider responses.
- TypeScript/JSX syntax transpilation passed for the changed Cloudflare source files.
- AppDeploy v82 deployment status is `ready`, with no frontend or network errors in the reported QA snapshot.

## Not verified / release blockers

- A dependency-backed `npm run build` and full project type-check were not verified here: `npm install` timed out and the local environment did not obtain Vite or the project dependencies. The GitHub Actions build must pass after dependencies install.
- The new Cloudflare check-in and landing interactions have source-level simulations, not browser-based end-to-end acceptance results.
- No live Firebase, D1, Dodo checkout/renewal/cancellation, Groq/Gonka, or Cloudflare deployment test was completed in this turn.
- No real visitor sample exists to prove a 10/10 desirability result or long-term paid retention. Those require actual user behavior and renewal cohorts.

## Release decision

This is the reconciled Cloudflare source candidate for the next staging gate, not a production-approved ZIP. Keep the Firebase/D1/Cloudflare/Dodo architecture intact, push it to GitHub, run the dependency-backed build and browser acceptance suite, then verify the live payment lifecycle in Dodo test mode before production.
