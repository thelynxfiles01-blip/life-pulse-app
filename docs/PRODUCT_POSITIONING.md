# Life Pulse product thesis: recover what matters when plans break

## Positioning decision

**Life Pulse helps people recover a day that no longer fits the original plan.** It helps them decide what can wait, what must be protected, and the one action worth doing with the time they actually have left. It then records what happened so the next decision can become more realistic. It is not simply a task list, and it should not claim that a website can transform someone's life overnight.

Primary product promise:

> When your day goes off track, recover what still matters.

Supporting line:

> Park what can wait. Protect what matters. Choose one next move that fits the time you have left.

## The user problem

The target user is not everyone who owns a to-do list. The primary hypothesis is a person whose day or plan has gone off track and who is unsure what to drop, what cannot slip, and how to restart without trying to catch up on everything. Repeatedly, this person may overplan, get interrupted, avoid a difficult start, or find urgent work crowding out another important area. They already know how to write tasks down; the problem is making a defensible trade-off in the moment and learning from the gap between plan and outcome.

A person who only needs a place to remember tasks may not need Life Pulse. The product should earn a place when the user wants more than task storage.

## Four human motivations translated into product value

1. **Pleasure / immediate relief:** The no-account Quick Reset turns a disrupted day into a clear Park / Protect / Next Move decision. It is deterministic, local-first, and does not require an account or AI call.
2. **Status / visible proof:** After a real action is completed, XP and earned milestones make the user's follow-through visible. Tapping, planning or merely opening the app never earns achievement credit. Never fabricate testimonials, rankings or status signals.
3. **Hope with a path:** Honest outcomes create a usable next-day handoff and, over time, experiments that can be compared. The product offers a path, not a promise of overnight transformation.
4. **Protection / awareness of drift:** Weekly Balance helps users notice when urgent work repeatedly crowds out another important area. This appears only as a grounded signal and choice—not fear, shame or a prediction of catastrophe.

These motivations are a messaging hypothesis to test, not proven conversion drivers.

## Reward, progress, identity and near-peer status

Immediate relief remains the acquisition promise; earned progress supplies a satisfying confirmation after someone acts. A completed real move gives +15 XP immediately, a completed challenge with its required self-check gives +50 XP, and sealing a real day adds +25 XP. Honest misses do not remove XP. These values are explicit. A persistent event ledger writes each task/challenge/seal reward once, independently of the day being sealed, so XP survives refreshes and day rollover. The sealed-day record also stores the day's total for audit/history; it does not add a second copy of XP. XP and earned badge IDs are included in account-memory sync.

Badges are earned from observable behavior (first move, three wins, first seal, a verified challenge, three seals, a four-lane week, seven seals, and thirty seals). The closest unfinished milestone is shown first, with its actual count and remaining steps, so the next rung feels attainable rather than impossibly far away. An earned badge can appear on a share card, but never before its criteria are met.

The status insight is treated as **near-peer status**, not a fabricated global leaderboard: people often find a nearby milestone and a small, meaningful step more motivating than an enormous gap. The current release implements visible milestone proximity and shareable earned markers. It does **not** claim to rank a user above peers because there is no verified friend cohort or comparable peer dataset yet. A future opt-in small-circle challenge can compare participants only after actual participants consent and provide comparable, privacy-safe activity data. Never publish fake rankings, invented participant counts, or shame-based losses.

## Product loop

1. **Recover:** identify what knocked the plan off course, optionally name the outcome that must not slip, choose 5 / 15 / 30 minutes, then see what to park, protect and do next.
2. **Act and record:** save the proposed move only if it fits, try it, then record what actually happened. A completed real move earns visible progress; an honest miss is information, not a punishment.
3. **Build hope from evidence:** use the outcome to shape a more realistic next-day handoff and, when useful, a deliberate experiment.
4. **Protect what matters:** compare enough real sealed days to notice repeated friction or life-area drift. Low evidence means low confidence, not an invented warning.

No streak threat or catch-up queue is required. When users return after a gap, the app should invite them to start from where they are. Lower history means lower confidence, not invented certainty.

## Premium value

Free should deliver the immediate recovery decision: Quick Reset, Park / Protect / Next Move, a same-tab handoff to one real action, honest records and a basic weekly view. Premium at the planned $7.99/month or $59.99/year adds Deep Expert to challenge today's actual trade-off and Strategy Lab to turn that reasoning into a testable experiment. Pattern Replay is a longer-term layer and must wait for enough real history. The paid job is **a more rigorous review of today's consequential decision**, not a paywall around basic recovery or a generic AI paragraph. This day-one paid value depends on a configured, working provider and verified checkout; those must be tested before launch.

Premium can be discovered from day one. The UI must distinguish tools that unlock after verified payment from conclusions that require a meaningful personal history. Never pretend that a new account already has a learned pattern.

## The landing page conversion sequence

- **Hero:** name the off-track day and promise to recover what still matters; offer a primary recovery action and visible Premium pricing.
- **Interactive recovery decision:** choose what derailed the day, optionally name what must not slip, select 5 / 15 / 30 minutes, and show Park / Protect / Next Move without login or AI.
- **Same-tab handoff:** transfer the recovery decision and first action into the planner without exposing private task text in the URL.
- **Four motivation cards in sequence:** pleasure / immediate relief, status after a real win, hope from recorded progress, then protection when history supports a warning.
- **Loop explanation:** reset → record → notice → adapt, explaining why a return can be useful.
- **Whole-week view:** demonstrate Life Score and seven-lane Balance without implying a daily quota.
- **Pricing:** compare Free and Premium, make both prices visible, explain why someone would upgrade.
- **FAQ and final action:** address real objections without fabricated social proof, false urgency or guarantees.

## What must be measured

Separate actual video views from visits. Track landing sessions, Quick Reset starts/completions, planner handoffs, first real move saved, account registrations, first sealed outcome, D1/D7/D30 return, weekly review completion, Premium page views, checkout starts, verified subscription activation and first renewal. Segment by acquisition message and new/returning users. A view, click, sign-up or checkout attempt is not a paid subscriber or proof of retention.

## What we must prove, not assume

The message can increase attention, but only product performance and real users can validate demand. We need cold-visitor comprehension tests, real willingness-to-pay evidence, usable insight quality, and cohort retention. Traffic and conversion scenarios are planning arithmetic, not forecasts. No position or behavioral model guarantees $100k MRR from month one.
