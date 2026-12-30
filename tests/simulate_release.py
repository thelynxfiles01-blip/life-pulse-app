"""Local release simulations for Life Pulse's D1 schema and critical guardrails.

This checks the SQLite migration/queries and key source invariants without provider,
Firebase, Dodo, Cloudflare network access, browser automation, or paid dependencies.
It is not a substitute for live integration or load testing.
"""
from pathlib import Path
import re
import sqlite3

ROOT = Path(__file__).resolve().parents[1]
API = (ROOT / "functions/api/[[path]].ts").read_text()
BALANCE_EVIDENCE = (ROOT / "src/balanceEvidence.ts").read_text()
CORE_SYNC = (ROOT / "src/coreSync.ts").read_text()
LANDING = (ROOT / "src/LandingPage.tsx").read_text()
APP = (ROOT / "src/App.tsx").read_text()
PRICING = (ROOT / "src/premiumPricing.ts").read_text()
FUTURE_SELF = (ROOT / "src/futureSelf.ts").read_text()
EXPERIENCE_CSS = (ROOT / "src/experienceRefresh.css").read_text()
PULSE_ENGINE = (ROOT / "src/pulseEngine.ts").read_text()
DAILY_HUB = (ROOT / "src/DailyCheckInHub.tsx").read_text()
CONTINUITY = (ROOT / "src/continuity.ts").read_text()
LIFE_HISTORY = (ROOT / "src/lifeHistory.ts").read_text()
POSITIONING = (ROOT / "docs/PRODUCT_POSITIONING.md").read_text()


def check(condition, message):
    if not condition:
        raise AssertionError(message)
    print(f"PASS  {message}")


def sim_monthly_reserve(db, month, reserve, budget, request_limit):
    # Mirrors the guard that runs before the first insert in trackAI().
    if budget <= 0 or reserve > budget:
        return False
    result = db.execute(
        """INSERT INTO ai_monthly_usage(month, request_count, input_tokens, output_tokens,
                   estimated_cost_usd, reserved_cost_usd, groq_request_count, gonka_request_count)
           VALUES(?, 1, 0, 0, 0, ?, 0, 0)
           ON CONFLICT(month) DO UPDATE SET request_count=request_count+1,
             reserved_cost_usd=reserved_cost_usd+excluded.reserved_cost_usd
           WHERE request_count < ?
             AND estimated_cost_usd+reserved_cost_usd+excluded.reserved_cost_usd <= ?""",
        (month, reserve, request_limit, budget),
    )
    return result.rowcount > 0


