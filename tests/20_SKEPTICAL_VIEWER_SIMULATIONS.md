# 20 skeptical visitor and user simulations

**Status:** modeled scenarios, not actual interviews or measured conversion. Each simulation lists the likely objection, the product failure it would expose, and the code change or verification required.

| # | Visitor/user | Likely thought | Flaw exposed | Code/product response | Still needs real verification |
|---:|---|---|---|---|---|
| 1 | Casual short-video scroller | “Another planner.” | Generic positioning makes the first screen interchangeable. | Landing headline now describes recovery when plans stop fitting real life. | Cold visitor comprehension and bounce. |
| 2 | Phone Notes loyalist | “Notes is free and faster.” | No clear reason to switch. | Landing page explicitly says Notes may be enough; explains outcomes/history as the distinct job. | Does user recognize that job from a 10-second scan? |
| 3 | Google Calendar user | “My calendar already tells me what is next.” | Competing on scheduling we do not have. | Copy distinguishes reflective recovery/whole-life evidence from calendar scheduling. | Which target group feels that difference is valuable? |
| 4 | Todoist power user | “I already have tasks, reminders, projects and filters.” | Feature-count competition is unwinnable. | Landing says it doesn't try to beat every task feature. | Does outcome feedback solve a separate pain? |
| 5 | TickTick all-in-one user | “TickTick already includes habits, calendar and Pomodoro.” | Seven life lanes are not unique differentiation. | Position around non-punitive recovery and evidence-grounded next decisions. | Users verify that this is meaningfully different. |
| 6 | Sunsama-style time blocker | “I need schedule capacity and time estimates.” | Life Pulse lacks timeboxing/integrations. | Honest alternative section points users to calendar-first tools when that's their job. | Do we need calendar integration later based on demand? |
| 7 | Motion customer | “Why doesn't it re-plan automatically?” | AI/automation promises could be misleading. | Product avoids claiming automatic calendar rescheduling; first-run is a guidance tool. | Interview target users to see whether automated replanning is a must-have. |
| 8 | Finch user | “I need something kind and inviting, not a scorecard.” | Metrics risk feeling cold or judgmental. | New-user copy uses calm reset language and score meaning explicitly says not a grade of the user. | Does the score still trigger shame? Test hide-score preference. |
| 9 | Habitica user | “Where are the game rewards and social quests?” | Gamification is a competitor strength we don't match. | Explain XP as optional visible progress from honest records, not the core promise. | Whether gamification materially improves retention for target segment. |
| 10 | Structured timeline user | “I need to see my day laid out visually.” | No timeline/calendar time-blocking. | Describe Life Pulse's lane honestly; don't claim to replace visual timeline tools. | Need demand data before building calendar features. |
| 11 | Amazing Marvin power user | “I want a configurable workflow.” | Product may feel shallow next to hundreds of custom strategies. | Keep first-use simple and advanced sections progressive, rather than adding all options to onboarding. | Whether customizations are important to target market. |
| 12 | Notion builder | “I can build this myself in a database.” | The concept alone is copyable. | Sell a ready-to-use recovery loop, not a dashboard or database. | Can Life Pulse produce better recommendations with less setup? |
| 13 | Overwhelmed student | “I cannot configure my entire life right now.” | Too much setup and terminology. | First-use UI shows four situations and one task input; hides dashboards/advanced panels until first move/history. | Cold usability on mobile. |
| 14 | Serial planner abandoner | “I'll quit this in three days.” | Daily attendance and streak pressure repeat the problem. | No daily attendance requirement in copy; a return starts from present reality, no catch-up list in UI. | Actual 3/7-day return behavior. |
| 15 | Perfectionist or shame-sensitive user | “A low score proves I am failing.” | Life Score might be interpreted as a whole-person grade. | Explicit score semantics and non-judgmental missed-task copy. | User testing; consider opt-in hide score control. |
| 16 | Spontaneous/no-routine user | “I don't want to plan my life daily.” | Daily plan model demands behavior the user rejects. | Quick reset works as entry point; daily planning is described as optional. | Do spontaneous users find the reset useful enough to return? |
| 17 | User worried about life imbalance | “Work consumes everything; I forget relationships/health.” | Balance may appear as seven daily checkboxes. | Landing and first-use copy explain seven lanes across a week, not every day. | Can people explain the difference accurately? |
| 18 | Privacy skeptic | “My life history and mood are sensitive.” | Vague claims can erode trust. | FAQ discloses that selected context may go to an external AI provider; avoid 'everything stays local' claims. | Security/privacy review, retention/deletion path and actual provider data terms. |
| 19 | AI skeptic / hallucination-aware | “This will make generic or fake patterns.” | Premium promise depends on shallow data and generated language. | Evidence gating and confidence caveats stay in the product thesis and UI copy. | Inspect actual recommendations on seeded thin/strong histories and test factuality. |
| 20 | Price-sensitive visitor / Premium skeptic | “Why pay $7.99 every month for a planner?” | Feature-led paywall doesn't justify recurring payment. | Premium copy describes cross-day interpretation; tells users with little history to stay free. | Real willingness-to-pay test, renewal and churn data. |

## Shared acceptance rules

- A visitor should be able to try one reset before sign-up and before an AI request.
- The first fresh app session should present only the reset choices and one real-move input, not the full dashboard and paywall.
- A user need not plan every day or touch seven life areas in one day.
- Missed work must not be described as a moral failure. Score semantics are stated in context.
- A personal pattern needs recorded evidence; a score or AI output must not invent history.
- Public copy must state what the app does not do as well as what it does.
- Competitor trade-offs should be presented as positioning choices, not false claims about competitors' missing features.
- Product simulations do not establish product-market fit, actual conversion, or revenue.

