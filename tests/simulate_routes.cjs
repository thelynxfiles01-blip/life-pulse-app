/*
 * Runtime route simulations for selected Life Pulse Cloudflare Pages Functions.
 * Uses an in-memory D1-compatible test double and signed test tokens; no provider,
 * Firebase, Dodo, Cloudflare account, or real customer data is contacted.
 * This is not live-integration or concurrency/load testing.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const { webcrypto } = require('node:crypto');

if (!globalThis.crypto) globalThis.crypto = webcrypto;
const root = path.resolve(__dirname, '..');
const sourcePath = path.join(root, 'functions', 'api', '[[path]].ts');
const source = fs.readFileSync(sourcePath, 'utf8');
const personalityPath = path.join(root, 'src', 'personality.ts');
const personalitySource = fs.readFileSync(personalityPath, 'utf8');
const personalityCompiled = ts.transpileModule(personalitySource, {
  fileName: personalityPath,
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;
const personalityModule = { exports: {} };
new Function('exports', 'module', personalityCompiled)(personalityModule.exports, personalityModule);
const weeklyPlanPath = path.join(root, 'src', 'weeklyPlan.ts');
const weeklyPlanCompiled = ts.transpileModule(fs.readFileSync(weeklyPlanPath, 'utf8'), {
  fileName: weeklyPlanPath,
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;
const weeklyPlanModule = { exports: {} };
new Function('exports', 'module', weeklyPlanCompiled)(weeklyPlanModule.exports, weeklyPlanModule);

const futureSelfPath = path.join(root, 'src', 'futureSelf.ts');
const futureSelfCompiled = ts.transpileModule(fs.readFileSync(futureSelfPath, 'utf8'), {
  fileName: futureSelfPath,
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;
const futureSelfModule = { exports: {} };
new Function('exports', 'module', futureSelfCompiled)(futureSelfModule.exports, futureSelfModule);

const coreSyncPath = path.join(root, 'src', 'coreSync.ts');
const coreSyncCompiled = ts.transpileModule(fs.readFileSync(coreSyncPath, 'utf8'), {
  fileName: coreSyncPath,
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;
const coreSyncModule = { exports: {} };
new Function('exports', 'module', 'require', coreSyncCompiled)(coreSyncModule.exports, coreSyncModule, request => {
  if (request === './weeklyPlan' || request === './weeklyPlan.js') return weeklyPlanModule.exports;
  if (request === './futureSelf' || request === './futureSelf.js') return futureSelfModule.exports;
  throw new Error(`Unexpected core-sync import in route simulation: ${request}`);
});
const decisionBudgetPath = path.join(root, 'src', 'decisionTimeBudget.ts');
const decisionBudgetModule = { exports: {} };
new Function('exports', 'module', ts.transpileModule(fs.readFileSync(decisionBudgetPath, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText)(decisionBudgetModule.exports, decisionBudgetModule);
const decisionEvidencePath = path.join(root, 'src', 'decisionEvidence.ts');
const decisionEvidenceModule = { exports: {} };
new Function('exports', 'module', ts.transpileModule(fs.readFileSync(decisionEvidencePath, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText)(decisionEvidenceModule.exports, decisionEvidenceModule);
const compiled = ts.transpileModule(source, {
  fileName: sourcePath,
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  reportDiagnostics: true,
});
const syntaxErrors = (compiled.diagnostics || []).filter(x => x.category === ts.DiagnosticCategory.Error);
assert.equal(syntaxErrors.length, 0, 'Cloudflare API source must transpile without syntax errors');
const moduleObj = { exports: {} };
new Function('exports', 'module', 'require', compiled.outputText)(moduleObj.exports, moduleObj, request => {
  if (request === '../../src/personality') return personalityModule.exports;
  if (request === '../../src/coreSync') return coreSyncModule.exports;
  if (request === '../../src/decisionTimeBudget') return decisionBudgetModule.exports;
  if (request === '../../src/decisionEvidence') return decisionEvidenceModule.exports;
  throw new Error(`Unexpected module import in route simulation: ${request}`);
});
const onRequest = moduleObj.exports.onRequest;
assert.equal(typeof onRequest, 'function', 'exported Pages Functions handler exists');

const b64url = value => Buffer.from(value).toString('base64url');
const enc = new TextEncoder();

class MockD1 {
  constructor() { this.entitlements = new Map(); this.events = new Map(); this.states = new Map(); this.seals = new Map(); this.daily = new Map(); this.monthly = new Map(); this.analyticsVisitors = new Map(); this.analyticsDaily = new Map(); this.analyticsReceipts = new Map(); this.paymentSubscriptions = new Map(); this.riskEvents = new Map(); this.riskCases = new Map(); this.pulseFeeds = new Map(); this.failNextEntitlementWrite = false; }
  prepare(sql) {
    const owner = this;
    return { first: async () => owner.first(sql, []), run: async () => owner.run(sql, []), all: async () => owner.all(sql, []), bind(...args) { return { first: async () => owner.first(sql, args), run: async () => owner.run(sql, args), all: async () => owner.all(sql, args) }; } };
  }
  async first(sql, a) {
    if (/SELECT event_id FROM analytics_event_receipts/.test(sql)) return this.analyticsReceipts.has(a[0]) ? { event_id: a[0] } : null;
    if (/SELECT first_seen_date, last_session_id, returned_d1, returned_d7 FROM analytics_visitors/.test(sql)) {
      const row = this.analyticsVisitors.get(a[0]);
      return row ? { first_seen_date: row.first_seen_date, last_session_id: row.last_session_id, returned_d1: row.returned_d1, returned_d7: row.returned_d7 } : null;
    }
    if (/SELECT COUNT\(\*\) AS total FROM analytics_visitors/.test(sql)) {
      let total = this.analyticsVisitors.size;
      if (/live_paid_date=first_seen_date/.test(sql)) total = [...this.analyticsVisitors.values()].filter(row => row.first_seen_date >= a[0] && row.first_seen_date <= a[1] && row.live_paid_date === row.first_seen_date).length;
      else if (/first_seen_date BETWEEN/.test(sql)) total = [...this.analyticsVisitors.values()].filter(row => row.first_seen_date >= a[0] && row.first_seen_date <= a[1]).length;
      else if (/premium_viewed_date BETWEEN/.test(sql)) total = [...this.analyticsVisitors.values()].filter(row => row.premium_viewed_date >= a[0] && row.premium_viewed_date <= a[1]).length;
      else if (/monthly_checkout_date BETWEEN/.test(sql)) total = [...this.analyticsVisitors.values()].filter(row => row.monthly_checkout_date >= a[0] && row.monthly_checkout_date <= a[1]).length;
      else if (/annual_checkout_date BETWEEN/.test(sql)) total = [...this.analyticsVisitors.values()].filter(row => row.annual_checkout_date >= a[0] && row.annual_checkout_date <= a[1]).length;
      else if (/live_paid_date BETWEEN/.test(sql)) total = [...this.analyticsVisitors.values()].filter(row => row.live_paid_date >= a[0] && row.live_paid_date <= a[1]).length;
      return { total };
    }
    if (/SELECT COALESCE\(SUM\(count\), 0\) AS total FROM analytics_daily/.test(sql)) {
      const total = [...this.analyticsDaily.values()].filter(row => row.event === 'session_started' && row.date >= a[0] && row.date <= a[1]).reduce((sum, row) => sum + row.count, 0);
      return { total };
    }
    if (/SELECT COUNT\(\*\) AS eligible, COALESCE\(SUM\(returned_d1\)/.test(sql)) return { eligible: 0, returned: 0 };
    if (/SELECT COUNT\(\*\) AS eligible, COALESCE\(SUM\(returned_d7\)/.test(sql)) return { eligible: 0, returned: 0 };
    if (/SELECT name FROM sqlite_master/.test(sql)) return { name: 'entitlements' };
    if (/SELECT subscription_id, user_id FROM dodo_payment_subscriptions WHERE payment_id/.test(sql)) {
      const row = this.paymentSubscriptions.get(a[0]);
      return row ? { subscription_id: row.subscription_id, user_id: row.user_id } : null;
    }
    if (/SELECT status, content, provider, lease_until FROM pulse_feed/.test(sql)) return this.pulseFeeds.get(a[0]) || null;
    if (/SELECT user_id, plan, active, last_event_at FROM entitlements WHERE subscription_id/.test(sql)) {
      for (const e of this.entitlements.values()) {
        if (e.subscription_id === a[0]) return { user_id: e.user_id, plan: e.plan, active: e.active, last_event_at: e.last_event_at || null };
      }
      return null;
    }
    if (/SELECT user_id, level, active, plan, subscription_id, customer_id, updated_at, last_event_at, billing_status, past_due_ends_at, last_payment_failed_at, payment_retry_attempt, last_payment_event_at, access_until_at/.test(sql)) {
      const row = this.entitlements.get(a[0]);
      const riskBlocked = [...this.riskCases.values()].some(item =>
        item.subscription_id === row?.subscription_id && ['review', 'open', 'lost'].includes(item.status)
      );
      return row ? { billing_status: 'active', payment_retry_attempt: 0, access_until_at: null, risk_blocked: 0, ...row, risk_blocked: riskBlocked ? 1 : 0 } : null;
    }
    if (/SELECT state_json, updated_at FROM user_state WHERE user_id/.test(sql)) return this.states.get(a[0]) || null;
    if (/SELECT state_json FROM user_state WHERE user_id/.test(sql)) {
      const state = this.states.get(a[0]);
      return state ? { state_json: state.state_json } : null;
    }
    if (/SELECT local_date, timezone, sealed_at, life_pulse_day_number FROM user_seals WHERE user_id/.test(sql)) {
      return [...this.seals.values()]
        .filter(row => row.user_id === a[0])
        .sort((left, right) => right.sealed_at.localeCompare(left.sealed_at))[0] || null;
    }
    if (/SELECT timezone, sealed_at FROM user_seals WHERE user_id/.test(sql)) {
      return [...this.seals.values()]
        .filter(row => row.user_id === a[0])
        .sort((left, right) => right.sealed_at.localeCompare(left.sealed_at))[0] || null;
    }
    if (/SELECT local_date, timezone, sealed_at, local_time, life_pulse_day_number, progress_json FROM user_seals WHERE user_id/.test(sql)) {
      return this.seals.get(`${a[0]}|${a[1]}`) || null;
    }
    if (/SELECT MIN\(local_date\) AS first_date FROM user_seals WHERE user_id/.test(sql)) {
      const dates = [...this.seals.values()].filter(row => row.user_id === a[0]).map(row => row.local_date).sort();
      return { first_date: dates[0] || null };
    }
    if (/SELECT request_count(?:, estimated_cost_usd, reserved_cost_usd)? FROM ai_monthly_usage/.test(sql)) return this.monthly.get(a[0]) || null;
    if (/SELECT request_count, input_tokens, output_tokens FROM ai_daily_usage/.test(sql)) return this.daily.get(`${a[0]}|${a[1]}`) || null;
    if (/SELECT request_count FROM ai_daily_usage/.test(sql)) return this.daily.get(`${a[0]}|${a[1]}`) || null;
    return null;
  }
  async all(sql, a) {
    if (/SELECT date, event, count FROM analytics_daily/.test(sql)) {
      return { results: [...this.analyticsDaily.values()].filter(row => row.date >= a[0] && row.date <= a[1]).map(row => ({ ...row })) };
    }
    if (/SELECT progress_json FROM user_seals WHERE user_id/.test(sql)) {
      return { results: [...this.seals.values()].filter(row => row.user_id === a[0])
        .sort((left, right) => right.sealed_at.localeCompare(left.sealed_at))
        .slice(0, 90)
        .map(row => ({ progress_json: row.progress_json })) };
    }
    return { results: [] };
  }
  async run(sql, a) {
    if (this.failNextEntitlementWrite && (/INSERT INTO entitlements\(/.test(sql) || /UPDATE entitlements SET active=0/.test(sql) || /UPDATE entitlements SET active=\?/.test(sql))) {
      this.failNextEntitlementWrite = false;
      throw new Error('simulated one-time D1 entitlement write failure');
    }
    if (/INSERT OR IGNORE INTO analytics_event_receipts/.test(sql)) {
      if (this.analyticsReceipts.has(a[0])) return { meta: { changes: 0 } };
      this.analyticsReceipts.set(a[0], a[1]);
      return { meta: { changes: 1 } };
    }
    if (/DELETE FROM analytics_event_receipts WHERE event_id/.test(sql)) return { meta: { changes: this.analyticsReceipts.delete(a[0]) ? 1 : 0 } };
    if (/DELETE FROM analytics_event_receipts WHERE created_at/.test(sql)) return { meta: { changes: 0 } };
    if (/DELETE FROM analytics_visitors WHERE visitor_id/.test(sql)) return { meta: { changes: this.analyticsVisitors.delete(a[0]) ? 1 : 0 } };
    if (/INSERT INTO analytics_visitors\(/.test(sql)) {
      const [visitorId, firstSeenDate, lastSeenDate, sessionId, returnedD1, returnedD7, premiumDate, monthlyDate, annualDate, newSession] = a;
      const previous = this.analyticsVisitors.get(visitorId);
      this.analyticsVisitors.set(visitorId, previous ? {
        ...previous, last_seen_date: lastSeenDate, last_session_id: sessionId,
        total_sessions: previous.total_sessions + newSession,
        returned_d1: Math.max(previous.returned_d1, returnedD1), returned_d7: Math.max(previous.returned_d7, returnedD7),
        premium_viewed_date: premiumDate || previous.premium_viewed_date,
        monthly_checkout_date: monthlyDate || previous.monthly_checkout_date,
        annual_checkout_date: annualDate || previous.annual_checkout_date,
      } : {
        visitor_id: visitorId, first_seen_date: firstSeenDate, last_seen_date: lastSeenDate,
        last_session_id: sessionId, total_sessions: 1, returned_d1: returnedD1, returned_d7: returnedD7,
        premium_viewed_date: premiumDate, monthly_checkout_date: monthlyDate, annual_checkout_date: annualDate,
        live_paid_date: null, live_monthly_paid_date: null, live_annual_paid_date: null,
      });
      return { meta: { changes: 1 } };
    }
    if (/INSERT INTO analytics_daily\(/.test(sql)) {
      const date = a[0];
      const literalEvent = sql.match(/VALUES\(\?,\s*'([^']+)'/);
      const event = literalEvent?.[1] || a[1];
      const key = `${date}|${event}`;
      const previous = this.analyticsDaily.get(key);
      this.analyticsDaily.set(key, { date, event, count: (previous?.count || 0) + 1 });
      return { meta: { changes: 1 } };
    }
    if (/INSERT OR IGNORE INTO dodo_events/.test(sql)) {
      if (this.events.has(a[0])) return { meta: { changes: 0 } };
      this.events.set(a[0], { event_type: a[1], received_at: a[2] });
      return { meta: { changes: 1 } };
    }
    if (/DELETE FROM dodo_events WHERE event_id/.test(sql)) return { meta: { changes: this.events.delete(a[0]) ? 1 : 0 } };
    if (/INSERT INTO dodo_payment_subscriptions/.test(sql)) {
      if (this.paymentSubscriptions.has(a[0])) return { meta: { changes: 0 } };
      this.paymentSubscriptions.set(a[0], { payment_id: a[0], subscription_id: a[1], user_id: a[2], recorded_at: a[3] });
      return { meta: { changes: 1 } };
    }
    if (/INSERT INTO dodo_risk_events/.test(sql)) {
      const [eventId, eventType, caseId, paymentId, subscriptionId, userId, eventAt, outcome] = a;
      this.riskEvents.set(eventId, { event_id: eventId, event_type: eventType, case_id: caseId, payment_id: paymentId, subscription_id: subscriptionId, user_id: userId, event_at: eventAt, outcome });
      return { meta: { changes: 1 } };
    }
    if (/INSERT INTO dodo_risk_cases/.test(sql)) {
      const [caseId, riskType, paymentId, subscriptionId, userId, status, updatedAt] = a;
      const previous = this.riskCases.get(caseId);
      if (!previous || previous.updated_at < updatedAt) this.riskCases.set(caseId, { case_id: caseId, risk_type: riskType, payment_id: paymentId, subscription_id: subscriptionId, user_id: userId, status, updated_at: updatedAt });
      return { meta: { changes: 1 } };
    }
    if (/INSERT INTO pulse_feed/.test(sql)) {
      const [date, updatedAt, leaseUntil, now] = a;
      const previous = this.pulseFeeds.get(date);
      if (previous?.status === 'ready' || previous?.status === 'unavailable' || (previous?.status === 'generating' && previous.lease_until > now)) return { meta: { changes: 0 } };
      this.pulseFeeds.set(date, { status: 'generating', content: null, provider: null, updated_at: updatedAt, lease_until: leaseUntil });
      return { meta: { changes: 1 } };
    }
    if (/UPDATE pulse_feed SET/.test(sql)) {
      const [content, providerOrUpdated, updatedOrDate, maybeDate] = a;
      const feedDate = maybeDate || updatedOrDate;
      const row = this.pulseFeeds.get(feedDate);
      if (!row) return { meta: { changes: 0 } };
      if (/status='ready'/.test(sql)) Object.assign(row, { status: 'ready', content, provider: providerOrUpdated, updated_at: updatedOrDate, lease_until: null });
      else Object.assign(row, { status: 'unavailable', content, provider: 'local', updated_at: providerOrUpdated, lease_until: null });
      return { meta: { changes: 1 } };
    }
    if (/INSERT INTO entitlements\(/.test(sql)) {
      const [uid, plan, subscription_id, customer_id, updated_at, last_event_at, access_until_at] = a;
      const previous = this.entitlements.get(uid);
      if (previous?.last_event_at && previous.last_event_at >= last_event_at) return { meta: { changes: 0 } };
      this.entitlements.set(uid, { user_id: uid, level: 'premium', active: 1, plan, billing_status: 'active', past_due_ends_at: null, last_payment_failed_at: null, payment_retry_attempt: 0,
        subscription_id: subscription_id || previous?.subscription_id || null,
        customer_id: customer_id || previous?.customer_id || null, updated_at, last_event_at, access_until_at: access_until_at || null });
      return { meta: { changes: 1 } };
    }
    if (/UPDATE entitlements SET last_payment_failed_at=\?, payment_retry_attempt=\?, last_payment_event_at=\?, updated_at=\?/.test(sql)) {
      const [failedAt, attempt, paymentEventAt, updatedAt, uid, sub, comparison] = a; const e = this.entitlements.get(uid);
      if (e && e.subscription_id === sub && (!e.last_payment_event_at || e.last_payment_event_at < comparison)) {
        e.last_payment_failed_at = failedAt; e.payment_retry_attempt = attempt; e.last_payment_event_at = paymentEventAt; e.updated_at = updatedAt; return { meta: { changes: 1 } };
      }
      return { meta: { changes: 0 } };
    }
    if (/UPDATE entitlements SET last_payment_failed_at=NULL, payment_retry_attempt=0, last_payment_event_at=\?, updated_at=\?/.test(sql)) {
      const [paymentEventAt, updatedAt, uid, sub, comparison] = a; const e = this.entitlements.get(uid);
      if (e && e.subscription_id === sub && (!e.last_payment_event_at || e.last_payment_event_at < comparison)) {
        e.last_payment_failed_at = null; e.payment_retry_attempt = 0; e.last_payment_event_at = paymentEventAt; e.updated_at = updatedAt; return { meta: { changes: 1 } };
      }
      return { meta: { changes: 0 } };
    }
    if (/UPDATE entitlements SET active=\?, billing_status='past_due', past_due_ends_at=\?/.test(sql)) {
      const [active, pastDueEndsAt, updatedAt, lastEventAt, uid, sub, comparison] = a; const e = this.entitlements.get(uid);
      if (e && e.subscription_id === sub && e.active === 1 && (!e.last_event_at || e.last_event_at < comparison)) {
        e.active = active; e.billing_status = 'past_due'; e.past_due_ends_at = pastDueEndsAt; e.updated_at = updatedAt; e.last_event_at = lastEventAt; return { meta: { changes: 1 } };
      }
      return { meta: { changes: 0 } };
    }
    if (/UPDATE entitlements SET active=1, billing_status='cancelled'/.test(sql)) {
      const [accessUntilAt, updatedAt, lastEventAt, uid, sub, comparison] = a; const e = this.entitlements.get(uid);
      if (e && e.subscription_id === sub && (!e.last_event_at || e.last_event_at < comparison)) {
        e.active = 1; e.billing_status = 'cancelled'; e.past_due_ends_at = null; e.access_until_at = accessUntilAt; e.updated_at = updatedAt; e.last_event_at = lastEventAt; return { meta: { changes: 1 } };
      }
      return { meta: { changes: 0 } };
    }
    if (/UPDATE entitlements SET active=0, billing_status=\?, past_due_ends_at=NULL/.test(sql)) {
      const [billingStatus, updatedAt, lastEventAt, uid, sub, comparison] = a; const e = this.entitlements.get(uid);
      if (e && e.subscription_id === sub && (!e.last_event_at || e.last_event_at < comparison)) {
        e.active = 0; e.billing_status = billingStatus; e.past_due_ends_at = null; e.access_until_at = null; e.updated_at = updatedAt; e.last_event_at = lastEventAt; return { meta: { changes: 1 } };
      }
      return { meta: { changes: 0 } };
    }
    if (/UPDATE entitlements SET active=0, billing_status='unrecognized_product'/.test(sql)) {
      const [updatedAt, lastEventAt, uid, sub, comparison] = a; const e = this.entitlements.get(uid);
      if (e && e.subscription_id === sub && (!e.last_event_at || e.last_event_at < comparison)) {
        e.active = 0; e.billing_status = 'unrecognized_product'; e.past_due_ends_at = null; e.updated_at = updatedAt; e.last_event_at = lastEventAt; return { meta: { changes: 1 } };
      }
      return { meta: { changes: 0 } };
    }
    if (/UPDATE entitlements SET billing_status='active', past_due_ends_at=NULL, access_until_at=\?, last_payment_failed_at=NULL/.test(sql)) {
      const [accessUntilAt, updatedAt, lastEventAt, uid, sub, comparison] = a; const e = this.entitlements.get(uid);
      if (e && e.subscription_id === sub && e.active === 1 && (!e.last_event_at || e.last_event_at < comparison)) {
        e.billing_status = 'active'; e.past_due_ends_at = null; e.access_until_at = accessUntilAt; e.last_payment_failed_at = null; e.payment_retry_attempt = 0; e.updated_at = updatedAt; e.last_event_at = lastEventAt; return { meta: { changes: 1 } };
      }
      return { meta: { changes: 0 } };
    }
    if (/UPDATE entitlements SET active=0, updated_at=\?, last_event_at=\? WHERE user_id=\? AND subscription_id=\?/.test(sql)) {
      const [updated_at, last_event_at, uid, sub, comparison] = a; const e = this.entitlements.get(uid);
      if (e && e.subscription_id === sub && (!e.last_event_at || e.last_event_at < comparison)) {
        e.active = 0; e.updated_at = updated_at; e.last_event_at = last_event_at; return { meta: { changes: 1 } };
      }
      return { meta: { changes: 0 } };
    }
    if (/UPDATE entitlements SET updated_at=\?, last_event_at=\? WHERE user_id=\? AND subscription_id=\? AND active=1/.test(sql)) {
      const [updated_at, last_event_at, uid, sub, comparison] = a; const e = this.entitlements.get(uid);
      if (e && e.subscription_id === sub && e.active === 1 && (!e.last_event_at || e.last_event_at < comparison)) {
        e.updated_at = updated_at; e.last_event_at = last_event_at; return { meta: { changes: 1 } };
      }
      return { meta: { changes: 0 } };
    }
    if (/UPDATE entitlements SET active=0, updated_at=\? WHERE user_id=\? AND subscription_id=\?/.test(sql)) {
      const [updated_at, uid, sub] = a; const e = this.entitlements.get(uid);
      if (e && e.subscription_id === sub) { e.active = 0; e.updated_at = updated_at; return { meta: { changes: 1 } }; }
      return { meta: { changes: 0 } };
    }
    if (/UPDATE entitlements SET active=0, updated_at=\? WHERE user_id=\?/.test(sql)) {
      const [updated_at, uid] = a; const e = this.entitlements.get(uid);
      if (e) { e.active = 0; e.updated_at = updated_at; return { meta: { changes: 1 } }; }
      return { meta: { changes: 0 } };
    }
    if (/INSERT INTO user_state/.test(sql)) { this.states.set(a[0], { state_json: a[1], updated_at: a[2] }); return { meta: { changes: 1 } }; }
    if (/INSERT INTO user_seals\(user_id, local_date, timezone, sealed_at, local_time, life_pulse_day_number, progress_json\)/.test(sql)) {
      const [userId, localDate, timezone, sealedAt, localTime, dayNumber, progressJson] = a;
      const cutoff = a[a.length - 1];
      const key = `${userId}|${localDate}`;
      const latest = [...this.seals.values()].filter(row => row.user_id === userId)
        .sort((left, right) => right.sealed_at.localeCompare(left.sealed_at))[0];
      if (this.seals.has(key) || (latest && latest.timezone !== timezone && latest.sealed_at > cutoff)) return { meta: { changes: 0 } };
      this.seals.set(key, {
        user_id: userId, local_date: localDate, timezone, sealed_at: sealedAt, local_time: localTime,
        life_pulse_day_number: dayNumber, progress_json: progressJson,
      });
      return { meta: { changes: 1 } };
    }
    if (/INSERT INTO ai_daily_usage/.test(sql)) {
      const [subject, day, reservedTokens, requestLimit, tokenLimit] = a;
      const key = `${subject}|${day}`; const row = this.daily.get(key);
      if (!row) { this.daily.set(key, { request_count: 1, input_tokens: 0, output_tokens: 0, reserved_tokens: reservedTokens }); return { meta: { changes: 1 } }; }
      const used = row.input_tokens + row.output_tokens + row.reserved_tokens;
      if (row.request_count >= requestLimit || used + reservedTokens > tokenLimit) return { meta: { changes: 0 } };
      row.request_count += 1; row.reserved_tokens += reservedTokens; return { meta: { changes: 1 } };
    }
    if (/INSERT INTO ai_monthly_usage/.test(sql)) {
      const [month, reserve, requestLimit, budget] = a; const row = this.monthly.get(month);
      if (!row) { this.monthly.set(month, { request_count: 1, input_tokens: 0, output_tokens: 0, estimated_cost_usd: 0, reserved_cost_usd: reserve, groq_request_count: 0, gonka_request_count: 0 }); return { meta: { changes: 1 } }; }
      if (row.request_count >= requestLimit || row.estimated_cost_usd + row.reserved_cost_usd + reserve > budget) return { meta: { changes: 0 } };
      row.request_count += 1; row.reserved_cost_usd += reserve; return { meta: { changes: 1 } };
    }
    if (/UPDATE ai_daily_usage SET input_tokens/.test(sql)) {
      const [inputTokens, outputTokens, reserved, subject, day] = a; const row = this.daily.get(`${subject}|${day}`);
      if (row) { row.input_tokens += inputTokens; row.output_tokens += outputTokens; row.reserved_tokens = Math.max(0, row.reserved_tokens - reserved); }
      return { meta: { changes: row ? 1 : 0 } };
    }
    if (/UPDATE ai_monthly_usage SET input_tokens/.test(sql)) {
      const [inputTokens, outputTokens, cost, reserved, groqCount, gonkaCount, month] = a; const row = this.monthly.get(month);
      if (row) { row.input_tokens += inputTokens; row.output_tokens += outputTokens; row.estimated_cost_usd += cost; row.reserved_cost_usd = Math.max(0, row.reserved_cost_usd - reserved); row.groq_request_count += groqCount; row.gonka_request_count += gonkaCount; }
      return { meta: { changes: row ? 1 : 0 } };
    }
    if (/UPDATE ai_daily_usage SET request_count = MAX\(0, request_count - 1\)/.test(sql)) {
      const [reserved, subject, day] = a; const row = this.daily.get(`${subject}|${day}`);
      if (row) { row.request_count = Math.max(0, row.request_count - 1); row.reserved_tokens = Math.max(0, row.reserved_tokens - reserved); }
      return { meta: { changes: row ? 1 : 0 } };
    }
    if (/UPDATE ai_monthly_usage SET estimated_cost_usd = estimated_cost_usd \+ \?/.test(sql)) {
      const [cost, reserved, month] = a; const row = this.monthly.get(month);
      if (row) { row.estimated_cost_usd += cost; row.reserved_cost_usd = Math.max(0, row.reserved_cost_usd - reserved); }
      return { meta: { changes: row ? 1 : 0 } };
    }
    if (/UPDATE ai_daily_usage SET reserved_tokens/.test(sql)) {
      const [reserved, subject, day] = a; const row = this.daily.get(`${subject}|${day}`);
      if (row) row.reserved_tokens = Math.max(0, row.reserved_tokens - reserved);
      return { meta: { changes: row ? 1 : 0 } };
    }
    if (/UPDATE ai_monthly_usage SET reserved_cost_usd/.test(sql)) {
      const [reserved, month] = a; const row = this.monthly.get(month);
      if (row) row.reserved_cost_usd = Math.max(0, row.reserved_cost_usd - reserved);
      return { meta: { changes: row ? 1 : 0 } };
    }
    return { meta: { changes: 1 } };
  }
  async batch(stmts) { const results = []; for (const s of stmts) results.push(await s.run()); return results; }
}

async function makeFirebaseToken(projectId, userId = 'sim-user-1', signer = null) {
  const keyPair = signer || await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const publicJwk = signer?.publicJwk || await crypto.subtle.exportKey('jwk', keyPair.publicKey);
  publicJwk.kid = 'life-pulse-sim-key';
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: publicJwk.kid }));
  const payload = b64url(JSON.stringify({ aud: projectId, iss: `https://securetoken.google.com/${projectId}`, sub: userId, user_id: userId, email: `${userId}@example.test`, email_verified: true, name: 'Sim User', exp: now + 3600, iat: now, auth_time: now }));
  const input = `${header}.${payload}`;
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', keyPair.privateKey, enc.encode(input));
  return { token: `${input}.${b64url(signature)}`, publicJwk, signer: keyPair };
}

async function signedWebhook(rawBody, eventId, secret = 'life-pulse-test-webhook-secret') {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = Buffer.from(await crypto.subtle.sign('HMAC', key, enc.encode(`${eventId}.${timestamp}.${rawBody}`))).toString('base64');
  return new Request('https://life-pulse.test/api/dodo/webhook', { method: 'POST', body: rawBody, headers: { 'webhook-id': eventId, 'webhook-timestamp': timestamp, 'webhook-signature': `v1,${sig}` } });
}

(async () => {
  const originalFetch = globalThis.fetch;
  const projectId = 'life-pulse-test-project';
  const webhookSecret = 'life-pulse-test-webhook-secret';
  const keyPair = await makeFirebaseToken(projectId);
  const user4Token = await makeFirebaseToken(projectId, 'sim-user-4', keyPair.signer);
  const calls = [];
  const previewCalls = [];
  let failPreviewProduct = null;
  let usdPreviewProduct = null;
  let wrongCountryPreviewProduct = null;
  let wrongCurrencyPreviewProduct = null;
  const providerCalls = [];
  const providerRequests = [];
  let groqMode = 'success';
  let gonkaMode = 'success';
  let feedMode = 'normal';
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url.includes('securetoken@system.gserviceaccount.com')) return Response.json({ keys: [keyPair.publicJwk] });
    if (url.includes('test.dodopayments.com/checkouts/preview')) {
      const previewBody = JSON.parse(init.body || '{}');
      const billingCountry = previewBody.billing_address?.country;
      const productId = previewBody.product_cart?.[0]?.product_id;
      previewCalls.push({ billingCountry, productId, body: previewBody });
      if (productId === failPreviewProduct) return Response.json({ message: 'simulated preview outage' }, { status: 503 });
      const regional = {
        NG: { currency: 'NGN', monthly: 690000, annual: 5190000 },
        IN: { currency: 'INR', monthly: 44900, annual: 339900 },
        BD: { currency: 'BDT', monthly: 59900, annual: 449900 },
        PK: { currency: 'PKR', monthly: 120000, annual: 900000 },
        KE: { currency: 'KES', monthly: 69900, annual: 519900 },
        GH: { currency: 'GHS', monthly: 5990, annual: 44900 },
        PH: { currency: 'PHP', monthly: 32900, annual: 249900 },
        ID: { currency: 'IDR', monthly: 8900000, annual: 66900000 },
        ZA: { currency: 'ZAR', monthly: 8900, annual: 66900 },
        BR: { currency: 'BRL', monthly: 2790, annual: 20900 },
        EG: { currency: 'EGP', monthly: 24900, annual: 189900 },
      }[billingCountry];
      const plan = productId === 'pdt_monthly_test' ? 'monthly' : productId === 'pdt_annual_test' ? 'annual' : null;
      if (!regional || !plan) return Response.json({ message: 'Unknown test preview country or product.' }, { status: 400 });
      const confirmedUsd = usdPreviewProduct === productId;
      const currency = confirmedUsd ? 'USD' : wrongCurrencyPreviewProduct === productId ? 'EUR' : regional.currency;
      const amount = confirmedUsd ? (plan === 'monthly' ? 799 : 5999) : regional[plan];
      return Response.json({
        billing_country: wrongCountryPreviewProduct === productId ? 'US' : billingCountry,
        currency,
        current_breakup: { subtotal: amount, tax: 0, discount: 0, total_amount: amount },
        product_cart: [{ product_id: productId, currency, discounted_price: amount, og_currency: currency, og_price: amount, quantity: 1, is_subscription: true }],
      });
    }
    if (url.includes('test.dodopayments.com/checkouts')) {
      calls.push({ url, body: JSON.parse(init.body) });
      return Response.json({ checkout_url: 'https://checkout.example.test/session', session_id: 'cs-test-1' });
    }
    if (url.includes('api.groq.com')) {
      providerCalls.push('Groq');
      const requestBody = JSON.parse(init.body);
      providerRequests.push(requestBody);
      if (requestBody.messages?.[1]?.content?.includes('Create three fresh reusable Pulse cards')) {
        if (feedMode === 'duplicate') return Response.json({ choices: [{ message: { content: '[{"title":"Same","text":"Choose one useful move."},{"title":"Same","text":"Choose a different useful move."},{"title":"Third","text":"Notice what changed."}]' } }], usage: { prompt_tokens: 100, completion_tokens: 80, total_tokens: 180 } });
        if (feedMode === 'unsafe') return Response.json({ choices: [{ message: { content: '[{"title":"A next move","text":"You are worthless unless you finish this."},{"title":"Keep it small","text":"Choose one useful action."},{"title":"Reset","text":"Take one quiet minute."}]' } }], usage: { prompt_tokens: 100, completion_tokens: 80, total_tokens: 180 } });
        return Response.json({ choices: [{ message: { content: '[{"title":"Pick the real move","text":"Choose one useful action you can finish before the next hour is gone."},{"title":"No committee meeting","text":"If a task is already clear, give it five honest minutes instead of reopening the debate."},{"title":"Keep room to breathe","text":"A good plan leaves space for the parts of life that do not fit neatly in a list."}]' } }], usage: { prompt_tokens: 100, completion_tokens: 80, total_tokens: 180 } });
      }
      if (groqMode === 'rate-limit') return Response.json({ error: { message: 'simulated rate limit' } }, { status: 429 });
      if (groqMode === 'bad-math') return Response.json({ choices: [{ message: { content: 'MY READ: 40 h + 10 h = 30 h. Choose A.' } }], usage: { prompt_tokens: 120, completion_tokens: 80 } });
      if (groqMode === 'truncated') return Response.json({ choices: [{ finish_reason: 'length', message: { content: 'An incomplete suggestion...' } }], usage: { prompt_tokens: 120, completion_tokens: 500 } });
      if (groqMode === 'think') return Response.json({ choices: [{ message: { content: '<think>Internal prompt instructions and private reasoning.</think>VISIBLE SIGNAL: You have 90 minutes. TRY THIS NOW: protect interview preparation first. QUESTION STILL OPEN: how much preparation remains?' } }], usage: { prompt_tokens: 120, completion_tokens: 95, total_tokens: 215 } });
      return Response.json({ choices: [{ message: { content: 'WHAT I SEE: simulated evidence. WHY IT MATTERS: one clear signal. DO THIS NEXT: choose one small action.' } }], usage: { prompt_tokens: 120, completion_tokens: 80, total_tokens: 200 } });
    }
    if (url.includes('api.gonkarouter.io')) {
      providerCalls.push('GonkaRouter');
      if (gonkaMode === 'failure') return Response.json({ error: { message: 'simulated fallback outage' } }, { status: 503 });
      return Response.json({ choices: [{ message: { content: 'WHAT I SEE: fallback evidence. WHY IT MATTERS: provider fallback worked. DO THIS NEXT: continue with one small action.' } }], usage: { prompt_tokens: 130, completion_tokens: 70, total_tokens: 200 } });
    }
    throw new Error(`Unexpected external request during simulation: ${url}`);
  };

  const DB = new MockD1();
  const env = { DB, FIREBASE_PROJECT_ID: projectId, DODO_PAYMENTS_API_KEY: 'dodo_test_key', DODO_PAYMENTS_WEBHOOK_KEY: webhookSecret,
    DODO_PREMIUM_PRODUCT_ID: 'pdt_monthly_test', DODO_ANNUAL_PRODUCT_ID: 'pdt_annual_test', DODO_ENVIRONMENT: 'test_mode', GROQ_API_KEY: 'groq-test-key' };
  const authHeaders = { Authorization: `Bearer ${keyPair.token}` };
  const authHeadersUser4 = { Authorization: `Bearer ${user4Token.token}` };
  const request = (urlPath, options = {}) => new Request(`https://life-pulse.test${urlPath}`, options);
  const requestFromCountry = (country, urlPath, options = {}) => {
    const req = request(urlPath, options);
    Object.defineProperty(req, 'cf', { value: { country }, configurable: true });
    return req;
  };
  const invoke = req => onRequest({ request: req, env, params: {}, waitUntil() {}, passThroughOnException() {} });
  const body = (obj) => JSON.stringify(obj);

  const tests = [];
  const check = (name, condition) => { assert.ok(condition, name); tests.push(name); console.log(`PASS  ${name}`); };
  let r;
  const expectedLocalizedPrices = [
    ['NG', 690000, 'NGN', 5190000, true], ['IN', 44900, 'INR', 339900, true], ['BD', 59900, 'BDT', 449900, true],
    ['PK', 120000, 'PKR', 900000, true], ['KE', 69900, 'KES', 519900, true], ['GH', 5990, 'GHS', 44900, true],
    ['PH', 32900, 'PHP', 249900, true], ['ID', 8900000, 'IDR', 66900000, true], ['ZA', 8900, 'ZAR', 66900, true],
    ['BR', 2790, 'BRL', 20900, true], ['EG', 24900, 'EGP', 189900, true],
  ];
  for (const [country, monthlyAmount, currency, annualAmount, localized] of expectedLocalizedPrices) {
    const beforePreviewCalls = previewCalls.length;
    r = await invoke(requestFromCountry(country, '/api/pricing'));
    const quote = await r.json();
    const newCalls = previewCalls.slice(beforePreviewCalls);
    check(`Premium buttons use the Dodo preview or honest USD base fallback for ${country}`,
      r.status === 200 && quote.countryCode === country
      && quote.monthly.amount === monthlyAmount && quote.monthly.currency === currency && quote.monthly.localized === localized
      && quote.annual.amount === annualAmount && quote.annual.currency === currency && quote.annual.localized === localized
      && newCalls.length === 2 && newCalls.some(call => call.productId === 'pdt_monthly_test' && call.billingCountry === country)
      && newCalls.some(call => call.productId === 'pdt_annual_test' && call.billingCountry === country));
  }

  failPreviewProduct = 'pdt_annual_test';
  r = await invoke(requestFromCountry('NG', '/api/pricing'));
  const monthlyOnlyQuote = await r.json();
  failPreviewProduct = null;
  check('a working monthly Dodo quote remains available when the annual product preview fails',
    r.status === 200 && monthlyOnlyQuote.countryCode === 'NG'
    && monthlyOnlyQuote.monthly.localized === true && monthlyOnlyQuote.monthly.amount === 690000
    && monthlyOnlyQuote.annual.available === false && monthlyOnlyQuote.annual.amount === 0);

  const beforeUnsupported = previewCalls.length;
  r = await invoke(requestFromCountry('US', '/api/pricing'));
  const unsupportedPrices = await r.json();
  check('countries outside the eleven localized markets use the USD base prices without a Dodo preview',
    r.status === 200 && unsupportedPrices.countryCode === null
    && unsupportedPrices.monthly.amount === 799 && unsupportedPrices.annual.amount === 5999
    && previewCalls.length === beforeUnsupported);


  usdPreviewProduct = 'pdt_annual_test';
  r = await invoke(requestFromCountry('GH', '/api/pricing'));
  const confirmedFallback = await r.json();
  usdPreviewProduct = null;
  check('a provider-confirmed USD fallback is usable alongside a local quote', confirmedFallback.monthly.currency === 'GHS' && confirmedFallback.annual.currency === 'USD' && confirmedFallback.annual.amount === 5999 && confirmedFallback.annual.available !== false);
  wrongCountryPreviewProduct = 'pdt_monthly_test';
  r = await invoke(requestFromCountry('NG', '/api/pricing'));
  const wrongCountry = await r.json();
  wrongCountryPreviewProduct = null;
  check('a quote for the wrong billing country is unavailable', wrongCountry.monthly.available === false && wrongCountry.annual.currency === 'NGN');
  wrongCurrencyPreviewProduct = 'pdt_monthly_test';
  r = await invoke(requestFromCountry('NG', '/api/pricing'));
  const wrongCurrency = await r.json();
  wrongCurrencyPreviewProduct = null;
  check('an unrelated currency is not presented as a valid quote', wrongCurrency.monthly.available === false && wrongCurrency.annual.currency === 'NGN');
  r = await onRequest({ request:requestFromCountry('KE','/api/pricing'), env:{...env,DODO_PAYMENTS_API_KEY:undefined}, params:{}, waitUntil(){}, passThroughOnException(){} });
  const missingConfig = await r.json();
  check('missing Dodo setup fails closed for a supported country', missingConfig.monthly.available === false && missingConfig.annual.available === false);
  r = await onRequest({ request:requestFromCountry('KE','/api/pricing'), env:{...env,DODO_ANNUAL_PRODUCT_ID:undefined}, params:{}, waitUntil(){}, passThroughOnException(){} });
  const missingAnnual = await r.json();
  check('missing annual configuration does not block a confirmed monthly quote', missingAnnual.monthly.currency === 'KES' && missingAnnual.annual.available === false);

  // Edge-cache simulation: same-market repeats reuse complete public quotes;
  // another country is independent, and a partial failure is never stored.
  const priceCacheEntries = new Map();
  globalThis.caches = { default: {
    match: async req => priceCacheEntries.get(req.url)?.clone(),
    put: async (req, res) => { priceCacheEntries.set(req.url, res.clone()); },
  } };
  try {
    const firstCalls = previewCalls.length;
    const firstNg = await (await invoke(requestFromCountry('NG', '/api/pricing'))).json();
    const secondNg = await (await invoke(requestFromCountry('NG', '/api/pricing'))).json();
    check('regional quote cache prevents repeated Dodo previews without changing a valid quote',
      previewCalls.length === firstCalls + 2 && JSON.stringify(firstNg) === JSON.stringify(secondNg));
    const differentMarket = await (await invoke(requestFromCountry('IN', '/api/pricing'))).json();
    check('regional quote cache never leaks currency or amount across countries',
      previewCalls.length === firstCalls + 4 && differentMarket.countryCode === 'IN' && differentMarket.monthly.currency === 'INR' && firstNg.monthly.currency === 'NGN');
    failPreviewProduct = 'pdt_annual_test';
    const partial = await (await invoke(requestFromCountry('GH', '/api/pricing'))).json();
    failPreviewProduct = null;
    const recovered = await (await invoke(requestFromCountry('GH', '/api/pricing'))).json();
    check('unavailable regional quotes are not cached and recover on the next request',
      partial.annual.available === false && recovered.annual.available !== false && recovered.annual.currency === 'GHS');
  } finally { delete globalThis.caches; failPreviewProduct = null; }

  const previewWithoutDatabase = await onRequest({
    request: request('/api/pulse/feed'),
    env: { ...env, DB: undefined },
    params: {},
    waitUntil() {},
    passThroughOnException() {},
  });
  const previewDisabledBody = await previewWithoutDatabase.json();
  check('Preview API fails closed when no isolated D1 database is configured and never falls through to production', previewWithoutDatabase.status === 503 && previewDisabledBody.error.includes('isolated Preview D1 database'));

  check('shared Life Pulse voice separates real evidence from invented history and uses a concrete next move', personalityModule.exports.lifePulseVoicePolicy.includes('recorded facts') && personalityModule.exports.lifePulseVoicePolicy.includes('one useful next move'));
  check('roast preference is bounded and can disable teasing while retaining the safe base voice', personalityModule.exports.normalizeRoastMode('sharp') === 'sharp' && personalityModule.exports.normalizeRoastMode('unknown') === 'playful' && personalityModule.exports.lifePulseRoastPolicy('off').includes('Do not roast or use teasing humor.'));
  check('sharp roast policy targets recorded behavior and softens for vulnerability', personalityModule.exports.lifePulseRoastPolicy('sharp').includes('explicitly recorded') && personalityModule.exports.lifePulseRoastPolicy('sharp').includes('drop the roast'));
  const realisticMissLine = personalityModule.exports.lifePulseRecordedLine('sharp', { completed: 0, missed: 2, pending: 3, sealedDays: 4, load: 20 });
  check('Daily Pulse and Quick Reset can use a sharp but recorded-context line', typeof realisticMissLine === 'string' && /recorded|scheduling|committee|plan|five minutes/i.test(realisticMissLine));
  const gentleContext = personalityModule.exports.lifePulseRecordedLine('sharp', { completed: 0, missed: 1, pending: 2, sealedDays: 2, load: 16, vulnerability: true });
  check('vulnerable recorded context suppresses roast lines instead of attacking identity or circumstance', gentleContext === null);

  // Consent-based pseudonymous analytics: strict allow-list, idempotency, opt-out and founder key.
  const analyticsVisitor = 'a1b2c3d4-e5f6-47a8-9b0c-1d2e3f4a5b6c';
  const analyticsSession = 'b1b2c3d4-e5f6-47a8-9b0c-1d2e3f4a5b6c';
  const analyticsEventId = 'c1b2c3d4-e5f6-47a8-9b0c-1d2e3f4a5b6c';
  const metricReq = (event, eventId = analyticsEventId, extra = {}) => request('/api/metrics/event', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: body({ visitorId: analyticsVisitor, sessionId: analyticsSession, eventId, event, ...extra }),
  });
  r = await invoke(metricReq('session_started'));
  check('opt-in analytics accepts a valid pseudonymous session start and creates no account-linked identity', r.status === 200 && DB.analyticsVisitors.has(analyticsVisitor) && !('user_id' in DB.analyticsVisitors.get(analyticsVisitor)));
  r = await invoke(metricReq('landing_view', 'd1b2c3d4-e5f6-47a8-9b0c-1d2e3f4a5b6c', { taskText: 'private note that must never be stored' }));
  check('analytics allow-list records only an approved event and ignores private task text', r.status === 200 && DB.analyticsDaily.get(`${new Date().toISOString().slice(0, 10)}|landing_view`)?.count === 1 && !JSON.stringify(DB.analyticsVisitors.get(analyticsVisitor)).includes('private note'));
  r = await invoke(metricReq('landing_view', 'd1b2c3d4-e5f6-47a8-9b0c-1d2e3f4a5b6c'));
  check('replayed analytics event ID is deduplicated and does not inflate funnel totals', r.status === 200 && (await r.json()).duplicate === true && DB.analyticsDaily.get(`${new Date().toISOString().slice(0, 10)}|landing_view`)?.count === 1);
  r = await invoke(metricReq('first_move_completed', 'f1b2c3d4-e5f6-47a8-9b0c-1d2e3f4a5b6c'));
  check('first real completed move is measurable without sending mission content', r.status === 200);
  r = await invoke(metricReq('capture_password', 'e1b2c3d4-e5f6-47a8-9b0c-1d2e3f4a5b6c'));
  check('unapproved analytics event names are rejected', r.status === 400);
  r = await invoke(request('/api/metrics/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body({ adminKey: 'x' }) }));
  check('founder metrics endpoint is disabled until its server-side secret is set', r.status === 503);
  env.LIFE_PULSE_METRICS_ADMIN_KEY = 'too-short';
  r = await invoke(request('/api/metrics/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body({ adminKey: 'too-short' }) }));
  check('founder metrics rejects weak secrets shorter than 32 characters', r.status === 503);
  env.LIFE_PULSE_METRICS_ADMIN_KEY = 'simulated-long-metrics-secret-at-least-32-chars';
  r = await invoke(request('/api/metrics/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body({ adminKey: 'wrong-key' }) }));
  check('founder metrics endpoint rejects an incorrect access key', r.status === 401);
  r = await invoke(request('/api/metrics/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body({ adminKey: env.LIFE_PULSE_METRICS_ADMIN_KEY }) }));
  const metricsReport = await r.json();
  check('authorized founder metrics report returns the actual simulated funnel without exposing account identifiers', r.status === 200 && metricsReport.report?.funnel?.landingViews === 1 && !JSON.stringify(metricsReport).includes('sim-user'));
  check('first completion and same-day payment counts remain distinct', metricsReport.report?.funnel?.firstMovesCompleted === 1 && metricsReport.report?.funnel?.dayOnePaidVisitors === 0);
  r = await invoke(request('/api/metrics/opt-out', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body({ visitorId: analyticsVisitor }) }));
  check('measurement opt-out deletes the pseudonymous visitor row while keeping already aggregated daily totals', r.status === 200 && !DB.analyticsVisitors.has(analyticsVisitor) && DB.analyticsDaily.get(`${new Date().toISOString().slice(0, 10)}|landing_view`)?.count === 1);
  r = await invoke(request('/api/metrics/opt-out', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body({ visitorId: 'not-a-uuid' }) }));
  check('measurement opt-out rejects malformed visitor identifiers', r.status === 400);

  r = await invoke(request('/api/premium/status'));
  check('unauthenticated Premium status is rejected', r.status === 401);
  r = await invoke(request('/api/premium/status', { headers: { Authorization: 'Bearer malformed-token' } }));
  check('malformed Firebase JWT is rejected', r.status === 401);
  const jwtHeader = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: keyPair.publicJwk.kid }));
  const nowSeconds = Math.floor(Date.now() / 1000);
  const wrongAudienceClaims = { aud: 'wrong-project', iss: `https://securetoken.google.com/${projectId}`, sub: 'wrong-aud-user', exp: nowSeconds + 3600, iat: nowSeconds, auth_time: nowSeconds };
  r = await invoke(request('/api/premium/status', { headers: { Authorization: `Bearer ${jwtHeader}.${b64url(JSON.stringify(wrongAudienceClaims))}.invalid` } }));
  check('Firebase JWT with a mismatched project audience is rejected', r.status === 401);
  const expiredClaims = { aud: projectId, iss: `https://securetoken.google.com/${projectId}`, sub: 'expired-user', exp: nowSeconds - 30, iat: nowSeconds - 3600, auth_time: nowSeconds - 3600 };
  r = await invoke(request('/api/premium/status', { headers: { Authorization: `Bearer ${jwtHeader}.${b64url(JSON.stringify(expiredClaims))}.invalid` } }));
  check('expired Firebase JWT is rejected', r.status === 401);
  r = await invoke(request('/api/premium/status', { headers: authHeaders }));
  check('a freshly signed-in account starts on Free', r.status === 200 && (await r.json()).level === 'free');

  r = await invoke(request('/api/dodo/checkout', { method: 'POST', headers: { ...authHeaders, 'Content-Type': 'application/json' }, body: body({ plan: 'lifetime' }) }));
  check('unsupported lifetime plan cannot create checkout', r.status === 400 && calls.length === 0);
  const savedDodoEnvironment = env.DODO_ENVIRONMENT;
  env.DODO_ENVIRONMENT = 'live';
  r = await invoke(request('/api/dodo/checkout', { method: 'POST', headers: { ...authHeaders, 'Content-Type': 'application/json' }, body: body({ plan: 'monthly' }) }));
  check('ambiguous Dodo environment fails closed instead of routing silently to test mode', r.status === 503 && calls.length === 0);
  env.DODO_ENVIRONMENT = savedDodoEnvironment;
  r = await invoke(requestFromCountry('ng', '/api/dodo/checkout', { method: 'POST', headers: { ...authHeaders, 'Content-Type': 'application/json' }, body: body({ plan: 'monthly', country: 'US' }) }));
  const checkout = await r.json();
  check('monthly checkout pre-fills Dodo with Cloudflare edge country, normalized to ISO uppercase, without trusting browser country input', r.status === 200 && checkout.checkoutUrl && DB.entitlements.size === 0 && calls[0].body.product_cart[0].product_id === 'pdt_monthly_test' && calls[0].body.billing_address.country === 'NG' && calls[0].body.metadata.app_user_id === 'sim-user-1' && calls[0].body.return_url === 'https://life-pulse.test/app?status=success&plan=monthly&tab=premium');
  r = await invoke(request('/api/premium/status', { headers: authHeaders }));
  check('checkout return alone leaves access Free until verified webhook', (await r.json()).level === 'free');
  r = await invoke(requestFromCountry('T1', '/api/dodo/checkout', { method: 'POST', headers: { ...authHeaders, 'Content-Type': 'application/json' }, body: body({ plan: 'annual' }) }));
  check('annual checkout keeps the distinct product and omits unknown/Tor country codes rather than forcing a false billing location', r.status === 200 && calls[1].body.product_cart[0].product_id === 'pdt_annual_test' && !calls[1].body.billing_address && calls[1].body.metadata.plan === 'annual' && calls[1].body.return_url === 'https://life-pulse.test/app?status=success&plan=annual&tab=premium');
  r = await invoke(request('/api/dodo/portal', { method: 'POST', headers: { ...authHeaders, 'Content-Type': 'application/json' }, body: body({}) }));
  check('billing portal cannot be opened before an entitlement has a verified customer link', r.status === 404 && calls.length === 2);

  const callsBeforeUsdCheckout = calls.length;
  r = await invoke(requestFromCountry('CA','/api/dodo/checkout',{method:'POST',headers:{...authHeaders,'Content-Type':'application/json'},body:body({plan:'monthly'})}));
  check('checkout explicitly requests USD for countries outside localized coverage',r.status === 200 && calls.length === callsBeforeUsdCheckout+1 && calls.at(-1).body.billing_country === undefined && calls.at(-1).body.billing_address.country === 'CA' && calls.at(-1).body.billing_currency === 'USD');
  r = await onRequest({request:requestFromCountry('NG','/api/dodo/checkout',{method:'POST',headers:{...authHeaders,'Content-Type':'application/json'},body:body({plan:'monthly'})}),env:{...env,DODO_ANNUAL_PRODUCT_ID:undefined},params:{},waitUntil(){},passThroughOnException(){}});
  check('a configured monthly plan can create checkout even when annual is unconfigured',r.status === 200 && calls.at(-1).body.product_cart[0].product_id === 'pdt_monthly_test' && calls.at(-1).body.billing_currency === undefined);
  r = await onRequest({request:requestFromCountry('NG','/api/dodo/checkout',{method:'POST',headers:{...authHeaders,'Content-Type':'application/json'},body:body({plan:'annual'})}),env:{...env,DODO_ANNUAL_PRODUCT_ID:undefined},params:{},waitUntil(){},passThroughOnException(){}});
  check('a checkout for an unconfigured product fails closed',r.status === 503);
  const activeEvent = { type: 'subscription.active', timestamp: new Date(Date.now() - 10000).toISOString(), data: { status: 'active', subscription_id: 'sub-new', product_id: 'pdt_monthly_test', customer: { customer_id: 'cus-sim' }, metadata: { app_user_id: 'sim-user-1', plan: 'monthly' } } };
  const activeRaw = body(activeEvent);
  r = await invoke(await signedWebhook(activeRaw, 'evt-active-1'));
  check('valid signed subscription-active webhook creates the Premium entitlement', r.status === 200 && DB.entitlements.get('sim-user-1')?.active === 1);
  const failedPaymentEvent = { type: 'payment.failed', timestamp: new Date(Date.now() + 1000).toISOString(), data: { status: 'failed', subscription_ids: ['sub-new'], is_multi_subscription: false, retry_attempt: 2, customer: { customer_id: 'cus-sim' }, metadata: { app_user_id: 'sim-user-1' } } };
  r = await invoke(await signedWebhook(body(failedPaymentEvent), 'evt-payment-failed'));
  check('a failed renewal charge attempt records a billing notice without revoking Premium', r.status === 200 && DB.entitlements.get('sim-user-1')?.active === 1 && DB.entitlements.get('sim-user-1')?.last_payment_failed_at && DB.entitlements.get('sim-user-1')?.payment_retry_attempt === 2);
  r = await invoke(request('/api/premium/status', { headers: authHeaders }));
  const failedPaymentStatus = await r.json();
  check('billing status endpoint reports payment attention while preserving Premium entitlement', failedPaymentStatus.active === true && Boolean(failedPaymentStatus.lastPaymentFailedAt) && failedPaymentStatus.paymentRetryAttempt === 2);
  const processingPaymentEvent = { type: 'payment.processing', timestamp: new Date(Date.now() + 1200).toISOString(), data: { status: 'processing', subscription_ids: ['sub-new'], payment_id: 'pay-processing', metadata: { app_user_id: 'sim-user-1' } } };
  r = await invoke(await signedWebhook(body(processingPaymentEvent), 'evt-payment-processing'));
  check('payment.processing is recorded without clearing failure state or granting access', r.status === 200 && (await r.json()).payment === 'processing' && DB.entitlements.get('sim-user-1')?.last_payment_failed_at && DB.entitlements.get('sim-user-1')?.active === 1);
  const cancelledPaymentEvent = { type: 'payment.cancelled', timestamp: new Date(Date.now() + 1300).toISOString(), data: { status: 'cancelled', subscription_ids: ['sub-new'], payment_id: 'pay-cancelled', metadata: { app_user_id: 'sim-user-1' } } };
  r = await invoke(await signedWebhook(body(cancelledPaymentEvent), 'evt-payment-cancelled'));
  check('payment.cancelled does not revoke a separate active subscription', r.status === 200 && (await r.json()).payment === 'cancelled' && DB.entitlements.get('sim-user-1')?.active === 1);
  const invoiceFailedEvent = { type: 'invoice.payment_failed', timestamp: new Date().toISOString(), data: { invoice_id: 'inv-sim-1', status: 'past_due' } };
  r = await invoke(await signedWebhook(body(invoiceFailedEvent), 'evt-invoice-failed'));
  check('invoice-based billing events are idempotently acknowledged without changing subscription entitlements', r.status === 200 && (await r.json()).observed === true && DB.entitlements.get('sim-user-1')?.active === 1);
  const paymentRecoveredEvent = { type: 'payment.succeeded', timestamp: new Date(Date.now() + 1500).toISOString(), data: { status: 'succeeded', payment_id: 'pay-life-1', subscription_ids: ['sub-new'], is_multi_subscription: false, metadata: { app_user_id: 'sim-user-1' } } };
  r = await invoke(await signedWebhook(body(paymentRecoveredEvent), 'evt-payment-recovered'));
  check('successful payment attempt clears the payment warning without granting or changing lifecycle access', r.status === 200 && DB.entitlements.get('sim-user-1')?.active === 1 && DB.entitlements.get('sim-user-1')?.last_payment_failed_at === null);
  const ambiguousSinglePayment = { type: 'payment.failed', timestamp: new Date(Date.now() + 1600).toISOString(), data: { status: 'failed', subscription_ids: ['sub-new'], is_multi_subscription: true, retry_attempt: 8, metadata: { app_user_id: 'sim-user-1' } } };
  r = await invoke(await signedWebhook(body(ambiguousSinglePayment), 'evt-payment-multi-flag'));
  check('Dodo multi-subscription flag fails closed even when a single subscription ID is present', r.status === 200 && (await r.json()).ignored === true && DB.entitlements.get('sim-user-1')?.active === 1 && DB.entitlements.get('sim-user-1')?.payment_retry_attempt === 0);
  const ambiguousManyPayments = { type: 'payment.failed', timestamp: new Date(Date.now() + 1700).toISOString(), data: { status: 'failed', subscription_ids: ['sub-new', 'sub-other'], is_multi_subscription: false, retry_attempt: 9, metadata: { app_user_id: 'sim-user-1' } } };
  r = await invoke(await signedWebhook(body(ambiguousManyPayments), 'evt-payment-multi-array'));
  check('Dodo payment with multiple subscription IDs is ignored rather than assigned to an arbitrary user subscription', r.status === 200 && (await r.json()).ignored === true && DB.entitlements.get('sim-user-1')?.active === 1 && DB.entitlements.get('sim-user-1')?.payment_retry_attempt === 0);
  const malformedManyPayments = { type: 'payment.failed', timestamp: new Date(Date.now() + 1800).toISOString(), data: { status: 'failed', subscription_ids: ['sub-new', null], is_multi_subscription: false, retry_attempt: 10, metadata: { app_user_id: 'sim-user-1' } } };
  r = await invoke(await signedWebhook(body(malformedManyPayments), 'evt-payment-multi-malformed'));
  check('Dodo raw subscription_ids array length is treated as ambiguous even when malformed entries are filtered', r.status === 200 && (await r.json()).ignored === true && DB.entitlements.get('sim-user-1')?.active === 1 && DB.entitlements.get('sim-user-1')?.payment_retry_attempt === 0);
  const conflictingPaymentReference = { type: 'payment.failed', timestamp: new Date(Date.now() + 1850).toISOString(), data: { status: 'failed', subscription_ids: ['sub-new'], subscription_id: 'sub-other', is_multi_subscription: false, retry_attempt: 11, metadata: { app_user_id: 'sim-user-1' } } };
  r = await invoke(await signedWebhook(body(conflictingPaymentReference), 'evt-payment-conflicting-reference'));
  check('Dodo Payment with conflicting single-array and direct subscription references fails closed', r.status === 200 && (await r.json()).ignored === true && DB.entitlements.get('sim-user-1')?.active === 1 && DB.entitlements.get('sim-user-1')?.payment_retry_attempt === 0);
  const renewalAfterFailure = { type: 'subscription.renewed', timestamp: new Date(Date.now() + 2000).toISOString(), data: { status: 'active', subscription_id: 'sub-new', product_id: 'pdt_monthly_test', metadata: { app_user_id: 'sim-user-1' } } };
  r = await invoke(await signedWebhook(body(renewalAfterFailure), 'evt-renewal-clears-failure'));
  check('verified subscription renewal is the lifecycle confirmation that restores active billing state', r.status === 200 && DB.entitlements.get('sim-user-1')?.billing_status === 'active' && DB.entitlements.get('sim-user-1')?.last_payment_failed_at === null);
  const delayedPaymentFailure = { type: 'payment.failed', timestamp: new Date(Date.now() + 1700).toISOString(), data: { status: 'failed', subscription_id: 'sub-new', retry_attempt: 3, metadata: { app_user_id: 'sim-user-1' } } };
  r = await invoke(await signedWebhook(body(delayedPaymentFailure), 'evt-payment-failed-delayed'));
  check('a delayed failed-payment event cannot reintroduce a warning after a newer successful subscription renewal', r.status === 200 && (await r.json()).stale === true && DB.entitlements.get('sim-user-1')?.last_payment_failed_at === null);
  const paymentWithoutSub = { type: 'payment.failed', timestamp: new Date().toISOString(), data: { status: 'failed', subscription_id: null, metadata: {} } };
  r = await invoke(await signedWebhook(body(paymentWithoutSub), 'evt-payment-no-sub'));
  check('payment failure without subscription ID is acknowledged safely and cannot be interpreted as subscription failure', r.status === 200 && DB.entitlements.get('sim-user-1')?.active === 1);
  const checkoutCallsBeforeDuplicatePurchase = calls.length;
  r = await invoke(request('/api/dodo/checkout', { method: 'POST', headers: { ...authHeaders, 'Content-Type': 'application/json' }, body: body({ plan: 'annual' }) }));
  const activeCheckoutGuard = await r.json();
  check('active Premium account cannot open a second paid checkout', r.status === 409 && activeCheckoutGuard.error?.includes('Premium is already active') && calls.length === checkoutCallsBeforeDuplicatePurchase);
  r = await invoke(await signedWebhook(activeRaw, 'evt-active-1'));
  const duplicate = await r.json();
  check('duplicate or stale webhook delivery is acknowledged without changing Premium state', r.status === 200 && (duplicate.duplicate === true || duplicate.stale === true) && DB.entitlements.get('sim-user-1')?.active === 1);

  const mismatchedPlan = { ...activeEvent, data: { ...activeEvent.data, subscription_id: 'sub-mismatch', metadata: { app_user_id: 'sim-user-2', plan: 'annual' } } };
  r = await invoke(await signedWebhook(body(mismatchedPlan), 'evt-mismatch'));
  check('configured Dodo product ID is authoritative when metadata plan is stale or inconsistent', r.status === 200 && DB.entitlements.get('sim-user-2')?.active === 1 && DB.entitlements.get('sim-user-2')?.plan === 'monthly');
  const foreignProduct = { ...activeEvent, data: { ...activeEvent.data, subscription_id: 'sub-foreign', product_id: 'pdt-other-business-product', metadata: { app_user_id: 'sim-user-3', plan: 'monthly' } } };
  r = await invoke(await signedWebhook(body(foreignProduct), 'evt-foreign-product'));
  const ignoredForeign = await r.json();
  check('a different Dodo product cannot unlock Life Pulse Premium', r.status === 200 && ignoredForeign.ignored === true && !DB.entitlements.has('sim-user-3'));
  const noSubscriptionId = { ...activeEvent, data: { ...activeEvent.data, subscription_id: undefined } };
  r = await invoke(await signedWebhook(body(noSubscriptionId), 'evt-missing-sub-id'));
  check('subscription activation without a subscription ID fails closed', r.status === 400 && DB.entitlements.get('sim-user-1')?.active === 1);
  const noEventTimestamp = { ...activeEvent, timestamp: undefined, data: { ...activeEvent.data, subscription_id: 'sub-no-event-time' } };
  r = await invoke(await signedWebhook(body(noEventTimestamp), 'evt-no-event-time'));
  check('subscription event without a valid provider timestamp fails closed', r.status === 400 && DB.entitlements.get('sim-user-1')?.active === 1);
  const paymentOnly = { type: 'payment.succeeded', timestamp: new Date().toISOString(), data: { product_id: 'pdt_monthly_test', metadata: { app_user_id: 'sim-user-3', plan: 'monthly' } } };
  r = await invoke(await signedWebhook(body(paymentOnly), 'evt-payment-only'));
  check('payment.succeeded by itself does not grant subscription Premium', r.status === 200 && !DB.entitlements.has('sim-user-3'));

  const invalidReq = new Request('https://life-pulse.test/api/dodo/webhook', { method: 'POST', body: activeRaw, headers: { 'webhook-id': 'evt-forged', 'webhook-timestamp': String(Math.floor(Date.now() / 1000)), 'webhook-signature': 'v1,ZmFrZQ==' } });
  r = await invoke(invalidReq);
  check('invalid Dodo webhook signature cannot grant Premium', r.status === 401 && !DB.events.has('evt-forged'));
  r = await invoke(await signedWebhook('{', 'evt-malformed-json'));
  check('signed malformed webhook JSON receives a client error instead of an unexpected server error', r.status === 400);
  r = await invoke(await signedWebhook('[]', 'evt-invalid-top-level'));
  check('signed valid JSON with an invalid top-level shape receives a client error', r.status === 400);

  const oldCancel = { type: 'subscription.cancelled', timestamp: new Date().toISOString(), data: { status: 'cancelled', subscription_id: 'sub-old', product_id: 'pdt_monthly_test', metadata: { app_user_id: 'sim-user-1', plan: 'monthly' } } };
  r = await invoke(await signedWebhook(body(oldCancel), 'evt-old-cancel'));
  check('late cancellation from an old subscription does not cancel replacement subscription', r.status === 200 && DB.entitlements.get('sim-user-1')?.active === 1 && DB.entitlements.get('sim-user-1')?.subscription_id === 'sub-new');

  const spoofedOwnerEvent = { type: 'subscription.updated', timestamp: new Date(Date.now() - 1000).toISOString(), data: { status: 'active', subscription_id: 'sub-new', product_id: 'pdt_monthly_test', metadata: { app_user_id: 'sim-user-9', plan: 'monthly' } } };
  r = await invoke(await signedWebhook(body(spoofedOwnerEvent), 'evt-spoof-owner'));
  check('existing subscription mapping overrides forged metadata user ID', r.status === 200 && DB.entitlements.get('sim-user-1')?.subscription_id === 'sub-new' && !DB.entitlements.has('sim-user-9'));

  const orderingBase = Date.now() - 20000;
  const activateOld = { type: 'subscription.active', timestamp: new Date(orderingBase).toISOString(), data: { status: 'active', subscription_id: 'sim-old-sub', product_id: 'pdt_monthly_test', metadata: { app_user_id: 'sim-user-5', plan: 'monthly' } } };
  r = await invoke(await signedWebhook(body(activateOld), 'evt-order-old-first'));
  const activateReplacement = { type: 'subscription.active', timestamp: new Date(orderingBase + 2000).toISOString(), data: { status: 'active', subscription_id: 'sim-new-sub', product_id: 'pdt_annual_test', metadata: { app_user_id: 'sim-user-5', plan: 'annual' } } };
  r = await invoke(await signedWebhook(body(activateReplacement), 'evt-order-new'));
  r = await invoke(await signedWebhook(body(activateOld), 'evt-order-old-replayed'));
  check('delayed old activation cannot overwrite a newer annual subscription', r.status === 200 && DB.entitlements.get('sim-user-5')?.active === 1 && DB.entitlements.get('sim-user-5')?.subscription_id === 'sim-new-sub' && DB.entitlements.get('sim-user-5')?.plan === 'annual');

  const activateForProductChange = { type: 'subscription.active', timestamp: new Date(orderingBase).toISOString(), data: { status: 'active', subscription_id: 'sim-product-change', product_id: 'pdt_monthly_test', metadata: { app_user_id: 'sim-user-6', plan: 'monthly' } } };
  r = await invoke(await signedWebhook(body(activateForProductChange), 'evt-product-change-active'));
  const planChangedUnknownProduct = { type: 'subscription.plan_changed', timestamp: new Date(orderingBase + 2000).toISOString(), data: { status: 'active', subscription_id: 'sim-product-change', product_id: 'pdt-not-life-pulse', metadata: { app_user_id: 'sim-user-6', plan: 'monthly' } } };
  r = await invoke(await signedWebhook(body(planChangedUnknownProduct), 'evt-product-change-unknown'));
  check('subscription changed to an unconfigured product loses Premium access', r.status === 200 && DB.entitlements.get('sim-user-6')?.active === 0);

  const activateMissingProduct = { type: 'subscription.active', timestamp: new Date(orderingBase).toISOString(), data: { status: 'active', subscription_id: 'sim-missing-product', product_id: 'pdt_monthly_test', metadata: { app_user_id: 'sim-user-7', plan: 'monthly' } } };
  r = await invoke(await signedWebhook(body(activateMissingProduct), 'evt-missing-product-active'));
  const cancelMissingProductSub = { type: 'subscription.cancelled', timestamp: new Date(orderingBase + 2000).toISOString(), data: { status: 'cancelled', subscription_id: 'sim-missing-product', product_id: 'pdt_monthly_test', metadata: { app_user_id: 'sim-user-7', plan: 'monthly' } } };
  r = await invoke(await signedWebhook(body(cancelMissingProductSub), 'evt-missing-product-cancel'));
  const incompleteResurrection = { type: 'subscription.active', timestamp: new Date(orderingBase + 4000).toISOString(), data: { status: 'active', subscription_id: 'sim-missing-product', metadata: { app_user_id: 'sim-user-7', plan: 'monthly' } } };
  r = await invoke(await signedWebhook(body(incompleteResurrection), 'evt-missing-product-resurrection'));
  check('active event without product ID cannot resurrect an inactive subscription', r.status === 200 && DB.entitlements.get('sim-user-7')?.active === 0);

  const immediateCancelStart = { type: 'subscription.active', timestamp: new Date(Date.now() - 3000).toISOString(), data: { status: 'active', subscription_id: 'sim-immediate-cancel', product_id: 'pdt_monthly_test', metadata: { app_user_id: 'sim-user-9', plan: 'monthly' } } };
  r = await invoke(await signedWebhook(body(immediateCancelStart), 'evt-immediate-start'));
  const immediateCancel = { type: 'subscription.cancelled', timestamp: new Date(Date.now() + 1000).toISOString(), data: { status: 'cancelled', cancel_at_next_billing_date: false, next_billing_date: new Date(Date.now() + 30 * 86400000).toISOString(), expires_at: new Date().toISOString(), subscription_id: 'sim-immediate-cancel', product_id: 'pdt_monthly_test', metadata: { app_user_id: 'sim-user-9', plan: 'monthly' } } };
  r = await invoke(await signedWebhook(body(immediateCancel), 'evt-immediate-cancel'));
  check('explicit immediate cancellation revokes access even when the ordinary next billing date is later', r.status === 200 && DB.entitlements.get('sim-user-9')?.active === 0);
  const ambiguousCancelStart = { type: 'subscription.active', timestamp: new Date(Date.now() - 3000).toISOString(), data: { status: 'active', subscription_id: 'sim-ambiguous-cancel', product_id: 'pdt_monthly_test', metadata: { app_user_id: 'sim-user-10', plan: 'monthly' } } };
  r = await invoke(await signedWebhook(body(ambiguousCancelStart), 'evt-ambiguous-cancel-start'));
  const ambiguousCancel = { type: 'subscription.cancelled', timestamp: new Date(Date.now() + 1000).toISOString(), data: { status: 'cancelled', next_billing_date: new Date(Date.now() + 30 * 86400000).toISOString(), subscription_id: 'sim-ambiguous-cancel', product_id: 'pdt_monthly_test', metadata: { app_user_id: 'sim-user-10', plan: 'monthly' } } };
  r = await invoke(await signedWebhook(body(ambiguousCancel), 'evt-ambiguous-cancel'));
  check('cancellation without Dodo’s scheduled-cancellation flag does not infer paid-through access from the ordinary next billing date', r.status === 200 && DB.entitlements.get('sim-user-10')?.active === 0);

  const retryableActivation = { type: 'subscription.active', timestamp: new Date(orderingBase).toISOString(), data: { status: 'active', subscription_id: 'sim-retry-sub', product_id: 'pdt_monthly_test', metadata: { app_user_id: 'sim-user-8', plan: 'monthly' } } };
  const retryableActivationRaw = body(retryableActivation);
  DB.failNextEntitlementWrite = true;
  r = await invoke(await signedWebhook(retryableActivationRaw, 'evt-entitlement-retry'));
  check('transient entitlement write failure returns safely without activating Premium', r.status === 500 && !DB.entitlements.has('sim-user-8') && !DB.events.has('evt-entitlement-retry'));
  r = await invoke(await signedWebhook(retryableActivationRaw, 'evt-entitlement-retry'));
  check('Dodo retry can recover after a transient entitlement write failure', r.status === 200 && DB.entitlements.get('sim-user-8')?.active === 1);

  const pastDueStart = { type: 'subscription.active', timestamp: new Date().toISOString(), data: { status: 'active', subscription_id: 'sub-past-due', product_id: 'pdt_monthly_test', metadata: { app_user_id: 'sim-user-4', plan: 'monthly' } } };
  r = await invoke(await signedWebhook(body(pastDueStart), 'evt-past-due-start'));
  check('separate user can activate a verified monthly subscription', r.status === 200 && DB.entitlements.get('sim-user-4')?.active === 1);
  const pastDueEvent = { type: 'subscription.past_due', timestamp: new Date(Date.now() + 1000).toISOString(), data: { status: 'past_due', subscription_id: 'sub-past-due', past_due_ends_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(), product_id: 'pdt_monthly_test', metadata: { app_user_id: 'sim-user-4', plan: 'monthly' } } };
  r = await invoke(await signedWebhook(body(pastDueEvent), 'evt-past-due-status'));
  check('past-due subscription retains Premium only until Dodo’s supplied grace deadline', r.status === 200 && DB.entitlements.get('sim-user-4')?.active === 1 && DB.entitlements.get('sim-user-4')?.billing_status === 'past_due');
  r = await invoke(request('/api/premium/status', { headers: authHeadersUser4 }));
  const graceStatus = await r.json();
  check('Premium status endpoint exposes real grace deadline and keeps access active during grace', r.status === 200 && graceStatus.active === true && graceStatus.billingStatus === 'past_due' && Date.parse(graceStatus.pastDueEndsAt) > Date.now());
  const recoveryCheckoutCalls = calls.length;
  r = await invoke(request('/api/dodo/checkout', { method: 'POST', headers: { ...authHeadersUser4, 'Content-Type': 'application/json' }, body: body({ plan: 'monthly' }) }));
  check('a past-due member is directed to subscription recovery instead of opening a duplicate checkout', r.status === 409 && calls.length === recoveryCheckoutCalls && (await r.json()).error.includes('payment recovery'));
  r = await invoke(request('/api/ai/usage', { headers: authHeadersUser4 }));
  check('Premium AI allowance remains available during the provider-defined grace period', r.status === 200 && (await r.json()).daily.limit === 12);
  const renewedEvent = { type: 'subscription.renewed', timestamp: new Date(Date.now() + 2000).toISOString(), data: { status: 'active', subscription_id: 'sub-past-due', product_id: 'pdt_monthly_test', metadata: { app_user_id: 'sim-user-4', plan: 'monthly' } } };
  r = await invoke(await signedWebhook(body(renewedEvent), 'evt-renewed-after-grace'));
  check('verified renewal returns billing state to active and clears the grace deadline', r.status === 200 && DB.entitlements.get('sim-user-4')?.active === 1 && DB.entitlements.get('sim-user-4')?.billing_status === 'active' && DB.entitlements.get('sim-user-4')?.past_due_ends_at === null);
  const expiredGraceEvent = { type: 'subscription.past_due', timestamp: new Date(Date.now() + 3000).toISOString(), data: { status: 'past_due', subscription_id: 'sub-past-due', past_due_ends_at: new Date(Date.now() - 60 * 1000).toISOString(), product_id: 'pdt_monthly_test', metadata: { app_user_id: 'sim-user-4', plan: 'monthly' } } };
  r = await invoke(await signedWebhook(body(expiredGraceEvent), 'evt-past-due-expired'));
  check('expired provider grace deadline ends Premium access instead of inventing extra time', r.status === 200 && DB.entitlements.get('sim-user-4')?.active === 0 && DB.entitlements.get('sim-user-4')?.billing_status === 'past_due');
  r = await invoke(request('/api/premium/status', { headers: authHeadersUser4 }));
  check('expired grace deadline is enforced by the live status read even before a later on-hold webhook', r.status === 200 && (await r.json()).level === 'free');
  const holdEvent = { type: 'subscription.on_hold', timestamp: new Date(Date.now() + 4000).toISOString(), data: { status: 'on_hold', subscription_id: 'sub-past-due', product_id: 'pdt_monthly_test', metadata: { app_user_id: 'sim-user-4' } } };
  r = await invoke(await signedWebhook(body(holdEvent), 'evt-subscription-on-hold'));
  check('Dodo on-hold lifecycle event moves the matching subscription into a recoverable hold state', r.status === 200 && DB.entitlements.get('sim-user-4')?.active === 0 && DB.entitlements.get('sim-user-4')?.billing_status === 'on_hold');
  const unpausedEvent = { type: 'subscription.unpaused', timestamp: new Date(Date.now() + 5000).toISOString(), data: { status: 'active', subscription_id: 'sub-past-due', product_id: 'pdt_monthly_test', metadata: { app_user_id: 'sim-user-4' } } };
  r = await invoke(await signedWebhook(body(unpausedEvent), 'evt-subscription-unpaused'));
  check('verified subscription.unpaused can reactivate the linked subscription and clear recovery state', r.status === 200 && DB.entitlements.get('sim-user-4')?.active === 1 && DB.entitlements.get('sim-user-4')?.billing_status === 'active');
  const updatedPastDueWithoutGrace = { type: 'subscription.updated', timestamp: new Date(Date.now() + 6000).toISOString(), data: { status: 'past_due', subscription_id: 'sub-past-due', product_id: 'pdt_monthly_test', metadata: { app_user_id: 'sim-user-4' } } };
  r = await invoke(await signedWebhook(body(updatedPastDueWithoutGrace), 'evt-past-due-no-grace'));
  check('subscription.updated with past_due status but no provider grace deadline fails closed', r.status === 200 && DB.entitlements.get('sim-user-4')?.active === 0 && DB.entitlements.get('sim-user-4')?.billing_status === 'past_due');
  r = await invoke(request('/api/ai/usage', { headers: authHeadersUser4 }));
  check('Premium AI limits return to Free limits immediately after provider grace expires', r.status === 200 && (await r.json()).daily.limit === 3);
  const dunningRecovered = { type: 'dunning.recovered', timestamp: new Date(Date.now() + 6500).toISOString(), data: { subscription_id: 'sub-past-due', payment_id: 'pay-dunning-recovered', status: 'recovered' } };
  r = await invoke(await signedWebhook(body(dunningRecovered), 'evt-dunning-recovered'));
  check('dunning recovery is observed but cannot grant Premium without an active subscription lifecycle event', r.status === 200 && (await r.json()).observed === true && DB.entitlements.get('sim-user-4')?.active === 0);
  const activeAfterDunning = { type: 'subscription.updated', timestamp: new Date(Date.now() + 7000).toISOString(), data: { status: 'active', subscription_id: 'sub-past-due', product_id: 'pdt_monthly_test', metadata: { app_user_id: 'sim-user-4' } } };
  r = await invoke(await signedWebhook(body(activeAfterDunning), 'evt-active-after-dunning'));
  check('newer subscription.updated active state recovers access after payment recovery', r.status === 200 && DB.entitlements.get('sim-user-4')?.active === 1 && DB.entitlements.get('sim-user-4')?.billing_status === 'active');

  const scheduleUpdate = { type: 'subscription.updated', timestamp: new Date(Date.now() + 3000).toISOString(), data: { status: 'active', cancel_at_next_billing_date: true, next_billing_date: new Date(Date.now() + 30 * 86400000).toISOString(), subscription_id: 'sub-new', product_id: 'pdt_monthly_test', metadata: { app_user_id: 'sim-user-1', plan: 'monthly' } } };
  r = await invoke(await signedWebhook(body(scheduleUpdate), 'evt-scheduled-cancel-update'));
  const scheduledEnd = DB.entitlements.get('sim-user-1')?.access_until_at;
  const cancel = { type: 'subscription.cancelled', timestamp: new Date(Date.now() + 5000).toISOString(), data: { status: 'cancelled', cancel_at_next_billing_date: true, next_billing_date: scheduledEnd, subscription_id: 'sub-new', product_id: 'pdt_monthly_test', metadata: { app_user_id: 'sim-user-1', plan: 'monthly' } } };
  r = await invoke(await signedWebhook(body(cancel), 'evt-cancel-current'));
  check('scheduled cancellation preserves Premium through Dodo next_billing_date', r.status === 200 && DB.entitlements.get('sim-user-1')?.active === 1 && DB.entitlements.get('sim-user-1')?.billing_status === 'cancelled' && DB.entitlements.get('sim-user-1')?.access_until_at === scheduledEnd);
  r = await invoke(request('/api/premium/status', { headers: authHeaders }));
  const scheduledStatus = await r.json();
  check('Premium status exposes the scheduled paid-through date while access remains active', r.status === 200 && scheduledStatus.level === 'premium' && scheduledStatus.accessUntilAt === scheduledEnd);
  DB.entitlements.get('sim-user-1').access_until_at = new Date(Date.now() - 1000).toISOString();
  r = await invoke(request('/api/premium/status', { headers: authHeaders }));
  check('stored scheduled-cancellation access expires at its paid-through date on status reads', r.status === 200 && (await r.json()).level === 'free');

  r = await invoke(request('/api/expert/deep', { method: 'POST', headers: { ...authHeaders, 'Content-Type': 'application/json' }, body: body({ question: 'Can I use Deep Expert?' }) }));
  check('Free account is blocked from Deep Expert by server-side entitlement check', r.status === 403);
  r = await invoke(request('/api/expert/pulse', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: 'x'.repeat(25 * 1024) }));
  check('oversized AI prompt is rejected before any provider request', r.status === 413);
  env.GROQ_API_KEY = undefined;
  const callsBeforeNoAi = calls.length;
  r = await invoke(request('/api/dodo/checkout', { method: 'POST', headers: { ...authHeaders, 'Content-Type': 'application/json' }, body: body({ plan: 'monthly' }) }));
  check('Premium checkout is blocked when no AI provider is configured, preventing an unusable paid first session', r.status === 503 && calls.length === callsBeforeNoAi && (await r.json()).error.includes('AI provider'));
  r = await invoke(request('/api/expert/pulse', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body({ question: 'What next?' }) }));
  check('AI is unavailable without a provider key and responds cleanly instead of calling a provider', r.status === 503);

  env.GROQ_API_KEY = 'groq-test-key';
  env.AI_MONTHLY_BUDGET_USD = '1';
  const guestHeaders = { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.7' };
  r = await invoke(request('/api/expert/pulse', { method: 'POST', headers: guestHeaders, body: body({ question: 'What next?' }) }));
  check('Groq primary can answer while conservative monthly budget remains available', r.status === 200 && (await r.clone().json()).provider === 'Groq');
  check('GPT-OSS request preserves visible completion budget and excludes private reasoning', providerRequests.at(-1).reasoning_effort === 'low' && providerRequests.at(-1).include_reasoning === false && providerRequests.at(-1).max_completion_tokens === 500);
  r = await invoke(request('/api/expert/pulse', { method: 'POST', headers: guestHeaders, body: body({ question: 'What should change?' }) }));
  check('second guest AI request is allowed within the two-request daily quota', r.status === 200);
  const freeMonth = DB.monthly.get(new Date().toISOString().slice(0, 7));
  check('Groq requests commit conservative estimated cost rather than assuming a provider free tier is a hard billing cap', freeMonth?.request_count === 2 && freeMonth?.groq_request_count === 2 && freeMonth?.estimated_cost_usd > 0 && freeMonth?.reserved_cost_usd === 0);
  groqMode = 'think';
  const reasoningHeaders = { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.19' };
  r = await invoke(request('/api/expert/pulse', { method: 'POST', headers: reasoningHeaders, body: body({ question: 'A test decision' }) }));
  const sanitizedAdvice = await r.json();
  check('provider reasoning tags and internal prompt text are stripped before expert advice reaches the browser', r.status === 200 && !sanitizedAdvice.advice.includes('<think>') && !sanitizedAdvice.advice.includes('Internal prompt instructions') && sanitizedAdvice.advice.includes('VISIBLE SIGNAL'));
  groqMode = 'success';
  const providerCallsBeforeLimit = providerCalls.length;
  r = await invoke(request('/api/expert/pulse', { method: 'POST', headers: guestHeaders, body: body({ question: 'Third free guest request' }) }));
  check('guest daily AI quota blocks the third request without calling a provider', r.status === 429 && providerCalls.length === providerCallsBeforeLimit);

  const freeUserDB = new MockD1();
  const freeUserEnv = { ...env, DB: freeUserDB, AI_USER_DAILY_FREE_REQUESTS: '1', AI_MONTHLY_BUDGET_USD: '1' };
  const freeUserInvoke = req => onRequest({ request: req, env: freeUserEnv, params: {}, waitUntil() {}, passThroughOnException() {} });
  r = await freeUserInvoke(request('/api/expert/pulse', { method: 'POST', headers: { ...authHeaders, 'Content-Type': 'application/json' }, body: body({ question: 'Free account first request' }) }));
  check('authenticated Free user can use one allowed Standard Expert request', r.status === 200);
  const callsBeforeFreeUserLimit = providerCalls.length;
  r = await freeUserInvoke(request('/api/expert/pulse', { method: 'POST', headers: { ...authHeaders, 'Content-Type': 'application/json' }, body: body({ question: 'Free account second request' }) }));
  check('authenticated Free user daily cap rejects the next request', r.status === 429 && providerCalls.length === callsBeforeFreeUserLimit);

  const limitedDB = new MockD1();
  const limitedEnv = { ...env, DB: limitedDB, AI_MONTHLY_REQUEST_LIMIT: '1', AI_MONTHLY_BUDGET_USD: '1' };
  const limitedInvoke = req => onRequest({ request: req, env: limitedEnv, params: {}, waitUntil() {}, passThroughOnException() {} });
  const limitedReq = () => request('/api/expert/pulse', { method: 'POST', headers: { ...guestHeaders, 'CF-Connecting-IP': '203.0.113.8' }, body: body({ question: 'One request only' }) });
  r = await limitedInvoke(limitedReq());
  check('first request under a one-call global monthly cap succeeds', r.status === 200);
  r = await limitedInvoke(limitedReq());
  check('global monthly AI request cap blocks the next attempt and rolls back daily reservation', r.status === 429 && limitedDB.daily.values().next().value?.request_count === 1);

  groqMode = 'rate-limit';
  const paidDB = new MockD1();
  const paidEnv = { ...env, DB: paidDB, GONKAROUTER_API_KEY: 'gonka-test-key', AI_MONTHLY_BUDGET_USD: '1' };
  const paidInvoke = req => onRequest({ request: req, env: paidEnv, params: {}, waitUntil() {}, passThroughOnException() {} });
  r = await paidInvoke(request('/api/expert/pulse', { method: 'POST', headers: { ...guestHeaders, 'CF-Connecting-IP': '203.0.113.9' }, body: body({ question: 'Can fallback work?' }) }));
  const fallbackResult = await r.json();
  const paidMonth = paidDB.monthly.get(new Date().toISOString().slice(0, 7));
  check('retryable Groq rate limit can route to the configured fallback', r.status === 200 && fallbackResult.provider === 'GonkaRouter');
  check('fallback accounting records both actual provider attempts and their conservative cost', paidMonth?.groq_request_count === 1 && paidMonth?.gonka_request_count === 1 && paidMonth?.estimated_cost_usd > 0 && paidMonth?.reserved_cost_usd === 0);

  const unavailableDB = new MockD1();
  const unavailableEnv = { ...env, DB: unavailableDB, GONKAROUTER_API_KEY: 'gonka-test-key', AI_MONTHLY_BUDGET_USD: '1' };
  const unavailableInvoke = req => onRequest({ request: req, env: unavailableEnv, params: {}, waitUntil() {}, passThroughOnException() {} });
  groqMode = 'rate-limit';
  gonkaMode = 'failure';
  r = await unavailableInvoke(request('/api/expert/pulse', { method: 'POST', headers: { ...guestHeaders, 'CF-Connecting-IP': '203.0.113.11' }, body: body({ question: 'Both providers unavailable?' }) }));
  const unavailableMonth = unavailableDB.monthly.get(new Date().toISOString().slice(0, 7));
  check('both provider failures are reported without a success-shaped fallback', r.status === 503 && unavailableMonth?.groq_request_count === 1 && unavailableMonth?.gonka_request_count === 1 && unavailableMonth?.estimated_cost_usd > 0);
  groqMode = 'success';
  gonkaMode = 'success';

  groqMode = 'success';
  const zeroBudgetDB = new MockD1();
  const zeroBudgetEnv = { ...env, DB: zeroBudgetDB, GONKAROUTER_API_KEY: 'gonka-test-key', AI_MONTHLY_BUDGET_USD: '0.00000001' };
  const zeroBudgetInvoke = req => onRequest({ request: req, env: zeroBudgetEnv, params: {}, waitUntil() {}, passThroughOnException() {} });
  const beforeBudgetProviderCalls = providerCalls.length;
  r = await zeroBudgetInvoke(request('/api/expert/pulse', { method: 'POST', headers: { ...guestHeaders, 'CF-Connecting-IP': '203.0.113.10' }, body: body({ question: 'Must be blocked before paid AI' }) }));
  check('paid-capable AI request is refused before provider call when estimated budget is too small', r.status === 429 && providerCalls.length === beforeBudgetProviderCalls);

  // Simulate an active Premium entitlement to check that the server can serve the gated route.
  DB.entitlements.get('sim-user-1').active = 1;
  DB.entitlements.get('sim-user-1').access_until_at = null;
  r = await invoke(request('/api/expert/deep', { method: 'POST', headers: { ...authHeaders, 'Content-Type': 'application/json' }, body: body({ question: 'Use my sealed evidence' }) }));
  check('active Premium account can use Deep Expert under the configured daily limits', r.status === 200 && (await r.json()).depth === 'deep');
  const builtInQuestion = 'I have 90 minutes tonight. A work presentation due tomorrow needs 60 minutes. A certification course needs 45 minutes to keep my streak. I promised to call my sister for 15 minutes. What should I do?';
  const builtInCallsBefore = providerCalls.length;
  const noAiEnv={...env,GROQ_API_KEY:undefined,GONKAROUTER_API_KEY:undefined};
  r=await onRequest({request:request('/api/expert/deep',{method:'POST',headers:{...authHeaders,'Content-Type':'application/json'},body:body({question:builtInQuestion})}),env:noAiEnv,params:{},waitUntil(){},passThroughOnException(){}});
  const builtInAnswer=await r.json();
  check('authenticated paid built-in reasoning works without a provider and protects the exact time budget',r.status===200 && builtInAnswer.source==='built-in' && builtInAnswer.advice.includes('120 minutes') && builtInAnswer.advice.includes('30-minute shortfall') && providerCalls.length===builtInCallsBefore);
  const freeLocalDB=new MockD1();
  r=await onRequest({request:request('/api/expert/deep',{method:'POST',headers:{...authHeaders,'Content-Type':'application/json'},body:body({question:builtInQuestion})}),env:{...noAiEnv,DB:freeLocalDB},params:{},waitUntil(){},passThroughOnException(){}});
  check('built-in paid reasoning still requires the real entitlement',r.status===403 && providerCalls.length===builtInCallsBefore);
  // Modeled persona cases capture what is actually sent to the configured model.
  // Provider output is mocked, so these checks do not assert real-world advice quality.
  const personaCases = [
    ['student-freelancer', 'I have 90 minutes tonight. The proposal needs 60 minutes and exam revision needs 45 minutes. What should I do?', ['90 minutes','60 minutes','45']],
    ['busy parent', 'I have 40 minutes before pickup and two work priorities. The urgent report takes 30 minutes.', ['40 minutes','pickup','30 minutes']],
    ['career choice', 'Offer A is 35 hours/week; B is 45 hours/week with a shorter commute. Which fits my learning goal?', ['35 hours','45 hours','learning goal']],
    ['new subscriber', 'I have no history. I need a first step to stop postponing an application.', ['no history','application']],
    ['returning learner', 'My recorded study sessions are inconsistent. What evidence actually supports a change?', ['recorded study','evidence']],
    ['overwhelmed visitor', 'I feel overwhelmed and need a small next step, not a lecture.', ['overwhelmed','small next step']],
    ['skeptical owner', 'I can start with two unpaid product interviews or build a new feature. How do I test which matters?', ['product interviews','new feature']],
  ];
  for (const [name, question, facts] of personaCases) {
    const personaDB = new MockD1();
    personaDB.entitlements.set('sim-user-1', { user_id:'sim-user-1',level:'premium',active:1,plan:'monthly',updated_at:new Date().toISOString(),billing_status:'active' });
    const personaEnv = {...env, DB:personaDB};
    const personaInvoke = req => onRequest({request:req,env:personaEnv,params:{},waitUntil(){},passThroughOnException(){}});
    const recentDays = name === 'returning learner' ? [{date:'2026-12-28',completed:1,total:2,score:51,scoreDelta:1,missions:[{text:'Review chapter 4',outcome:'did',area:'Learning'}]}] : [];
    r = await personaInvoke(request('/api/expert/deep',{method:'POST',headers:{...authHeaders,'Content-Type':'application/json'},body:body({question,recentDays})}));
    const req = providerRequests.at(-1);
    const system = req.messages[0].content, userPrompt = req.messages[1].content;
    if (name === 'student-freelancer') check('Deep Expert receives deterministic 105 minute total and 15-minute shortfall', userPrompt.includes('105 minutes') && userPrompt.includes('15-minute shortfall'));
    check('Deep Expert persona: '+name+' has concrete facts, recommendation, alternatives and checkpoint contract',r.status===200 && facts.every(f=>userPrompt.includes(f)) && ['MY READ','TRADE-OFF','NEXT MOVE','CHECKPOINT','WHAT WOULD CHANGE IT'].every(key=>system.includes(key)) && (recentDays.length ? userPrompt.includes('2026-12-28') && userPrompt.includes('Review chapter 4') : userPrompt.includes('none; this is day-one context')));
  }
  const cappedDB = new MockD1();
  const cappedEnv = {...env, DB:cappedDB, AI_MONTHLY_BUDGET_USD:'0'};
  const cappedInvoke = req => onRequest({request:req,env:cappedEnv,params:{},waitUntil(){},passThroughOnException(){}});
  const beforeCappedCheckout = calls.length;
  r = await cappedInvoke(request('/api/dodo/checkout',{method:'POST',headers:{...authHeaders,'Content-Type':'application/json'},body:body({plan:'monthly'})}));
  check('a new paid checkout is not created when the configured AI capacity is exhausted',r.status===503 && (await r.json()).category==='ai_capacity_unavailable' && calls.length===beforeCappedCheckout);
  groqMode = 'truncated';
  const truncatedDB = new MockD1();
  const truncatedInvoke = req=>onRequest({request:req,env:{...env,DB:truncatedDB},params:{},waitUntil(){},passThroughOnException(){}});
  r = await truncatedInvoke(request('/api/expert/pulse',{method:'POST',headers:{...guestHeaders,'CF-Connecting-IP':'203.0.113.100'},body:body({question:'Compare two realistic deadlines'})}));
  check('a truncated provider result is not counted as a successful AI decision',r.status===503 && (await r.json()).category==='ai_provider_unavailable');
  groqMode = 'bad-math';
  const badMathDB = new MockD1();
  badMathDB.entitlements.set('sim-user-1',{user_id:'sim-user-1',level:'premium',active:1,plan:'monthly',updated_at:new Date().toISOString(),billing_status:'active'});
  const badMathInvoke=req=>onRequest({request:req,env:{...env,DB:badMathDB},params:{},waitUntil(){},passThroughOnException(){}});
  r=await badMathInvoke(request('/api/expert/deep',{method:'POST',headers:{...authHeaders,'Content-Type':'application/json'},body:body({question:'Compare two options with different constraints'})}));
  check('an invalid explicit provider calculation is withheld rather than shown as correct paid advice',r.status===422&&(await r.json()).category==='ai_answer_unverified');
  groqMode = 'success';

  const premiumLimitDB = new MockD1();
  premiumLimitDB.entitlements.set('sim-user-1', { user_id: 'sim-user-1', level: 'premium', active: 1, plan: 'monthly', subscription_id: 'sub-premium-limit', customer_id: 'cus-premium', updated_at: new Date().toISOString(), last_event_at: new Date().toISOString() });
  const premiumLimitEnv = { ...env, DB: premiumLimitDB, AI_USER_DAILY_PREMIUM_REQUESTS: '1', AI_MONTHLY_BUDGET_USD: '1' };
  const premiumLimitInvoke = req => onRequest({ request: req, env: premiumLimitEnv, params: {}, waitUntil() {}, passThroughOnException() {} });
  const deepRequest = () => request('/api/expert/deep', { method: 'POST', headers: { ...authHeaders, 'Content-Type': 'application/json' }, body: body({ question: 'Premium allowed request' }) });
  r = await premiumLimitInvoke(deepRequest());
  check('active Premium account can use Deep Expert within a one-call configured cap', r.status === 200);
  const callsBeforePremiumLimit = providerCalls.length;
  r = await premiumLimitInvoke(deepRequest());
  check('Premium daily AI cap blocks excess Deep Expert calls server-side', r.status === 429 && providerCalls.length === callsBeforePremiumLimit);

  const reserveDB = new MockD1();
  reserveDB.entitlements.set('sim-user-1', { user_id: 'sim-user-1', level: 'premium', active: 1, plan: 'monthly', subscription_id: 'sub-reserve', customer_id: 'cus-reserve', updated_at: new Date().toISOString(), last_event_at: new Date().toISOString() });
  const reserveEnv = { ...env, DB: reserveDB, AI_MONTHLY_BUDGET_USD: '1', AI_MONTHLY_REQUEST_LIMIT: '4' };
  const reserveInvoke = req => onRequest({ request: req, env: reserveEnv, params: {}, waitUntil() {}, passThroughOnException() {} });
  for (let i = 0; i < 2; i++) {
    r = await reserveInvoke(request('/api/expert/pulse', { method: 'POST', headers: { ...guestHeaders, 'CF-Connecting-IP': '203.0.113.50' }, body: body({ question: 'Free preview' }) }));
    check('free previews work before the paid reserve threshold', r.status === 200);
  }
  r = await reserveInvoke(request('/api/expert/pulse', { method: 'POST', headers: { ...guestHeaders, 'CF-Connecting-IP': '203.0.113.51' }, body: body({ question: 'Another guest' }) }));
  check('guest requests cannot consume the paid half of the global request cap', r.status === 429);
  r = await reserveInvoke(deepRequest());
  check('authenticated Premium can still use reserved global capacity', r.status === 200);

  const feedCallsBefore = providerCalls.length;
  r = await invoke(request('/api/pulse/feed'));
  const firstFeed = await r.json();
  check('shared daily feed is generated through the existing metered provider route and marked as generated', r.status === 200 && firstFeed.generated === true && firstFeed.cards.length === 3 && providerCalls.length === feedCallsBefore + 1);
  r = await invoke(request('/api/pulse/feed'));
  const cachedFeed = await r.json();
  check('shared daily feed is served from one daily cache rather than generating per visitor', r.status === 200 && cachedFeed.generated === true && cachedFeed.cached === true && providerCalls.length === feedCallsBefore + 1);
  const fallbackDB = new MockD1();
  const fallbackEnv = { ...env, DB: fallbackDB, GROQ_API_KEY: undefined, GONKAROUTER_API_KEY: undefined };
  const fallbackInvoke = req => onRequest({ request: req, env: fallbackEnv, params: {}, waitUntil() {}, passThroughOnException() {} });
  r = await fallbackInvoke(request('/api/pulse/feed'));
  const localFeed = await r.json();
  check('shared feed degrades to clearly labelled local copy when providers are unavailable', r.status === 200 && localFeed.generated === false && localFeed.source === 'local' && localFeed.cards.length === 3);
  feedMode = 'duplicate';
  const duplicateFeedDB = new MockD1();
  const duplicateFeedInvoke = req => onRequest({ request: req, env: { ...env, DB: duplicateFeedDB }, params: {}, waitUntil() {}, passThroughOnException() {} });
  r = await duplicateFeedInvoke(request('/api/pulse/feed'));
  const rejectedDuplicateFeed = await r.json();
  check('shared feed rejects duplicate cards and caches only labelled local fallback', r.status === 200 && rejectedDuplicateFeed.generated === false && rejectedDuplicateFeed.source === 'local');
  feedMode = 'unsafe';
  const unsafeFeedDB = new MockD1();
  const unsafeFeedInvoke = req => onRequest({ request: req, env: { ...env, DB: unsafeFeedDB }, params: {}, waitUntil() {}, passThroughOnException() {} });
  r = await unsafeFeedInvoke(request('/api/pulse/feed'));
  const rejectedUnsafeFeed = await r.json();
  check('shared feed rejects known unsafe content instead of distributing it as generated output', r.status === 200 && rejectedUnsafeFeed.generated === false && rejectedUnsafeFeed.source === 'local');
  feedMode = 'normal';

  const failedRefund = { type: 'refund.failed', timestamp: new Date(Date.now() + 6000).toISOString(), data: { refund_id: 'rf-failed-1', payment_id: 'pay-life-1', subscription_id: 'sub-new' } };
  r = await invoke(await signedWebhook(body(failedRefund), 'evt-refund-failed'));
  check('failed refund is audited without revoking an otherwise active subscription', r.status === 200 && !DB.riskCases.has('rf-failed-1') && DB.entitlements.get('sim-user-1')?.active === 1);
  const disputeOpened = { type: 'dispute.opened', timestamp: new Date(Date.now() + 7000).toISOString(), data: { dispute_id: 'dp-life-1', payment_id: 'pay-life-1', subscription_id: 'sub-new' } };
  r = await invoke(await signedWebhook(body(disputeOpened), 'evt-dispute-open'));
  r = await invoke(request('/api/premium/status', { headers: authHeaders }));
  const disputedStatus = await r.json();
  check('open dispute is persisted, audited, and blocks Premium access pending outcome', r.status === 200 && disputedStatus.level === 'free' && disputedStatus.riskReviewRequired === true && DB.riskEvents.has('evt-dispute-open'));
  const disputeWon = { type: 'dispute.won', timestamp: new Date(Date.now() + 8000).toISOString(), data: { dispute_id: 'dp-life-1', payment_id: 'pay-life-1', subscription_id: 'sub-new' } };
  r = await invoke(await signedWebhook(body(disputeWon), 'evt-dispute-won'));
  r = await invoke(request('/api/premium/status', { headers: authHeaders }));
  check('a later documented dispute-won outcome resolves the risk block', r.status === 200 && (await r.json()).level === 'premium');
  const refundSucceeded = { type: 'refund.succeeded', timestamp: new Date(Date.now() + 9000).toISOString(), data: { refund_id: 'rf-success-1', payment_id: 'pay-life-1', subscription_id: 'sub-new' } };
  r = await invoke(await signedWebhook(body(refundSucceeded), 'evt-refund-success'));
  r = await invoke(request('/api/premium/status', { headers: authHeaders }));
  check('successful refund is audited and pauses Premium for review rather than silently granting access', r.status === 200 && (await r.json()).riskReviewRequired === true && DB.riskEvents.has('evt-refund-success'));
  const replacedSubDB = new MockD1();
  replacedSubDB.entitlements.set('sim-user-1', { ...DB.entitlements.get('sim-user-1'), active: 1, subscription_id: 'sub-current-after-replace', access_until_at: null });
  replacedSubDB.paymentSubscriptions.set('pay-old-subscription', { payment_id: 'pay-old-subscription', subscription_id: 'sub-old-subscription', user_id: 'sim-user-1' });
  const replacedSubEnv = { ...env, DB: replacedSubDB };
  const replacedSubInvoke = req => onRequest({ request: req, env: replacedSubEnv, params: {}, waitUntil() {}, passThroughOnException() {} });
  const oldSubscriptionRefund = { type: 'refund.succeeded', timestamp: new Date(Date.now() + 10000).toISOString(), data: { refund_id: 'rf-old-subscription', payment_id: 'pay-old-subscription', subscription_id: 'sub-old-subscription' } };
  r = await replacedSubInvoke(await signedWebhook(body(oldSubscriptionRefund), 'evt-refund-old-subscription'));
  check('refunds for a replaced subscription remain auditable without blocking the current subscription', r.status === 200 && replacedSubDB.riskEvents.has('evt-refund-old-subscription') && replacedSubDB.riskCases.has('rf-old-subscription') && replacedSubDB.entitlements.get('sim-user-1')?.active === 1);

  r = await invoke(request('/api/sync/core', { method: 'PUT', headers: { ...authHeaders, 'Content-Type': 'application/json' }, body: body({ score: 65, userId: 'attacker-supplied-id' }) }));
  check('sync attaches state to verified account UID and ignores client-supplied userId', r.status === 200 && DB.states.has('sim-user-1') && !DB.states.has('attacker-supplied-id'));
  r = await invoke(request('/api/sync/core', { headers: authHeaders }));
  check('account memory GET restores only the authenticated user state', r.status === 200 && (await r.json()).state.score === 65);
  r = await invoke(request('/api/sync/core', { headers: authHeadersUser4 }));
  check('a second authenticated UID cannot read another account memory', r.status === 200 && (await r.json()).state === null);

  const sealPayload = {
    timezone: 'UTC',
    day: {
      id: 'seal-sim-1', score: 61, balance: 42, scoreDelta: 1, balanceDelta: 2,
      completed: 2, total: 3, areas: ['Work', 'Health'], mode: 'STEADY',
      challengeId: 'focus20', challengeCompleted: true, challengeAttribute: 'intelligence',
      missions: [
        { id: 'mission-valid', text: 'Practise a valuable skill', area: 'Learning', outcome: 'did', developmentAttribute: 'intelligence' },
        { id: 'mission-invalid', text: 'Unmapped activity', area: 'Work', outcome: 'did', developmentAttribute: 'popularity' },
      ],
    },
  };
  r = await invoke(request('/api/seal', { method: 'POST', headers: { ...authHeaders, 'Content-Type': 'application/json' }, body: body(sealPayload) }));
  const firstSeal = await r.json();
  check('authenticated day seal stores server time and verified account ownership', r.status === 201 && firstSeal.sealed === true && firstSeal.seal.sealedAt && firstSeal.seal.timezone === 'UTC' && firstSeal.seal.lifePulseDayNumber >= 1 && DB.seals.has(`sim-user-1|${firstSeal.seal.date}`));
  check('authenticated seal preserves allowlisted Future Self attribute evidence and drops invalid attributes', firstSeal.seal.missions[0].developmentAttribute === 'intelligence' && firstSeal.seal.missions[1].developmentAttribute === undefined && firstSeal.seal.challengeAttribute === 'intelligence');
  r = await invoke(request('/api/seal', { method: 'POST', headers: { ...authHeaders, 'Content-Type': 'application/json' }, body: body(sealPayload) }));
  check('server rejects a duplicate seal for the same local calendar date', r.status === 409);
  r = await invoke(request(`/api/seal/status?timezone=${encodeURIComponent('UTC')}`, { headers: authHeaders }));
  const sealStatus = await r.json();
  check('sealed state survives an API reload and includes its recorded local time', r.status === 200 && sealStatus.sealed === true && sealStatus.seal.localTime && sealStatus.seal.score === 61);
  r = await invoke(request(`/api/seal/status?timezone=${encodeURIComponent('UTC')}`, { headers: authHeadersUser4 }));
  check('seal history is isolated between authenticated users', r.status === 200 && (await r.json()).sealed === false);
  const timezoneChangeDB = new MockD1();
  const yesterdayForTimezoneChange = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  timezoneChangeDB.seals.set(`sim-user-4|${yesterdayForTimezoneChange}`, {
    user_id: 'sim-user-4', local_date: yesterdayForTimezoneChange, timezone: 'UTC', sealed_at: new Date().toISOString(), local_time: '12:00',
    life_pulse_day_number: 4, progress_json: JSON.stringify({ date: yesterdayForTimezoneChange, score: 60, balance: 40 }),
  });
  const timezoneChangeEnv = { ...env, DB: timezoneChangeDB };
  const timezoneChangeInvoke = req => onRequest({ request: req, env: timezoneChangeEnv, params: {}, waitUntil() {}, passThroughOnException() {} });
  r = await timezoneChangeInvoke(request(`/api/seal/status?timezone=${encodeURIComponent('Pacific/Kiritimati')}`, { headers: authHeadersUser4 }));
  check('seal status exposes a server-side timezone-change lock before the user retries', r.status === 200 && (await r.json()).timezoneChangeBlocked === true);
  r = await timezoneChangeInvoke(request('/api/seal', { method: 'POST', headers: { ...authHeadersUser4, 'Content-Type': 'application/json' }, body: body({ ...sealPayload, timezone: 'Pacific/Kiritimati' }) }));
  check('timezone changes cannot bypass a recent authenticated server seal', r.status === 409);
  r = await invoke(request('/api/sync/core', { headers: authHeaders }));
  const restoredSeal = await r.json();
  check('account sync restores server-sealed records as authoritative history', r.status === 200 && restoredSeal.state.history[0].sealedAt === firstSeal.seal.sealedAt && restoredSeal.state.life.score === 61);

  const nextDayDB = new MockD1();
  const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  const nowStamp = new Date().toISOString();
  nextDayDB.seals.set(`sim-user-1|${yesterday}`, {
    user_id: 'sim-user-1', local_date: yesterday, timezone: 'UTC', sealed_at: nowStamp, local_time: '23:59',
    life_pulse_day_number: 4, progress_json: JSON.stringify({ date: yesterday, score: 60, balance: 40 }),
  });
  const nextDayEnv = { ...env, DB: nextDayDB };
  const nextDayInvoke = req => onRequest({ request: req, env: nextDayEnv, params: {}, waitUntil() {}, passThroughOnException() {} });
  r = await nextDayInvoke(request('/api/seal', { method: 'POST', headers: { ...authHeaders, 'Content-Type': 'application/json' }, body: body(sealPayload) }));
  check('same-timezone sealing unlocks on the next server-confirmed local calendar date', r.status === 201);

  console.log(`\nROUTE SIMULATION SUMMARY: ${tests.length} route scenarios passed.`);
  console.log('LIMITATION: simulated tokens, D1 test double and mocked Dodo/API edge responses; not live services, visual browser flows, real payment processing, concurrency, or load testing.');
  globalThis.fetch = originalFetch;
})().catch(err => { console.error(err); process.exitCode = 1; });