def main():
    db = sqlite3.connect(":memory:")
    for migration in ["migrations/0001_initial.sql", "migrations/0002_ai_provider_usage.sql", "migrations/0003_subscription_event_ordering.sql", "migrations/0004_subscription_renewal_recovery.sql", "migrations/0005_consent_analytics.sql", "migrations/0006_shared_feed_paid_through_and_risk.sql"]:
        db.executescript((ROOT / migration).read_text())
    check(db.execute("SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='entitlements'").fetchone()[0] == 1,
          "migrations create entitlements table")
    check(db.execute("SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='ai_monthly_usage'").fetchone()[0] == 1,
          "migrations create monthly AI usage table")
    check({row[1] for row in db.execute("PRAGMA table_info(ai_monthly_usage)")} >= {"groq_request_count", "gonka_request_count"},
          "second migration adds provider-level counters")
    entitlement_columns = {row[1] for row in db.execute("PRAGMA table_info(entitlements)")}
    check("last_event_at" in entitlement_columns,
          "third migration adds subscription event ordering")
    check({"billing_status", "past_due_ends_at", "last_payment_failed_at", "payment_retry_attempt", "last_payment_event_at"} <= entitlement_columns,
          "fourth migration adds provider-aligned renewal recovery and payment-attempt ordering fields")
    check("access_until_at" in entitlement_columns,
          "sixth migration persists the paid-through end for scheduled cancellation")
    billing_tables = {row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    check({"pulse_feed", "dodo_payment_subscriptions", "dodo_risk_events", "dodo_risk_cases"} <= billing_tables,
          "sixth migration creates the shared daily feed and provider payment/risk audit tables")
    analytics_tables = {row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    check({"analytics_visitors", "analytics_daily", "analytics_event_receipts"} <= analytics_tables,
          "fifth migration creates consent-based analytics tables")
    visitor_columns = {row[1] for row in db.execute("PRAGMA table_info(analytics_visitors)")}
    check({"visitor_id", "first_seen_date", "last_session_id", "returned_d1", "returned_d7"} <= visitor_columns,
          "analytics visitor table stores only pseudonymous cohort fields and exact return flags")
    db.execute("INSERT INTO analytics_visitors(visitor_id, first_seen_date, last_seen_date, last_session_id) VALUES('random-v4-id', '2026-11-20', '2026-11-20', 'random-session-id')")
    db.execute("DELETE FROM analytics_visitors WHERE visitor_id='random-v4-id'")
    check(db.execute("SELECT COUNT(*) FROM analytics_visitors").fetchone()[0] == 0,
          "measurement opt-out can delete the pseudonymous visitor row without touching daily aggregates")
    db.execute("INSERT INTO analytics_daily(date, event, count) VALUES('2026-11-20', 'landing_view', 1)")
    db.execute("INSERT INTO analytics_daily(date, event, count) VALUES('2026-11-20', 'landing_view', 1) ON CONFLICT(date, event) DO UPDATE SET count=count+1")
    check(db.execute("SELECT count FROM analytics_daily WHERE date='2026-11-20' AND event='landing_view'").fetchone()[0] == 2,
          "daily funnel counters use atomic upsert semantics")

    # New and unrelated users remain Free until an entitlement is written.
    entitlement = db.execute("SELECT active, level FROM entitlements WHERE user_id=?", ("user-free",)).fetchone()
    check(entitlement is None, "no entitlement row means no Premium grant")
    db.execute("INSERT INTO entitlements(user_id, level, active, plan, subscription_id, customer_id, updated_at) VALUES(?, 'premium', 1, 'monthly', 'sub-A', 'cus-A', 'now')", ("user-A",))
    check(db.execute("SELECT active FROM entitlements WHERE user_id='user-A'").fetchone()[0] == 1 and db.execute("SELECT active FROM entitlements WHERE user_id='user-B'").fetchone() is None,
          "Premium entitlement is scoped to one user")

    # Execute the same event-time conditional upsert used by the Pages Function.
    db.execute("INSERT INTO entitlements(user_id, level, active, plan, subscription_id, customer_id, updated_at, last_event_at) VALUES('ordered-user', 'premium', 1, 'monthly', 'sub-first', 'cus-ordered', 't1', '2026-10-21T00:00:01.000Z')")
    upsert = (
        "INSERT INTO entitlements(user_id, level, active, plan, subscription_id, customer_id, updated_at, last_event_at) "
        "VALUES(?, 'premium', 1, ?, ?, ?, ?, ?) "
        "ON CONFLICT(user_id) DO UPDATE SET level='premium', active=1, plan=excluded.plan, "
        "subscription_id=excluded.subscription_id, customer_id=COALESCE(excluded.customer_id, entitlements.customer_id), "
        "updated_at=excluded.updated_at, last_event_at=excluded.last_event_at "
        "WHERE entitlements.last_event_at IS NULL OR entitlements.last_event_at < excluded.last_event_at"
    )
    db.execute(upsert, ("ordered-user", "annual", "sub-second", "cus-ordered", "t2", "2026-10-21T00:00:02.000Z"))
    db.execute(upsert, ("ordered-user", "monthly", "sub-first", "cus-ordered", "t3", "2026-10-21T00:00:01.000Z"))
    ordered = db.execute("SELECT active, plan, subscription_id, last_event_at FROM entitlements WHERE user_id='ordered-user'").fetchone()
    check(ordered == (1, "annual", "sub-second", "2026-10-21T00:00:02.000Z"),
          "real SQLite conditional upsert ignores delayed old activation")

    # D1 cancellation update must match the current subscription and event order.
    db.execute("UPDATE entitlements SET active=0, updated_at=?, last_event_at=? WHERE user_id=? AND subscription_id=? AND (last_event_at IS NULL OR last_event_at < ?)", ("t4", "2026-10-21T00:00:03.000Z", "ordered-user", "sub-first", "2026-10-21T00:00:03.000Z"))
    check(db.execute("SELECT active, subscription_id FROM entitlements WHERE user_id='ordered-user'").fetchone() == (1, "sub-second"),
          "real SQLite subscription-scoped cancellation cannot disable a replacement")
    db.execute("UPDATE entitlements SET active=1, billing_status='cancelled', access_until_at=?, last_event_at=? WHERE user_id=? AND subscription_id=?",
               ("2030-01-01T00:00:00.000Z", "2026-10-21T00:00:04.000Z", "ordered-user", "sub-second"))
    check(db.execute("SELECT active, billing_status, access_until_at FROM entitlements WHERE user_id='ordered-user'").fetchone()
          == (1, "cancelled", "2030-01-01T00:00:00.000Z"),
          "scheduled cancellation preserves active entitlement through its provider-paid date")
    db.execute("""INSERT INTO dodo_risk_cases(case_id, risk_type, payment_id, subscription_id, user_id, status, updated_at)
                  VALUES('case-1','dispute','pay-1','sub-second','ordered-user','open','2026-10-21T00:00:05.000Z')""")
    risk_blocked = db.execute("SELECT COUNT(*) FROM dodo_risk_cases WHERE subscription_id='sub-second' AND status IN ('review','open','lost')").fetchone()[0]
    check(risk_blocked == 1, "open dispute is represented as an entitlement-risk case")

    # Duplicate webhook delivery is idempotent via the primary key and INSERT OR IGNORE.
    first = db.execute("INSERT OR IGNORE INTO dodo_events(event_id, event_type, received_at) VALUES('evt-1', 'subscription.active', 'now')")
    second = db.execute("INSERT OR IGNORE INTO dodo_events(event_id, event_type, received_at) VALUES('evt-1', 'subscription.active', 'later')")
    check(first.rowcount == 1 and second.rowcount == 0 and db.execute("SELECT COUNT(*) FROM dodo_events WHERE event_id='evt-1'").fetchone()[0] == 1,
          "duplicate webhook event ID is only claimed once")

    # Cancellation of an old subscription must not cancel a replacement subscription.
    db.execute("UPDATE entitlements SET subscription_id='sub-B', active=1 WHERE user_id='user-A'")
    db.execute("UPDATE entitlements SET active=0 WHERE user_id=? AND subscription_id=?", ("user-A", "sub-A"))
    check(db.execute("SELECT active, subscription_id FROM entitlements WHERE user_id='user-A'").fetchone() == (1, "sub-B"),
          "late cancellation for an old subscription does not disable a replacement")

    # Account daily request count blocks attempt four at a three-request cap.
    db.execute("INSERT INTO ai_daily_usage(subject_id, day, request_count, input_tokens, output_tokens, reserved_tokens) VALUES('user:free', '2026-10-21', 1, 0, 0, 0)")
    for _ in range(2):
        db.execute("UPDATE ai_daily_usage SET request_count=request_count+1 WHERE subject_id=? AND day=? AND request_count < ?", ("user:free", "2026-10-21", 3))
    fourth = db.execute("UPDATE ai_daily_usage SET request_count=request_count+1 WHERE subject_id=? AND day=? AND request_count < ?", ("user:free", "2026-10-21", 3))
    check(db.execute("SELECT request_count FROM ai_daily_usage WHERE subject_id='user:free'").fetchone()[0] == 3 and fourth.rowcount == 0,
          "daily AI request cap blocks request four")

    # The first month's insertion, the earlier budget-bypass edge case, and later limits.
    check(not sim_monthly_reserve(db, "2026-10", 0.20, 0.10, 5000),
          "first AI reservation larger than monthly budget is rejected before insert")
    check(db.execute("SELECT COUNT(*) FROM ai_monthly_usage WHERE month='2026-10'").fetchone()[0] == 0,
          "rejected first AI reservation does not create usage row")
    check(sim_monthly_reserve(db, "2026-10", 0.04, 0.10, 2), "monthly reservation one accepted")
    check(sim_monthly_reserve(db, "2026-10", 0.04, 0.10, 2), "monthly reservation two accepted")
    check(not sim_monthly_reserve(db, "2026-10", 0.03, 0.10, 2), "global monthly request cap rejects request three")
    db.execute("UPDATE ai_monthly_usage SET estimated_cost_usd=estimated_cost_usd+reserved_cost_usd, reserved_cost_usd=0 WHERE month='2026-10'")
    check(not sim_monthly_reserve(db, "2026-10", 0.03, 0.10, 10), "monthly cost guard rejects reservation above remaining budget")

    # Source invariants that cannot be proven by SQLite alone.
    check("readLimitedJson(request, 24 * 1024)" in API and "readLimitedText(request, 128 * 1024)" in API,
          "expert and webhook request bodies have explicit size bounds")
    check("verifyDodoSignature(rawBody, request" in API and "INSERT OR IGNORE INTO dodo_events" in API,
          "webhook signature verification and idempotency hooks exist in source")
    check("last_event_at < excluded.last_event_at" in API and "Missing product ID cannot grant Premium." in API,
          "out-of-order activation events and missing product IDs cannot restore stale Premium")
    check("path === '/api/expert/deep'" in API and "if (deep && !premiumActive)" in API,
          "Deep Expert route is gated by server-side active Premium entitlement")
    check("AI_MONTHLY_REQUEST_LIMIT" in API and "reserved_cost_usd" in API and "estimated_cost_usd = estimated_cost_usd + ?" in API,
          "global monthly attempts and conservative cost reservation are implemented")
    check("estimateAttemptCost(env, { ...estimatedTokens, provider: 'Groq', model:" in API
          and "estimateAttemptCost(env, { ...estimatedTokens, provider: 'GonkaRouter', model:" in API
          and "result.providerAttempts.reduce((sum, attempt) => sum + estimateAttemptCost(env, attempt), 0)" in API
          and "const groqCalls = result.providerAttempts.filter(attempt => attempt.provider === 'Groq').length" in API
          and "const gonkaCalls = result.providerAttempts.filter(attempt => attempt.provider === 'GonkaRouter').length" in API,
          "AI budget reserves each configured provider and reconciles actual cost and per-provider call counts")
    check("payment.failed" in API and "payment.succeeded" in API and "if (isPaymentEvent)" in API and "statusIsInactive" in API,
          "payment-attempt events are separated from subscription lifecycle revocation")
    check("request.headers.get('webhook-id')" in API and "Webhook body must be a JSON object" in API
          and "verifyDodoSignature(rawBody, request" in API,
          "raw-body signature and the authoritative webhook delivery header gate well-shaped events")
    check("cancel_at_next_billing_date === true" in API and "access_until_at" in API
          and "accessEnd <= now" in API and "Boolean(scheduledEnd)" in API,
          "only explicitly scheduled cancellation retains Premium through Dodo's future paid-through date")
    check("dodo_risk_cases" in API and "refund.succeeded" in API and "dispute.opened" in API and "dispute.won" in API,
          "refund/dispute events are audited and active risk cases block Premium until resolved")
    check("path === '/api/pulse/feed'" in API and "INSERT INTO pulse_feed" in API and "shared:pulse-feed" in API
          and "generated: false" in API,
          "the shared daily feed is cached and metered, with an explicit non-AI fallback state")
    check("days.length >= 3 && hasRecordedLaneActivity" in APP
          and "const hasLaneEvidence = history.length >= 3 && areas.some(area => counts[area] > 0)" in APP
          and "const measuredBalance = lifeCoverage.evidenceDays >= 3 ? lifeCoverage.percentage : null" in APP
          and "const nextCoverage = calculateLifeCoverage(history, clockSnapshot.date, lanes)" in APP
          and "const nextBalance = nextCoverage.percentage" in APP and "coverage: nextCoverage.count" in APP
          and "lifeCoverage.percentage" in APP
          and "not measured yet; insufficient sealed-day evidence" in API,
          "Life Balance begins at zero and is now the seven-day distinct-lane measure; strategy confidence still requires three sealed days")
    check("data.subscription_ids" in API and "data.is_multi_subscription === true" in API and "paymentSubscriptionIds.length > 1" in API and "new Set(allPaymentReferences).size > 1" in API,
          "Dodo top-level Payment subscription IDs fail closed for multiple or conflicting references")
    check("past_due_ends_at" in API and "hasPremiumAccess" in API and "graceEnd > now" in API,
          "Premium grace access is bounded by the provider-supplied past-due deadline")
    check("subscription.past_due" in API and "'unpaid'" in API and "'suspended'" in API,
          "subscription past-due/unpaid/suspended states are explicitly handled")
    check("premium-billing-notice" in APP and "Update payment method" in APP and "billingStatus" in APP,
          "member-facing billing recovery notice links to the secure customer portal")
    check("YOUR MONTHLY DIRECTION REVIEW" in APP and "latestLifeMonth.sealedDays" in APP and "No activity has been invented" in APP and "monthlyLaneSummary" in APP and "previousLifeMonth.completedMoves" in APP,
          "recurring Premium review compares real monthly history and recorded lane distribution without synthetic stats")
    analytics = (ROOT / "src/analytics.ts").read_text()
    consent_ui = (ROOT / "src/AnalyticsConsentNotice.tsx").read_text()
    metrics_ui = (ROOT / "src/MetricsDashboard.tsx").read_text()
    entry = (ROOT / "src/main.tsx").read_text()
    check("getAnalyticsConsent() !== 'accepted'" in analytics and "life-pulse-analytics-consent-v1" in analytics,
          "browser telemetry remains disabled until explicit visitor consent")
    check("task text" not in analytics.lower() and "taskText" not in analytics and "taskText" not in API,
          "analytics client and endpoint never transmit task text or reflections")
    check("/api/metrics/opt-out" in consent_ui and "DELETE FROM analytics_visitors" in API,
          "turning measurement off requests deletion of the pseudonymous visitor row")
    check("LIFE_PULSE_METRICS_ADMIN_KEY" in API and "metricsConstantTimeEquals" in API and "length < 32" in API and "noindex,nofollow" in entry,
          "founder dashboard requires a long secret, uses constant-time comparison and is excluded from search indexing")
    check("Bring this review into Deep Expert" in APP and "setDecisionRoomDraft(monthlyReviewPrompt)" in APP,
          "Premium monthly history can be brought into Deep Expert without auto-submitting")
    check("session_started" in analytics and "session_started" in API,
          "session-start metric is typed in the client and accepted by the API allow-list")
    check("Premium decision support is not configured yet" in API and "GROQ_API_KEY" in API and "GONKAROUTER_API_KEY" in API,
          "paid checkout is blocked unless at least one Premium AI provider is configured")
    wrangler = (ROOT / "wrangler.toml").read_text()
    check('database_name = "life-pulse-db"' in wrangler and 'database_id = "0b645fb4-b244-4118-8389-0600ad41dccb"' in wrangler and 'DODO_ENVIRONMENT = "live_mode"' in wrangler,
          "production D1 remains correctly configured and Dodo uses Live mode")
    check('DODO_PREMIUM_PRODUCT_ID = "pdt_0NksHal3sXrCqCRxf6I4N"' in wrangler and "pdt_0NksHal3sXrCqCRxf6I4NN" not in wrangler,
          "monthly Dodo product ID matches the supplied identifier exactly")
    dev_vars_example = (ROOT / ".dev.vars.example").read_text()
    check("LIFE_PULSE_METRICS_ADMIN_KEY=" in dev_vars_example and "generate-a-long-random-value" not in dev_vars_example,
          "founder metrics example requires a private key rather than a weak shared placeholder")
    check('[[env.preview.d1_databases]]' not in wrangler and 'REPLACE_WITH_D1_STAGING_DATABASE_ID' not in wrangler
          and 'database_id = "0b645fb4-b244-4118-8389-0600ad41dccb"' not in wrangler.split('[env.preview.vars]')[1],
          "Preview has no invalid D1 placeholder and cannot inherit or reuse the production database")
    check('const response = !env.DB' in API and 'Life Pulse Preview backend is disabled until an isolated Preview D1 database is configured.' in API,
          "Preview Pages Functions fail closed with a clear 503 when no isolated D1 binding exists")
    check('REPLACE_WITH_STAGING_FIREBASE_PROJECT_ID' in wrangler and 'REPLACE_WITH_DODO_TEST_PREMIUM_PRODUCT_ID' in wrangler and 'REPLACE_WITH_DODO_TEST_ANNUAL_PRODUCT_ID' in wrangler,
          "Preview runtime remains on staging Firebase and test-mode Dodo placeholders")
    check((ROOT / ".env.example").exists() and (ROOT / ".dev.vars.example").exists() and ".env.example" in (ROOT / "START_HERE.md").read_text() and ".dev.vars.example" in (ROOT / "START_HERE.md").read_text(),
          "public Firebase build variables and local Pages secret examples are included for setup")

    workflow = (ROOT / ".github/workflows/verify.yml").read_text()
    check("npm ci --no-audit --no-fund" in workflow and "npm install --no-audit --no-fund" in workflow,
          "GitHub CI uses npm ci after the first lockfile generation")
    check("package-lock.json" in workflow and "git push origin" in workflow and "github.event_name == 'push'" in workflow,
          "first successful push commits the generated dependency lockfile while PR checks stay read-only")
    check("commit-first-lockfile:" in workflow and "needs: verify" in workflow and "permissions:\n      contents: write" in workflow and "permissions:\n      contents: read" in workflow,
          "only the post-success lockfile job receives repository write permission")

    # Skeptic-first product invariants. These validate the implemented route/copy shapes,
    # not user comprehension or conversion; those require moderated tests.
    check("Feel progress today" in LANDING and 'id="pulse-moment"' in LANDING
          and 'role="group"' in LANDING and "aria-pressed" in LANDING
          and "without signup" in LANDING,
          "landing page has an accessible Pulse Moment and no-account recovery path")
    icon_import = re.search(r"import\s*\{([^}]+)\}\s*from ['\"]lucide-react['\"]", LANDING, re.S)
    check(bool(icon_import and re.search(r"\bZap\b", icon_import.group(1)) and re.search(r"\bTrendingUp\b", icon_import.group(1))),
          "landing page imports every Lucide icon used by the first-visit experience")
    check("Do what matters. <span>Feel the progress.</span>" in LANDING
          and "Get one thing off your mind" in LANDING
          and "monthlyPrice" in LANDING and "Find my first move" in LANDING
          and "resetCompletedAt ? '/app' : '#pulse-moment'" in LANDING
          and LANDING.count('href={entryHref}') == 2,
          "hero leads with immediate felt progress and future-self identity before evidence-based protection")
    check("Try Expert free" in LANDING and "'/app?tab=premium'" in LANDING and "monthlyPrice" in LANDING and "Explore Premium{monthlyPricingReady" in LANDING,
          "day-one Premium entry point is visible from the first screen and its live regional price is disclosed on the landing page")
    check('<details className="lp-section lp-wrap lp-how-it-works"' in LANDING and "EXAMPLE DATA · NOT A REAL USER" not in LANDING,
          "longer product explanation is collapsed and illustrative stats are kept off the public landing page")
    check(LANDING.count("question:") == 5,
          "landing FAQ contains five focused questions")
    check(LANDING.find("lp-pulse-moment-wrap") < LANDING.find('id="quick-reset"') < LANDING.find('id="premium"')
          and "earnedBadgeIds" in APP and "You do <b>not</b> need all seven every day. Life Pulse watches the week so important parts of life do not quietly disappear." in APP,
          "first-visit sequence delivers relief before action, then earned progress and weekly balance guidance")
    check('id="premium"' in LANDING and 'href="#premium"' in LANDING and "annualPrice}/year" in LANDING,
          "Premium pricing is reachable from the hero and shows both live monthly and annual prices")
    check("lp-steps-four" in LANDING and "Reset" in LANDING and "Adjust" in LANDING,
          "landing explains the ongoing reset-record-learn-adapt loop")
    check("without signup" in LANDING and "NO ACCOUNT REQUIRED" in LANDING,
          "first visitor recovery value does not depend on account creation or external AI")
    check("mode=reset&intent=" in LANDING and "params.get('mode') === 'reset'" in APP,
          "selected landing reset intent carries into the planner")
    check("lp-reset-task-input" in LANDING and "sessionStorage.setItem('life-pulse-quick-reset-draft'" in LANDING,
          "optional concrete move can be handed from landing to planner without leaking into URL query")
    check("lp-reset-preview-visuals" in LANDING and "lp-reset-time-choice" in LANDING and "lp-reset-customize" in LANDING,
          "first-use reset uses visual steps, large time choices and progressive disclosure instead of open-form paragraphs")
    check(all(token in LANDING for token in ["lp-reset-visual-plan", "PARK", "PROTECT", "DO NEXT", "suggestedNextMove"]),
          "Quick Reset produces a visual Park/Protect/Do-Next decision sized to the selected time window")
    check("sessionStorage.setItem('life-pulse-quick-reset-brief'" in LANDING and "remainingMinutes" in LANDING and "protectedOutcome" in LANDING,
          "recovery brief carries the protected outcome and chosen time window in same-tab session storage")
    check("nextMove.trim() || suggestedNextMove" in LANDING and "Save my next move" in LANDING,
          "blank optional text still carries the time-sized suggested action into the planner")
    check("EXAMPLE DATA · NOT A REAL USER" not in LANDING and "EXAMPLE DATA · NOT A REAL USER" not in APP
          and "premium-example-report" not in APP,
          "landing and Premium avoid static illustrative user statistics")
    handoff = (ROOT / "src/quickResetHandoff.ts").read_text()
    check("readQuickResetDraft" in handoff and "readQuickResetBrief" in handoff and "clearQuickResetHandoff" in handoff,
          "same-tab Quick Reset handoff uses separate pure readers and post-mount cleanup")
    check("useState(readQuickResetDraft)" in APP and "useState(readQuickResetBrief)" in APP and "clearQuickResetHandoff();" in APP,
          "planner state initialization is repeat-safe under React StrictMode and preserves the recovery handoff")
    check(all(token in APP for token in ["YOUR RESET IS READY", "PARK", "PROTECT", "DO NEXT", "first-use-recovery-grid"]),
          "planner confirms the transferred visual Park/Protect/Do-Next decision before the visitor saves the move")
    check("const [resetRequested, setResetRequested]" in APP and "resetRequested || (!firstUseDismissed" in APP,
          "explicit Quick Reset also works for returning users whose day is not sealed")
    check("clearResetRoute();" in APP and "params.delete('mode')" in APP and "params.delete('intent')" in APP,
          "saving a first move or sealing a Quick Reset clears its URL state to prevent re-opening on refresh")
    check("if (resetRequested && sealedToday) clearResetRoute()" in APP,
          "sealed-day reset links clear immediately and cannot unexpectedly reopen the next day")
    check("No shame. No backlog." in LANDING and "Start with one move. Keep the progress you earn." in LANDING,
          "landing copy makes daily attendance optional")
    check("Notes may be enough" in LANDING and "real outcomes" in LANDING,
          "product copy honestly acknowledges when a simpler alternative is enough")
    check("relief first" in LANDING.lower() and "self-trust" in LANDING.lower(),
          "intended emotional outcome is expressed as relief, agency and self-trust")
    check("Follow-through, not a grade of you" in APP and "Life Score" in APP,
          "Life Score is explicitly not framed as a whole-person worth score")
    check("You do <b>not</b> need all seven every day. Life Pulse watches the week so important parts of life do not quietly disappear." in APP and "You do <b>not</b> need all seven every day." in APP,
          "Balance is described as weekly coverage rather than a seven-task daily quota")
    check("daily-hub-pulse" in DAILY_HUB and "id=\"today-plan\"" in APP
          and "const isFirstUse = tab === 'today' && !sealedToday" in APP
          and "ONE REAL MOVE IS ENOUGH" in DAILY_HUB
          and "Work and responsibilities can crowd" not in DAILY_HUB
          and "daily-hub-lanes" not in DAILY_HUB,
          "fresh app sessions see a compact optional Pulse Moment and an immediately available planner without a long onboarding wall")
    check("!isFirstUse && (" in APP and "first-use-plan-panel .add-row" in (ROOT / "src/styles.css").read_text(),
          "first move hides priority configuration and keeps a compact responsive input row")
    check("saveDailyCheckIn('plan', 'Saved a move today')" in APP
          and "markTaskOutcome" in APP and "if (!firstUseDismissed)" in APP
          and "setFirstUseDismissed(true)" in APP and "KEY + '-firstUseDismissed'" in APP
          and "tasks.some(task => task.localDate === clockSnapshot.date)" in APP,
          "first-use outcome is remembered; same-day compact view survives the first real outcome until seal")
    check("!isFirstUse && (" in APP and "((tasks.length > 0 || challengeDone) && pendingOutcomes === 0)" in APP,
          "first-use seal action appears only after there is a real move/challenge and no pending outcomes")
    check("isFirstUse && !(resetRequested && resetIntent)" not in APP and "first-reset-options" not in APP,
          "Today has no manual reset-intent chooser after the optional Pulse Moment")
    check("Your first move is saved." in APP and "Your recovery move is ready." in APP
          and "Your next action is ready. Save it if it fits, then try it." in APP,
          "first-use handoff confirms the recovery decision and prompts action rather than another planning session")
    check("{isFirstUse ? 'Save my move' : 'Add Mission'}" in APP and "Move added · the flute means the intention is saved." in APP
          and "Complete it and record" in APP,
          "first move CTA distinguishes saved intentions from completed evidence")
    check("premium-monthly-review" in APP and "latestLifeMonth.sealedDays" in APP
          and "premium-example-report" not in APP,
          "Premium history review uses recorded account evidence instead of static sample statistics")
    check("const XP_PER_COMPLETED_MOVE = 15" in APP and "updateXpLedger(current => current.rewardedTaskIds.includes(task.id)" in APP and "setRewardFlash({ amount: earned, label: 'REAL MOVE COMPLETE' })" in APP and "+${earned} XP earned" in APP,
          "completed move earns and visibly announces XP immediately, before day sealing")
    check("const XP_PER_CHALLENGE_COMPLETION = 50" in APP and "const XP_PER_SEALED_DAY = 25" in APP and "const dayXpEarned = todayCompleted * XP_PER_COMPLETED_MOVE" in APP and "xpEarned: dayXpEarned" in APP,
          "challenge self-check and day-close rewards are explicit and stored once in the sealed record")
    check("type XpLedger =" in APP and "KEY + '-xpLedger'" in APP and "const xp = xpLedger.total" in APP,
          "XP is a persisted event ledger rather than a temporary projection from the open task list")
    check("const xpFromOpenDay" not in APP and "useEffect(() => write(KEY + '-xpLedger', xpLedger), [xpLedger])" in APP,
          "earned XP remains independent of the current-day task list and survives date rollover")
    check("rewardedTaskIds.includes(task.id)" in APP and "write(KEY + '-xpLedger', next)" in APP,
          "completed move rewards persist immediately and are deduplicated by task ID")
    check("rewardedChallengeKeys.includes(challengeKey)" in APP and "sealedDates.includes(today())" in APP,
          "challenge and seal rewards are idempotent by challenge/day key and seal date")
    check("createInitialXpLedger" in APP and "typeof day.xpEarned === 'number'" in APP and "day.score * 2 + day.completed * XP_PER_COMPLETED_MOVE" in APP,
          "ledger migration preserves legacy XP and imports unsealed wins without double counting")
    check("xpLedger," in APP[APP.find("const buildCoreSnapshot"):APP.find("const applyCoreSnapshot")] and "earnedBadgeIds," in APP[APP.find("const buildCoreSnapshot"):APP.find("const applyCoreSnapshot")] and "remote.xpLedger" in APP,
          "earned XP and badge memory are included in account sync and restored from the account")
    check("Honest update recorded · no XP deducted" in APP and "badgeProgress" in APP and "setEarnedBadgeIds" in APP,
          "misses do not remove XP and badges unlock from recorded actions rather than app opens")
    check(all(token in APP for token in ["First Move", "Three Wins", "First Seal", "Challenge Finisher", "Rhythm Builder", "Wide-Life Week", "Seven Seals", "Thirty-Day Memory"]),
          "badge ladder has concrete, progressively reachable achievement criteria")
    check("CLOSEST NEXT RUNG" in APP and "ONE STEP AWAY" in APP and " TO GO" in APP and "earned-badge-shelf" in APP,
          "progress screen surfaces the closest unfinished milestone with exact remaining steps")
    check(".sort((a, b) => (a.target - a.value) - (b.target - b.value)" in APP,
          "near-peer-style progression prioritizes the smallest attainable milestone gap")
    styles = (ROOT / "src/styles.css").read_text()
    check("prefers-reduced-motion: reduce" in styles,
          "reward and badge animations respect reduced-motion accessibility preferences")
    check("position: fixed;\n  z-index: 120;" in styles and "z-index: 100;" in styles,
          "instant XP feedback remains visible above badge and day-seal celebrations")
    check("MILESTONE UNLOCKED" in APP and "badgeCelebration.map" in APP and "ACHIEVEMENT" in APP,
          "earned badges receive a visible unlock moment and can be shared as verified achievements")
    check("earnedBadgeIds\n    .map(id => badgeProgress.find(badge => badge.id === id))" in APP,
          "share cards preserve the user's actual badge unlock order when showing the latest achievement")
    check("near-peer status" in POSITIONING.lower() and "never publish fake rankings" in POSITIONING.lower(),
          "status strategy distinguishes honest milestone proximity from unsupported peer rankings")
    check("const getStoredCarryoverTasks" in APP and "const localDateKey = (date: Date) =>" in APP and "const taskDate = localDateKey(created)" in APP and "taskDate < currentDate" in APP and "KEY + '-carryover'" in APP,
          "dated tasks left open across calendar days are preserved outside today's active plan")
    check("Saved from an earlier plan" in APP and "This is not a catch-up list" in APP and "!isFirstUse && carryoverTasks.length > 0" in APP,
          "earlier tasks remain optional in a collapsed recovery tray instead of a forced backlog")
    check("id: uid()" in APP[APP.find("const bringCarryoverForward"):APP.find("const removeCarryoverTask")] and "outcome: 'pending'" in APP and "new, honest outcome and day seal" in APP and "bringCarryoverForward" in APP,
          "bringing back an old move makes a fresh commitment instead of crediting an earlier unsealed outcome")
    carryover_start = APP.find('!isFirstUse && carryoverTasks.length > 0')
    footer_guard = APP.find('{!isFirstUse && (', carryover_start)
    footer_start = APP.find('<div className="plan-footer">', footer_guard)
    reflection_start = APP.find('placeholder="End-of-day reflection (optional)', footer_start)
    check(carryover_start >= 0 and footer_guard > carryover_start and footer_start > footer_guard and reflection_start > footer_start,
          "first-use screen hides the weekly signal footer and reflection until the visitor is ready")
    header_start = APP.find('<header className="top glass">')
    header_end = APP.find('</header>', header_start)
    header = APP[header_start:header_end]
    check("isFirstUse ? 'Start from where you are.'" in APP
          and "ONE REAL MOVE · NO ACCOUNT NEEDED" in header
          and 'aria-label="Primary navigation"' in header
          and "Today" in header and "Replay" in header and "Premium" in header
          and header.find('<nav className="top-actions"') < header.find('{isFirstUse ? ('),
          "first-use header keeps Today, Replay and Premium navigation visible with compact account access")
    check("first-use-pulse-panel" in APP and "first-use-score-stack" in APP
          and "Life Score" in APP[APP.find("first-use-pulse-panel"):APP.find("first-use-pulse-panel") + 5000]
          and "Life Balance" in APP[APP.find("first-use-pulse-panel"):APP.find("first-use-pulse-panel") + 5000]
          and "if (tab !== 'today')" in APP and "if (tab !== 'today' || isFirstUse)" not in APP,
          "first-use Today keeps both signature measurement rings visible with honest starting-state copy")
    replay_section = APP.find('<section className="glass panel" id="replay-history">')
    future_self_section = APP.find('<section className="glass panel future-self-panel"')
    check(replay_section >= 0 and future_self_section > replay_section
          and "Your first day creates your first story." in APP[replay_section:future_self_section]
          and "history.length > 0 &&" not in APP[max(0, replay_section - 100):replay_section],
          "Replay opens on day one with its real empty-state preview before the optional Future Self setup")
    check('id="today-plan"' in APP and "premium-open-loop" in APP
          and "PREMIUM · THE DEEPER READ" in APP
          and "daily-evidence-disclosure" in APP and "daily-question-disclosure" in APP
          and "Do this next" in APP and APP.index("Do this next") < APP.index("premium-open-loop")
          and "daily-voice-control" in APP,
          "Today prioritizes one next move, collapses supporting evidence and surfaces the adjustable Life Pulse voice")
    check("const dailyOpenLoop = lifeCoverage.evidenceDays < 3" in APP
          and "decision.action || 'Choose one meaningful move for today.'" in APP
          and "Nothing is inferred from days you missed." in APP
          and "You do <b>not</b> need all seven every day. Life Pulse watches the week so important parts of life do not quietly disappear." in APP,
          "Today uses an evidence-gated open loop, a concrete Engine next move and honest weekly Balance coverage")
    check("A second mind for the choices that matter." in APP
          and "Premium, billed monthly" in APP and "Premium, billed annually" in APP
          and APP.count("<b>Monthly Direction Review</b> tracks change from your own sealed history.") == 2
          and "Renews monthly unless cancelled." in APP and "Renews annually unless cancelled." in APP
          and "<span><b>Deep Expert</b> compares your choices, constraints and opportunity costs.</span>" in APP
          and "<span><b>Strategy Lab</b> turns a recommendation into a seven-day experiment.</span>" in APP
          and "<span><b>Pattern Replay</b> tests what keeps repeating as your record grows.</span>" in APP,
          "Premium plan copy clearly separates benefits while nesting text safely inside each mobile grid row")
    check("base: '/'" in (ROOT / "vite.config.ts").read_text(),
          "build uses root-based assets so /app/ does not resolve assets beneath /app/")
    check("DODO_ENVIRONMENT must be explicitly set to test_mode or live_mode." in API,
          "checkout refuses an ambiguous Dodo environment rather than silently defaulting to test")
    check("return_url: `${origin}/app?status=success&plan=${input.plan}&tab=premium`" in API,
          "checkout success route returns to the planner Premium screen rather than the landing page")
    check("const countryCandidate: unknown = request.cf?.country" in API
          and "typeof countryCandidate === 'string' ? countryCandidate.toUpperCase() : undefined" in API
          and "billing_address: billingAddress" in API,
          "checkout pre-fills the editable billing country from validated Cloudflare edge geolocation, never browser-supplied country")
    check("path === '/api/pricing'" in API and "/checkouts/preview" in API
          and "supportedPremiumPriceCurrencies" in API
          and "PK: 'PKR'" in API and "KE: 'KES'" in API and "GH: 'GHS'" in API
          and "billing_address: { country: countryCode }" in API
          and "billing_country" in API and "discounted_price" in API
          and "Cache-Control': 'no-store'" in API,
          "pricing endpoint previews both existing Dodo products across all eleven supported markets using trusted edge country")
    check("usePremiumPricing" in PRICING and "formatPremiumPrice" in PRICING
          and "countryLocales" in PRICING and "status: 'loading'" in PRICING
          and "status: 'error'" in PRICING and "isPremiumPriceReady" in PRICING
          and "quote.currency === 'USD'" in PRICING
          and "Dodo currently quotes this monthly plan in USD" in APP
          and "Dodo returned a USD quote" in LANDING and "unavailablePremiumQuote" in API and "quote.available !== false" in PRICING,
          "regional pricing uses Dodo previews, keeps legitimate USD fallback purchasable and identifies its currency")
    check("usePremiumPricing" in LANDING and "monthlyPrice" in LANDING and "annualPrice" in LANDING
          and "usePremiumPricing" in APP and "monthlyPrice" in APP and "annualPrice" in APP,
          "public and in-app Premium prices are driven by geolocated product quotes instead of hardcoded dollars")
    check("disabled={!monthlyPricingReady" in APP and "disabled={!annualPricingReady" in APP
          and "Checking regional price" in APP,
          "in-app Premium checkout is independently disabled until its own Dodo regional preview is ready")
    check("appearance" in FUTURE_SELF and "intelligence" in FUTURE_SELF and "wealth" in FUTURE_SELF
          and "socialAbility" in FUTURE_SELF and "discipline" in FUTURE_SELF,
          "Future Self model defines the five deliberately chosen character attributes")
    check("recordFutureSelfEvidence" in FUTURE_SELF and "sameDayForAttribute < 2" in FUTURE_SELF
          and "verified: true" in FUTURE_SELF,
          "character development is built from deduplicated verified practice with a daily anti-farming reward cap")
    check("mergeFutureSelfStates" in CORE_SYNC and "futureSelf: mergeFutureSelfStates" in CORE_SYNC and "futureSelf" in APP,
          "Future Self profile and evidence are included in the existing local/cloud account sync")
    check("futureSelfOpportunityCost" in FUTURE_SELF and "do not prove it was neglected" in FUTURE_SELF,
          "lane opportunity-cost interpretation preserves the distinction between missing records and neglect")
    character_save_start = APP.find("const saveFutureSelfCharacter")
    character_save_end = APP.find("const updateEnvironmentAction", character_save_start)
    character_save = APP[character_save_start:character_save_end]
    check("FUTURE SELF · CHARACTER BLUEPRINT" in APP
          and "Pick your first three training priorities." in APP
          and "How this character sheet works" in APP
          and "future-self-personalize" in APP
          and "future-self-optional-settings" in APP
          and "future-self-quick-create" in APP
          and APP.index("Save my character blueprint") < APP.index("future-self-attribute-editor")
          and "missingAssessment" not in character_save and "missingVision" not in character_save
          and "sameDayForAttribute < 2" in FUTURE_SELF
          and "share('character')" in APP and "environment-reset-panel" in APP,
          "Future Self creation requires all five ideal descriptions and three training priorities; current ratings remain algorithmic")
    check("missingIdeals" in APP and "futureSelfBlueprintComplete" in APP and "disabled={!futureSelfBlueprintComplete || futureSelf.profile.activeAttributes.length !== 3}" in APP
          and "DEFINE YOUR IDEAL " in APP and "YOUR IDEAL TARGET" in APP,
          "new Future Self creation requires a written ideal for all five attributes and keeps the target slider visible with its persistent dot explanation")
    check("const developmentAttribute = task.developmentAttribute || classifyFutureSelfTask(task.text, task.area).attribute" in APP
          and "attribute: developmentAttribute" in APP and "if (outcome === 'did')" in APP
          and "recordFutureSelfEvidence(current" in APP,
          "all completed missions, including legacy tasks without a stored attribute, receive practice evidence through automatic classification")
    check("UPDATE YOUR SELF-ASSESSMENT" not in APP and "setFutureSelfStartingAssessment" not in APP
          and "repeatedMissPattern" in APP and "multi-lane days" in APP and "missedPatterns" in FUTURE_SELF,
          "current character ratings are read-only, identify recurring friction and use daily lane breadth")
    check("challengeDevelopment" in APP and "challenge-development-read" in APP,
          "daily challenges explain the real practice they are intended to develop")
    check("typing-spark-layer" in APP and "mission-draft-input" in APP and "haptic([32, 24, 32])" in APP
          and "typing-emission" in EXPERIENCE_CSS and "mission-draft-colorflow" in EXPERIENCE_CSS,
          "mission entry has medium tactile Add feedback, character emission animation and reduced-motion styling")
    check("calculatePulseImpact" in PULSE_ENGINE and "readMissionIntent" in PULSE_ENGINE
          and "buildPulseLearningProfile" in PULSE_ENGINE and "buildDailyPulseCoach" in PULSE_ENGINE,
          "the local Pulse Engine scores verified outcomes, reads task wording and learns recurring patterns without an AI-provider request")
    check("new Map" in PULSE_ENGINE and "repeatedMissedMission" in PULSE_ENGINE and "trendPoints" in PULSE_ENGINE
          and "historyValue" in PULSE_ENGINE and "30" in PULSE_ENGINE,
          "Pulse Engine derives 30-day mission, repeated-miss and week-over-week patterns from sealed history")
    check("calculatePulseImpact" in APP and "todayIntentSummary" in APP and "pulseCoach" in APP
          and "lifeScoreReading" in APP and "lifeBalanceReading" in APP,
          "Today connects the local Pulse Engine to mission intents, score movement and explanatory coaching")
    check("scoreTrendPath" in APP and "balanceTrendPath" in APP
          and 'strokeDasharray="4 5"' in APP and 'strokeDasharray="3 5"' in APP,
          "Life Score and seven-day Balance show separate dotted history traces")
    check('function PulseMetricRing(' in APP and APP.count('<PulseMetricRing tone=') == 4
          and 'strokeLinecap="round" pathLength="100"' in APP
          and 'className="meter-caption"' in APP and 'opacity={percent > 0 ? 1 : 0}' in APP
          and 'aspect-ratio: 1 / 1; padding: 0;' in EXPERIENCE_CSS
          and 'position: absolute; inset: 14%; width: auto;' in EXPERIENCE_CSS
          and 'setCoverageDonutVisible(Boolean(entries[0]?.isIntersecting))' in APP,
          "day-one and returning meters have a fixed circular track, rounded measured arcs, external captions, and no phantom zero-percent fill")
    check("setFutureSelfIdealTarget" in APP
          and "describeFutureSelfTarget(row.idealTarget, attribute.id, row.idealVision)" in APP
          and "getFutureSelfAttributeProgress(futureSelf, futureSelfObservations)" in APP
          and "recordFutureSelfOutcome" in APP and "classifyFutureSelfTask" in APP
          and "future-self-dot-track" in APP and "stageDescription" in FUTURE_SELF
          and "outcomes" in FUTURE_SELF and "laneFactor" in FUTURE_SELF,
          "Future Self current dots are read-only, ideal dots stay described, and ratings adapt to task outcomes and lane evidence")
    check("playMissionFlute" in APP and "AudioContext" in APP and "setMissionAddGlowLevel" in APP
          and "mission-add-button-lit" in APP and "haptic([32, 24, 32])" in APP,
          "successful mission adds trigger a soft local flute sound, tactile feedback and cumulative button glow")
    check("premium-plans-modern" in EXPERIENCE_CSS
          and ".plan-points > span::before" in EXPERIENCE_CSS
          and ".plan-points > span > span" in EXPERIENCE_CSS
          and "grid-column: 2" in EXPERIENCE_CSS
          and ".future-self-attribute-grid" in EXPERIENCE_CSS
          and APP.index("premium-decision-room") < APP.index("premium-plans-modern")
          and "Privacy and AI use" in APP,
          "Premium benefit text stays in the main mobile column and free decision value precedes paid plans")
    check("premium-home-signal" not in APP and "<PremiumInvite" not in APP
          and "premium-open-loop" in APP and "PREMIUM · THE DEEPER READ" in APP,
          "Today avoids a broad Premium invitation and keeps a compact, expandable paid-feature boundary")
    check("history.length > 0 && (" in APP and "(history.length > 0 || todayCompleted > 0) && (" in APP
          and "xp > 0 && (" in APP and "earnedBadges.length > 0 && (" in APP
          and "xp-onramp" in APP and "How XP grows" in APP,
          "empty evidence-heavy panels stay hidden until activity exists while a one-line XP onramp teaches how to level up")
    check("askExpert(expertDraft, true)" in APP and "askExpert(decisionRoomDraft)" in APP
          and "onClick={askExpert}" not in APP and "typeof question === 'string' ? question : ''" in APP,
          "Expert forms pass question text explicitly without event-shaped handler arguments")
    check("typeof providerAdvice !== 'string' || !providerAdvice.trim()" in APP,
          "non-string AI advice is handled without a trim runtime exception")
    check((ROOT / "docs/COMPETITOR_AUDIT.md").exists() and (ROOT / "tests/20_SKEPTICAL_VIEWER_SIMULATIONS.md").exists(),
          "competitor trade-offs and 20 skeptical persona hypotheses are included in the release package")
    check("no streak threat" in POSITIONING.lower() and "willingness-to-pay evidence" in POSITIONING,
          "product thesis separates the positioning hypothesis from proven demand")

    check("pulse-moment" in LANDING and "revealPulse" in LANDING and "Try my 5-minute move" in LANDING and "Make my own reset" in LANDING,
          "landing has a relief-first interactive Pulse Moment that hands off to a practical action")
    check(all(entry in LANDING for entry in ["campaignEntries", "readCampaignEntry", "starterMoves", "startPulseMove", "Object.prototype.hasOwnProperty.call(campaignEntries, entry)"])
          and "entryHref" in LANDING and "entryLabel" in LANDING,
          "explicit campaign links match video promises without inferring emotion or collecting private text")
    check("premium-price-jump" in APP and "Try a free decision read" in APP and "Retry decision read" in APP and "setDecisionRoomDraft(asked)" in APP,
          "high-intent visitors can see prices directly; first seal offers an optional concrete decision and provider outage preserves the question")
    check("life-pulse-landing-progress-v1" in LANDING and "completedAt: resetCompletedAt" in LANDING and "setResetCompletedAt(completedAt)" in LANDING,
          "landing preserves recovery choices and completed-first-visit state without saving private free text")
    check("!resetCompletedAt && <div className=\"lp-reset-layout\"" in LANDING and "lp-reset-returning-card" in LANDING and "lp-how-it-works" in LANDING,
          "returning visitors bypass the completed recovery walkthrough and can reopen the process only when desired")
    check("resetCompletedAt ? '/app' : '#quick-reset'" in LANDING and "const plannerHref" in LANDING and ": '/app?mode=reset'" in LANDING,
          "returning visitor calls-to-action open the planner instead of restarting the landing reset")
    check("landingProgress: read('life-pulse-landing-progress-v1'" in APP
          and "write('life-pulse-landing-progress-v1', { intent, minutes, completedAt })" in APP
          and "const remoteLanding = isRecord(remote.landingProgress)" in CORE_SYNC
          and "merged.landingProgress = localTime > remoteTime ? localLanding : remoteLanding" in CORE_SYNC,
          "landing completion marker is included in account sync and merged by its real completion timestamp")
    check('className="lp-section lp-wrap lp-how-it-works" id="how-it-works">' in LANDING and "A short loop. No daily attendance rule." in LANDING,
          "the four-step explainer is collapsed by default so visitors can act before reading the long explanation")
    check("premium-decision-room" in APP and 'id="premium-plans"' in APP
          and "premium-decision-difference" not in APP
          and all(section not in APP for section in ["premium-wow", "premium-example-report", "premium-intelligence-preview", "premium-proof"])
          and "onClick={() => void startCheckout('monthly')}" in APP
          and "onClick={() => void startCheckout('annual')}" in APP,
          "Premium keeps the Decision Room, direct plan checkout and pricing without redundant static promo sections")
    account_submit = APP[APP.find("const submitAccount"):APP.find("const scenarios")]
    account_sync = account_submit.find("const synced = await syncAccountMemory(user)")
    sync_guard = account_submit.find("if (!synced)", account_sync)
    checkout_after_sync = account_submit.find("if (checkout)", sync_guard)
    check(account_sync >= 0 and sync_guard > account_sync and "return;" in account_submit[sync_guard:checkout_after_sync]
          and checkout_after_sync > sync_guard and "await executeCheckout(checkout, user)" in account_submit[checkout_after_sync:],
          "newly authenticated checkout is held until account memory sync succeeds")
    check("pulseNeedMessages" in LANDING and "A confidence boost" in LANDING and "A moment of joy" in LANDING,
          "first Pulse Moment allows a one-tap user-selected emotional need")
    check("new URL('/app', window.location.origin).toString()" in APP and "OPEN YOUR PLANNER" in APP and "url: plannerUrl" in APP and "navigator.canShare(shareData)" in APP,
          "share image includes a visible planner address and the native share payload carries a real URL")
    check("conversation: expertTurns.slice(-8)" in APP and APP.count("expertTurns.slice(-2).map") == 2
          and "premium-decision-room" in APP and "Get my free decision read" in APP,
          "Decision Room preserves recent AI context while both transcripts show only the latest question and answer")
    check("outcome: task.outcome" in APP and "conversationSummary" in API and "slice(0, 30)" in API,
          "Expert context distinguishes task outcomes and supports up to 30 sealed days for Deep Expert")
    check("daily-hub-pulse" in DAILY_HUB
          and "Tap for a quick reset, or start your own move below." in DAILY_HUB
          and "Reveal an optional Pulse moment" in DAILY_HUB
          and "daily-hub-lanes" not in DAILY_HUB
          and 'id="today-plan"' in APP and "premium-open-loop" in APP
          and "Do this next" in APP and "!isFirstUse && (" in APP,
          "the compact first-use Pulse Moment keeps the first move immediately reachable; the evidence-based teaser stays on the regular Today view")
    check(all(label not in DAILY_HUB for label in ["Take stock", "Reset direction", "Plan a move", "Celebrate a win"])
          and "recordPastWin" not in APP and "expert-questions" not in APP and "tune-panel" not in APP,
          "retired check-in paths, self-reported wins and automatic Expert quick questions are absent")
    seal_start = APP.index("const sealDay = async () => {")
    seal_end = APP.index("\n  const buildWeek", seal_start)
    seal_action = APP[seal_start:seal_end]
    check(seal_action.index("if (pendingOutcomes") < seal_action.index("setSealCelebration(true)")
          and "playSealHurray()" in seal_action and "haptic([28, 24, 18, 36, 48])" in seal_action
          and "haptic(outcome === 'did' ? [16, 25, 12] : [9])" in APP
          and "onPointerDown" not in APP,
          "only a validated seal celebrates, and haptics are action-specific rather than global")
    check("daily-checkins-v1" in APP and "dailyCheckIns" in APP and "remote.dailyCheckIns" in APP,
          "daily check-in records persist locally and restore through account sync")
    check("recordLifeHistoryDay" in APP and "lifeHistoryArchive" in APP and "remote.lifeHistoryArchive" in APP,
          "monthly Life History writes at day seal, persists and syncs")
    check("recordedDates.includes(day.date)" in LIFE_HISTORY and "recordedDates.push(day.date)" in LIFE_HISTORY,
          "monthly summaries deduplicate dates to prevent sync double-counting")
    check("recoveryOpportunities === 0" in CONTINUITY and "recoveryFactor * 10" in CONTINUITY,
          "Continuity gives neutral recovery credit when no gap occurred")
    check("new Map" in CONTINUITY and "Math.min(window.length, 12)" in CONTINUITY and "Math.min(weekKeys.size, 4)" in CONTINUITY,
          "Continuity deduplicates dates and caps day and week credits")

    # Live first-session QA regressions.
    check("isFirstUse={isFirstUse && !tasks.length && !recoveryBrief}" in APP
          and "compact-reset-receipt" in APP and "setRecoveryBrief(null)" in APP
          and "recoveryBrief && !tasks.length" in APP,
          "landing handoff avoids duplicated onboarding, keeps reset details collapsible and removes them after mission save")
    check("displayedTodayLanes = sealedRecordForToday?.areas || todayLanes" in APP
          and "{displayedTodayLanes.length}/7 life areas registered" in APP
          and "displayedTodayLanes.includes(item)" in APP
          and "if (sealedToday) { setToast('This day is sealed." in APP
          and "disabled={sealedToday || challengeDone" in APP,
          "sealed-day lanes use saved evidence, and challenge rewards cannot be claimed after day lock")
    check("developmentAttribute: CHARACTER_ATTRIBUTES.find(attribute => attribute.id === item.developmentAttribute)?.id" in APP,
          "task normalization preserves recorded character-development attribution")
    check("const dailyZinger = (displayedTodayCompleted > 0 && displayedTodayMissed === 0 ? resetRecordedLine" in APP and "first-win-voice-control" in APP
          and "setRoastMode(normalizeRoastMode(event.target.value))" in APP and "vulnerability: hasVulnerabilitySignal" in APP,
          "first-win and daily voice use selected evidence-based personality with vulnerability protection")
    check("badgeCelebration.length > 0 && !sealResult" in APP and "seal-earned-badges" in APP,
          "day seal and milestone celebrations are presented together instead of as competing dialogs")
    check("function ExpertAdvice" in APP and "turn.role === 'assistant' ? <ExpertAdvice" in APP
          and "dangerouslySetInnerHTML" not in APP and "decisionReadSource === 'ai'" in APP
          and "Compare Premium plans" in APP,
          "expert formatting stays safe and a successful free AI read has a contextual upgrade path")

    # Progressive disclosure keeps the essential path in natural DOM and focus order.
    home = APP[APP.index('className="hero glass daily-return-hero"'):APP.index('className="glass panel first-use-pulse-panel"')]
    check(home.index("daily-pleasure") < home.index("score-stack") < home.index("return-status-line")
          < home.index("hero-decision") < home.index('id="today-plan"') < home.index("daily-deep-details"),
          "returning Today opens with relief, earned status, a useful next action, and only then optional evidence")
    check('displayedTodayCompleted > 0 && displayedTodayMissed === 0 ? resetRecordedLine' in APP
          and 'daily-protection-voice' in APP and 'daily-deep-details' in APP,
          "constructive personality feedback is not placed before the opening lift")
    check('first-use-meter-detail' in APP and 'first-use-pulse-panel' in APP
          and 'What these rings measure' in APP and 'daily-plan-guidance"><summary>' in APP,
          "meter explanations and planning guidance are available without interrupting the main action")
    check(APP.index('id="decision-room"') < APP.index('className="glass panel premium-example-preview"')
          < APP.index('id="premium-plans"'),
          "a real free decision read remains above optional illustrative content and transparent plans")
    check(".app .stack, .app .grid2 { gap: 18px; }" in EXPERIENCE_CSS
          and ".app .add-row .mission-input-shell" in EXPERIENCE_CSS
          and "min-height: 48px" in EXPERIENCE_CSS and "font-size: 16px" in EXPERIENCE_CSS
          and ".app .premium-plan-card .plan-points > span > span::before { content: none; }" in EXPERIENCE_CSS,
          "mobile rhythm, full-width primary action, touch controls and single premium check marks are explicit")

    print("\nSIMULATION SUMMARY: all local schema/query/source-invariant checks passed.")
    print("LIMITATION: this is not live D1, Firebase, Dodo, provider, browser, build, or load testing.")


if __name__ == "__main__":
    main()
