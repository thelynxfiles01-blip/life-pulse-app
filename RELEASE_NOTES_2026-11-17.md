# Release notes — 17 November 2026

## Desirability and continuity update

- Added an interactive pleasure-first Pulse Moment to the public landing page with replay, reduced-motion support, no XP award and no task creation.
- Added the matching first-use Today Pulse Moment and four connected daily paths.
- Persisted landing reset intent/time choices and daily check-in records; included daily check-ins and the long-term archive in signed-in account sync.
- Corrected Continuity recovery credit: users are not penalized when no recovery gap occurred. Duplicate dates are ignored; credited day/week display values are capped while actual counts remain visible.
- Added a monthly Life History archive separate from the 90-day detailed Replay window. It retains monthly sealed-day, completion, score/balance and active-lane aggregates and deduplicates by date.
- Updated release simulations and added unit tests for continuity and archive behavior.

## Important boundaries

A score cannot be made a genuine 10/10 by hardcoding a label. These changes target the desired experience and remove identified logic flaws; actual desirability, retention and paid renewal must be measured with real users. The detailed Replay remains limited to 90 days; monthly aggregates grow over time. Older records that were already pruned before this archive existed cannot be reconstructed.

Cloudflare build/deployment and live Firebase/D1/Dodo/provider integration remain staging checks. AppDeploy v82 is deployed and its current QA status is ready. AppDeploy's private optional analytics dashboard is not yet included in this Cloudflare package.