## January launch: video-to-paid visitor journeys (modeled, December 29, 2026)

These are distinct, plausible visitor mindsets and pass/fail product hypotheses, not real people's observed reactions or revenue predictions. The advertising videos have not been provided, so message families stand in for the actual creative. Never infer a visitor's emotion from their identity, location, or behavior. Each campaign route is explicitly selected by the advertiser's creative and users can choose another path.

| Visitor from ad / situation | Expected job and likely abandonment point | Implemented response and verification |
|---|---|---|
| 1. Viewer who sees a soothing relief clip | Wants the same release immediately, not a long planner explanation | `/?entry=relief`; matching hero and one-tap relief moment; editable 5-minute action. Browser scenario. |
| 2. Viewer who liked the visible XP/win clip | Wants proof a win is real, not points for tapping | `/?entry=confidence`; direct starter, real outcome earns existing XP; no XP for draft creation. Browser scenario. |
| 3. Viewer who fell off their routine | Wants a fresh start without backlog or guilt | `/?entry=fresh-start`; matching hero, no fabricated failure; real short action. Browser scenario. |
| 4. Viewer who liked a joy/feel-good clip | Wants a brief positive pause without a compulsory task | `/?entry=joy`; optional choice-specific moment, editable action only if clicked, free reset remains available. Browser scenario. |
| 5. A busy prospect with seconds to spare | Abandons 6–8 screens of setup | The hero leads to a moment; direct quick starter uses a same-tab draft. Customized reset remains available. Browser scenario. |
| 6. A user who already knows the action | Doesn't need scripted prompts | Free Reset and direct app remain available; custom action can be typed. Existing mobile tests. |
| 7. A visitor drawn by the AI/decision UGC | Wants the exact decision experience on click | `/?entry=decision`; direct Decision Room, no fabricated history, plans anchor, optional preview. Browser scenario. |
| 8. Visitor attracted by future self / character visual | Doesn't want a task-only screen | `/?entry=future-self`; direct character module, current dots based on real evidence. Browser scenario. |
| 9. Skeptic who wants to see a price now | Endless marketing copy blocks payment intent | Direct plans link and provider-verified price; both payment periods transparently available. Browser scenario. |
| 10. First-day visitor excited after an earned win | A sales pitch before recognition or an unsupported warning spoils the win | First seal celebrates evidence, XP, and next-day direction before optional free second opinion; no blanket warning about six unrecorded lanes. Test after sealing. |
| 11. First-day visitor who records a miss | Will leave if insulted or status erased | Existing honest-miss receipt; no XP removed; first seal offers a smaller future step rather than fake success. Score regression tests. |
| 12. AI-curious visitor when service fails | Empty/irrelevant answer or paywall erodes trust | Clearly labelled local decision worksheet; draft question remains available for retry, and contextual upgrade prompt appears only for actual AI preview. Browser success/failure fixture. |
| 13. Privacy-sensitive visitor | Dislikes mandatory signup/measurement | Local use and no-account preview, opt-in analytics, privacy disclosure, no external request until user explicitly submits a decision. Existing tests. |
| 14. Price-sensitive Nigeria visitor / unsupported country | Currency mismatch at checkout breaks trust | Verified NGN quote in browser fixture; USD fallback only where valid; other country and failure scenarios tested separately in release suite. |
| 15. User returning from video next day | Wants their win and next action back, not repeat onboarding | Main entry returns to app after first handoff; user sees actual saved task or sealed record; browser scenario and existing next-day tests. |
| 16. High-intent paid prospect with no account | May abandon if plan, price, or reason for signup is unclear | Selected monthly/annual amount is carried into explicit account step; same product, no charge simulated. Actual Firebase/Dodo readiness and Google sign-in require production verification before paid traffic. |
| 17. Unrecognized or mistyped campaign URL | Blank/broken landing or wrong emotional label | Allowlisted entry only; unknown goes to normal hero/choice screen. Browser scenario. |
| 18. Long-term subscriber | Recurring payments follow sustained value, not a one-off celebration | Evidence-backed Replay, weekly strategy, transparent cancellation; renewal and churn must be measured across real cohorts. Existing billing-route tests; actual renewal unverified. |

### Campaign destinations

Use the same verified production domain when ready. Example route paths: `/?entry=relief`, `/?entry=confidence`, `/?entry=fresh-start`, `/?entry=joy`, `/?entry=decision`, `/?entry=future-self`. The routes are experience matching, not individual tracking identifiers. Unknown parameters are ignored. Use only the relevant creative and destination; do not promise emotional outcomes, rankings, or revenue the app cannot substantiate.

### Launch measurement

Separate video views, visits, Pulse interactions, first moves saved, actual first outcomes, sealed days, returning cohorts, successful AI previews, checkout intent, authentication, checkout start, verified paid activation, and renewal. The existing opt-in dashboard supplies product event counts and return cohorts; it does not establish individual campaign attribution. Campaign-level spend/click/paid attribution and approved privacy details should be arranged before scaling ads. Review the biggest drop in each cohort and change only one major variable at a time. Actual emotions and willingness to pay require consenting users and observed behavior; browser scenarios verify the path, not subjective happiness or conversion.
