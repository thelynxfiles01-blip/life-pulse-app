# Life Pulse positioning and conversion architecture

## Core commercial idea

Life Pulse sells a specific practical outcome: **when the day goes off track, recover what still matters.** The task list is an input, not the value proposition. The user gets a Park / Protect / Next Move decision before being asked to maintain another planning system.

### The four motivations in the product

| Motivation | Customer-facing promise | Product proof | What we should measure |
|---|---|---|---|
| 1. Pleasure / immediate relief | The plan changed; the user can still choose what happens next | No-account, no-AI recovery decision: Park / Protect / Next Move, sized to 5 / 15 / 30 minutes | Recovery selection, brief completion, planner handoff |
| 2. Status / visible proof | “I did the thing I chose to protect.” | XP and milestones only after a real completed move; no rewards for taps or plans | First real move completed, first earned milestone, share of an actual win |
| 3. Hope with a path | A difficult day does not have to define tomorrow | Honest outcomes, evidence-based handoff and a testable Strategy Lab experiment | First sealed outcome, D1/D7 return, use of next-day suggestion |
| 4. Protection / awareness of drift | Notice which important areas keep being postponed | Seven life lanes and Weekly Balance, only interpreted with enough history | Weekly review, lane recovery actions, interviews about usefulness |

These are testable marketing hypotheses—not guaranteed psychological effects. No fake testimonials, fake social proof, shame triggers, false countdowns or unsupported transformation promises.

## Page hierarchy

1. **Sticky navigation:** `How it works`, `Your week`, `Premium · $7.99/mo`, and `Recover this day`.
2. **Hero:** `Your day went off track. Recover what still matters.` Supporting copy promises one concrete trade-off, not a better planner in general. The price CTA is visible without scrolling.
3. **Recovery decision:** select what derailed the day, optionally name the protected outcome, choose 5 / 15 / 30 minutes, and review Park / Protect / Next Move.
4. **Planner handoff:** carry the action and brief through same-tab session storage to `/app?mode=reset&intent=...`; keep private text out of URL parameters and analytics.
5. **Four motivation cards:** pleasure/relief → status after a real win → hope through honest evidence → protection when history shows drift.
6. **Loop:** reset → record → notice → adapt.
7. **Whole-week relevance:** Life Score and Weekly Balance explained accurately.
8. **Pricing:** Free core vs Premium's deeper reasoning/Pattern Replay/Strategy Lab. $7.99 monthly and $59.99 annual; claims about personal patterns remain gated by real history.
9. **FAQ + final CTA:** resolve the Notes alternative, usage expectations, evidence limits, and Premium differentiation.

## Product UI beyond the landing page

- First-use planner repeats the recovery decision (Park / Protect / Next Move) above the one action input, then invites the visitor to save and try that action. Premium is visible at `$7.99/month` without interrupting the free first action.
- Home's adaptive section connects today's move, tomorrow's handoff, and weekly Balance; it explains why returning helps.
- Premium screen immediately explains the paid job: interpreting recorded history and testing a change. It shows evidence count/confidence and doesn't fabricate personal insights.
- When a user comes back after absence, the experience starts from current reality rather than forcing a streak repair or overdue catch-up session.

## Pricing and funnel arithmetic

At $7.99 monthly, $100k gross MRR corresponds to roughly 12,516 active monthly subscribers before fees, taxes, refunds, failed payments and churn. Views are not visits; visits are not registrations; registrations are not paying subscribers. Measure each transition and retention cohort separately. Annual cash received is not equal to monthly recurring revenue.

## Validation plan before spending heavily on traffic

- 5–10 moderated cold-user sessions: ask visitors to state the value prop in their own words after 5 seconds, 20 seconds and a scroll.
- Confirm they can complete the Quick Reset and explain why they would return tomorrow.
- Test whether Premium's difference is clear without reading every paragraph.
- Inspect real funnels by message and channel: visitor → reset completion → first meaningful outcome → D1/D7 return → premium view → checkout → verified payment → first renewal.
- Read qualitative reasons for abandonment alongside numbers; do not optimize only for clicks if users never activate or renew.
- Treat conversion targets as hypotheses until actual cohorts establish a baseline.
