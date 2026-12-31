# January 2027 capacity and launch operations

Owner decision (2026-12-30): remain on Cloudflare Workers Free for launch, prepare an upgrade and monitor usage. Do not enable paid services or increase the AI spend cap without the owner's approval.

## What scales locally
- Daily planner, score, balance, replay, XP, badges, quick resets, local coach, weekly plan, daily challenge and rotating reflection prompts work without a generative request. Guest state is on-device.
- Exact free time-budget reads use browser-local arithmetic when supported. Entitlement-checked Deep Expert uses deterministic calculations for supported questions: time conflicts, changed time budgets, early-record uncertainty, conversion rates, paid/organic comparisons and work/commute trade-offs. Unsupported questions still use Groq/GonkaRouter.
- A local CPU benchmark is a correctness/throughput check, not concurrent production load or a measurement of the percentage of all user questions the engine understands.
- Global monetary budget and request guards remain unchanged. A 5,000 monthly request ceiling is not 5,000 guaranteed successful responses: provider limits, token caps and the conservative $1 monthly reserve can bind earlier. Keep honest fallback wording.

## Known infrastructure limits
Confirmed Workers Free in the production account dashboard on 2026-12-30. Workers/Pages Functions share 100,000 requests per UTC day; D1 allows 5M row reads/day, 100k row writes/day and a 500 MB maximum per database on Free (5 GB per account). Single-database throughput is serial and can overload before daily totals. Free-plan limits hard-fail until reset. Static assets not invoking Functions are separate. Firebase Auth has independent signing/verification quotas; review actual console usage before a significant traffic campaign.

Sources:
- https://developers.cloudflare.com/workers/platform/limits/
- https://developers.cloudflare.com/d1/platform/pricing/
- https://developers.cloudflare.com/d1/platform/limits/
- https://developers.cloudflare.com/d1/reference/faq/
- https://firebase.google.com/docs/auth/limits

## Scenario estimates, not traffic predictions
1,000,000 unique monthly visits spread evenly across 31 days = about 32,258/day. Illustrative request model:
- 20% see pricing: ~6,452 Functions/day (Dodo calls further reduced by per-edge country-specific cache).
- 10% sign in once, average 5 backend calls: ~16,129 Functions/day.
- 20% opt in to measurements, average 5 recorded events: ~32,258 Functions/day.
- 1% ask one unsupported decision question: ~323 Functions/day, excluding repeat requests and usage-refresh reads.
- Total ~55,162 Functions/day before repeated sessions, webhook deliveries, admin requests, restarts and bursts. Actual traffic mix must be measured. A 2x peak could exceed Free. Optional telemetry uses D1 writes and indexes; check actual D1 billed rows, not number of visitors.
- 1,000,000 daily active signed-in users making even 3 calls/day = 3M/day, 30x Free quota. 1M registered accounts with just 5 KB of average stored memory = 5 GB raw before indexes, seals, billing and telemetry; the current single Free database cannot hold that.

## Launch watch thresholds and response
Monitor Workers & Pages > life-pulse-app > Analytics/Functions and D1 > life-pulse-db > Metrics in Cloudflare, and Firebase Authentication usage. Review usage before traffic starts, at least every few hours on launch day, daily during early growth, and immediately after campaign spikes. Use UTC-day counters; a Lagos midnight is not the quota reset.
- At 50k Functions/day or 50k D1 writes/day, check hourly run rate and identify optional traffic. At 70k Functions/day or 70k D1 writes/day, prepare the paid upgrade and seek owner approval; at 85k, pause additional campaign bursts rather than risking checkout and account memory failures.
- At 3.5M reads/day, inspect indexed query costs. At 350 MB database size (70% of single Free database capacity), prepare shard migration and backup test. At 400 MB, avoid a growth campaign until the storage path is ready.
- Track 429/503, D1 overload and provider failure rates; confirm that guest local progress is preserved and billing remains reachable. Do not lower entitlement checks or bypass quotas. Use Dodo settlement and webhook health independently of marketing conversion events.
- Paid Workers starts at $5/month plus usage, includes 10M requests/month; additional requests and CPU/storage can be billed. Paid D1 supports up to 10 GB per DB, not unlimited. Plan user-state/seal partitioning by stable authenticated ID, preserve transaction/webhook idempotency, separate optional event aggregation from account truth. No paid plan purchase or migration is assumed.
- Test the real staging deployment with production-shaped synthetic accounts, D1 data sizes, write contention, provider disabled and quotas reached, and stepwise traffic (100, 1,000, 10,000 concurrent simulated sessions or an agreed measured target). Never load-test the production database with fake users or send real payments. Staging must have its own isolated database.

## Release gate
Dependency audit should report zero high/critical advisories; typecheck, route simulations, browser/mobile checks, production build, local capacity exercise and SEO tests must pass. After merge, inspect the production deployment SHA, public pages, region prices, guest daily challenge and authenticated paid decision success. Actual 1M-user production capacity remains unverified until a representative staged load test and the necessary account/storage tier are in place.
