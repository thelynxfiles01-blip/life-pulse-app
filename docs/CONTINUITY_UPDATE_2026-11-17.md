# Continuity and Life History update — 17 November 2026

This historical release aligned the customer-facing desirability and continuity experience across the AppDeploy preview and Cloudflare/Firebase source. The current experience-refresh overlay updates this repository's Cloudflare source only; it does not change the separate AppDeploy preview.

- A visitor receives a free, tap-revealed Pulse Moment before being asked to plan. It can be replayed and does not create tasks or award XP.
- Today is planner-first: new visitors may reveal one optional Pulse Moment, then can use the real planner immediately without selecting a check-in path. Recommendations—not a manual Reset direction tile—guide the next move. Only real planner tasks marked `Did it` count as completed moves; no free-text self-reported win path exists. Legacy daily check-in records remain readable and included in account sync.
- Landing reset intent and selected time choices persist across refresh; the landing-choice persistence does not store optional private free-text fields.
- Continuity uses a rolling 30-calendar-day window of unique sealed-day records. Recorded-day rhythm contributes 65%, active weeks 25%, and recovery 10%.
- Recovery is neutral/full when there was no 2+ day gap to recover from. When a gap occurred, the recovery component reflects the share of gaps followed by a completed move. A consistent user is not penalized for never needing recovery.
- Credited display values are capped at 12 recorded days and four active weeks; actual counts remain visible. The score remains a baseline until at least three unique days exist.
- Monthly Life History aggregates are stored separately from the latest 90 detailed Replay records. They preserve monthly sealed-day counts, completed moves, Life Score/Balance movement and lane signals; date deduplication prevents sync double-counting.
- The archive is included in account sync. Earlier lifetime totals remain intact, but monthly details cannot be reconstructed for records that had already aged out before this archive was introduced.
- Missed days do not remove earned XP or lifetime milestones. Premium Pattern Replay becomes more useful as genuine history grows; it must not invent patterns before sufficient evidence exists.

## Verification

Continuity and Life History unit tests passed. Source/release simulations passed, including the first-session, four-path check-in, persistence, archive sync and no-gap recovery rules. All 50 mocked API route scenarios passed, along with SEO generation checks. AppDeploy v82 is deployed and reports ready with no frontend/network errors in its current QA snapshot.

A dependency-backed Cloudflare Vite build and full project type-check remain unverified because package installation timed out in the preparation environment. The actual Cloudflare preview, live Firebase/D1/Dodo integration, real payment renewals/cancellations, browser/mobile journeys, real visitor desirability and paid retention cohorts still require staging verification. Do not label the experience a measured 10/10 until real users substantiate that result.
