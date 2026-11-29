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
const compiled = ts.transpileModule(source, {
  fileName: sourcePath,
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  reportDiagnostics: true,
});
const syntaxErrors = (compiled.diagnostics || []).filter(x => x.category === ts.DiagnosticCategory.Error);
assert.equal(syntaxErrors.length, 0, 'Cloudflare API source must transpile without syntax errors');
const moduleObj = { exports: {} };
new Function('exports', 'module', compiled.outputText)(moduleObj.exports, moduleObj);
const onRequest = moduleObj.exports.onRequest;
assert.equal(typeof onRequest, 'function', 'exported Pages Functions handler exists');

const b64url = value => Buffer.from(value).toString('base64url');
const enc = new TextEncoder();

class MockD1 {
  constructor() { this.entitlements = new Map(); this.events = new Map(); this.states = new Map(); this.daily = new Map(); this.monthly = new Map(); this.analyticsVisitors = new Map(); this.analyticsDaily = new Map(); this.analyticsReceipts = new Map(); this.failNextEntitlementWrite = false; }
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
      if (/first_seen_date BETWEEN/.test(sql)) total = [...this.analyticsVisitors.values()].filter(row => row.first_seen_date >= a[0] && row.first_seen_date <= a[1]).length;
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
    if (/SELECT user_id, plan, active, last_event_at FROM entitlements WHERE subscription_id/.test(sql)) {
      for (const e of this.entitlements.values()) {
        if (e.subscription_id === a[0]) return { user_id: e.user_id, plan: e.plan, active: e.active, last_event_at: e.last_event_at || null };
      }
      return null;
    }
    if (/SELECT user_id, level, active, plan, subscription_id, customer_id, updated_at, last_event_at, billing_status, past_due_ends_at, last_payment_failed_at, payment_retry_attempt, last_payment_event_at FROM entitlements WHERE user_id/.test(sql)) {
      const row = this.entitlements.get(a[0]);
      return row ? { billing_status: 'active', payment_retry_attempt: 0, ...row } : null;
    }
    if (/SELECT state_json, updated_at FROM user_state WHERE user_id/.test(sql)) return this.states.get(a[0]) || null;
    if (/SELECT request_count FROM ai_monthly_usage/.test(sql)) return this.monthly.get(a[0]) || null;
    if (/SELECT request_count, input_tokens, output_tokens FROM ai_daily_usage/.test(sql)) return this.daily.get(`${a[0]}|${a[1]}`) || null;
    if (/SELECT request_count FROM ai_daily_usage/.test(sql)) return this.daily.get(`${a[0]}|${a[1]}`) || null;
    return null;
  }
  async all(sql, a) {
    if (/SELECT date, event, count FROM analytics_daily/.test(sql)) {
      return { results: [...this.analyticsDaily.values()].filter(row => row.date >= a[0] && row.date <= a[1]).map(row => ({ ...row })) };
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
    if (/INSERT INTO entitlements\(/.test(sql)) {
      const [uid, plan, subscription_id, customer_id, updated_at, last_event_at] = a;
      const previous = this.entitlements.get(uid);
      if (previous?.last_event_at && previous.last_event_at >= last_event_at) return { meta: { changes: 0 } };
      this.entitlements.set(uid, { user_id: uid, level: 'premium', active: 1, plan, billing_status: 'active', past_due_ends_at: null, last_payment_failed_at: null, payment_retry_attempt: 0,
        subscription_id: subscription_id || previous?.subscription_id || null,
        customer_id: customer_id || previous?.customer_id || null, updated_at, last_event_at });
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
    if (/UPDATE entitlements SET active=0, billing_status=\?, past_due_ends_at=NULL/.test(sql)) {
      const [billingStatus, updatedAt, lastEventAt, uid, sub, comparison] = a; const e = this.entitlements.get(uid);
      if (e && e.subscription_id === sub && (!e.last_event_at || e.last_event_at < comparison)) {
        e.active = 0; e.billing_status = billingStatus; e.past_due_ends_at = null; e.updated_at = updatedAt; e.last_event_at = lastEventAt; return { meta: { changes: 1 } };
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
    if (/UPDATE entitlements SET billing_status='active', past_due_ends_at=NULL, last_payment_failed_at=NULL/.test(sql)) {
      const [updatedAt, lastEventAt, uid, sub, comparison] = a; const e = this.entitlements.get(uid);
      if (e && e.subscription_id === sub && e.active === 1 && (!e.last_event_at || e.last_event_at < comparison)) {
        e.billing_status = 'active'; e.past_due_ends_at = null; e.last_payment_failed_at = null; e.payment_retry_attempt = 0; e.updated_at = updatedAt; e.last_event_at = lastEventAt; return { meta: { changes: 1 } };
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
  const providerCalls = [];
  let groqMode = 'success';
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url.includes('securetoken@system.gserviceaccount.com')) return Response.json({ keys: [keyPair.publicJwk] });
    if (url.includes('test.dodopayments.com/checkouts')) {
      calls.push({ url, body: JSON.parse(init.body) });
      return Response.json({ checkout_url: 'https://checkout.example.test/session', session_id: 'cs-test-1' });
    }
    if (url.includes('api.groq.com')) {
      providerCalls.push('Groq');
      if (groqMode === 'rate-limit') return Response.json({ error: { message: 'simulated rate limit' } }, { status: 429 });
      return Response.json({ choices: [{ message: { content: 'WHAT I SEE: simulated evidence. WHY IT MATTERS: one clear signal. DO THIS NEXT: choose one small action.' } }], usage: { prompt_tokens: 120, completion_tokens: 80, total_tokens: 200 } });
    }
    if (url.includes('api.gonkarouter.io')) {
      providerCalls.push('GonkaRouter');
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
  const invoke = req => onRequest({ request: req, env, params: {}, waitUntil() {}, passThroughOnException() {} });
  const body = (obj) => JSON.stringify(obj);
  const tests = [];
  const check = (name, condition) => { assert.ok(condition, name); tests.push(name); console.log(`PASS  ${name}`); };
  let r;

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
  r = await invoke(request('/api/dodo/checkout', { method: 'POST', headers: { ...authHeaders, 'Content-Type': 'application/json' }, body: body({ plan: 'monthly' }) }));
  const checkout = await r.json();
  check('valid monthly checkout returns a redirect to the in-app Premium route but does not grant Premium', r.status === 200 && checkout.checkoutUrl && DB.entitlements.size === 0 && calls[0].body.product_cart[0].product_id === 'pdt_monthly_test' && calls[0].body.metadata.app_user_id === 'sim-user-1' && calls[0].body.return_url === 'https://life-pulse.test/app?status=success&plan=monthly&tab=premium');
  r = await invoke(request('/api/premium/status', { headers: authHeaders }));
  check('checkout return alone leaves access Free until verified webhook', (await r.json()).level === 'free');
  r = await invoke(request('/api/dodo/checkout', { method: 'POST', headers: { ...authHeaders, 'Content-Type': 'application/json' }, body: body({ plan: 'annual' }) }));
  check('annual checkout uses the distinct annual product ID and returns to the Premium screen', r.status === 200 && calls[1].body.product_cart[0].product_id === 'pdt_annual_test' && calls[1].body.metadata.plan === 'annual' && calls[1].body.return_url === 'https://life-pulse.test/app?status=success&plan=annual&tab=premium');
  r = await invoke(request('/api/dodo/portal', { method: 'POST', headers: { ...authHeaders, 'Content-Type': 'application/json' }, body: body({}) }));
  check('billing portal cannot be opened before an entitlement has a verified customer link', r.status === 404 && calls.length === 2);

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
  const paymentRecoveredEvent = { type: 'payment.succeeded', timestamp: new Date(Date.now() + 1500).toISOString(), data: { status: 'succeeded', subscription_ids: ['sub-new'], is_multi_subscription: false, metadata: { app_user_id: 'sim-user-1' } } };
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

  const cancel = { type: 'subscription.cancelled', timestamp: new Date(Date.now() + 5000).toISOString(), data: { status: 'cancelled', subscription_id: 'sub-new', product_id: 'pdt_monthly_test', metadata: { app_user_id: 'sim-user-1', plan: 'monthly' } } };
  r = await invoke(await signedWebhook(body(cancel), 'evt-cancel-current'));
  check('matching subscription cancellation deactivates Premium', r.status === 200 && DB.entitlements.get('sim-user-1')?.active === 0);
  r = await invoke(request('/api/premium/status', { headers: authHeaders }));
  check('Premium status reflects cancellation and returns the account to Free', r.status === 200 && (await r.json()).level === 'free');

  r = await invoke(request('/api/expert/deep', { method: 'POST', headers: { ...authHeaders, 'Content-Type': 'application/json' }, body: body({ question: 'Can I use Deep Expert?' }) }));
  check('Free account is blocked from Deep Expert by server-side entitlement check', r.status === 403);
  r = await invoke(request('/api/expert/pulse', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: 'x'.repeat(25 * 1024) }));
  check('oversized AI prompt is rejected before any provider request', r.status === 413);
  env.GROQ_API_KEY = undefined;
  r = await invoke(request('/api/dodo/checkout', { method: 'POST', headers: { ...authHeaders, 'Content-Type': 'application/json' }, body: body({ plan: 'monthly' }) }));
  check('Premium checkout is blocked when no AI provider is configured, preventing an unusable paid first session', r.status === 503 && calls.length === 2 && (await r.json()).error.includes('AI provider'));
  r = await invoke(request('/api/expert/pulse', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body({ question: 'What next?' }) }));
  check('AI is unavailable without a provider key and responds cleanly instead of calling a provider', r.status === 503);

  env.GROQ_API_KEY = 'groq-test-key';
  env.AI_MONTHLY_BUDGET_USD = '1';
  const guestHeaders = { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.7' };
  r = await invoke(request('/api/expert/pulse', { method: 'POST', headers: guestHeaders, body: body({ question: 'What next?' }) }));
  check('Groq primary can answer while conservative monthly budget remains available', r.status === 200 && (await r.clone().json()).provider === 'Groq');
  r = await invoke(request('/api/expert/pulse', { method: 'POST', headers: guestHeaders, body: body({ question: 'What should change?' }) }));
  check('second guest AI request is allowed within the two-request daily quota', r.status === 200);
  const freeMonth = DB.monthly.get(new Date().toISOString().slice(0, 7));
  check('Groq requests commit conservative estimated cost rather than assuming a provider free tier is a hard billing cap', freeMonth?.request_count === 2 && freeMonth?.groq_request_count === 2 && freeMonth?.estimated_cost_usd > 0 && freeMonth?.reserved_cost_usd === 0);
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
  check('paid fallback consumes a conservative estimated-cost reservation', paidMonth?.gonka_request_count === 1 && paidMonth?.estimated_cost_usd > 0 && paidMonth?.reserved_cost_usd === 0);

  groqMode = 'success';
  const zeroBudgetDB = new MockD1();
  const zeroBudgetEnv = { ...env, DB: zeroBudgetDB, GONKAROUTER_API_KEY: 'gonka-test-key', AI_MONTHLY_BUDGET_USD: '0.00000001' };
  const zeroBudgetInvoke = req => onRequest({ request: req, env: zeroBudgetEnv, params: {}, waitUntil() {}, passThroughOnException() {} });
  const beforeBudgetProviderCalls = providerCalls.length;
  r = await zeroBudgetInvoke(request('/api/expert/pulse', { method: 'POST', headers: { ...guestHeaders, 'CF-Connecting-IP': '203.0.113.10' }, body: body({ question: 'Must be blocked before paid AI' }) }));
  check('paid-capable AI request is refused before provider call when estimated budget is too small', r.status === 429 && providerCalls.length === beforeBudgetProviderCalls);

  // Simulate an active Premium entitlement to check that the server can serve the gated route.
  DB.entitlements.get('sim-user-1').active = 1;
  r = await invoke(request('/api/expert/deep', { method: 'POST', headers: { ...authHeaders, 'Content-Type': 'application/json' }, body: body({ question: 'Use my sealed evidence' }) }));
  check('active Premium account can use Deep Expert under the configured daily limits', r.status === 200 && (await r.json()).depth === 'deep');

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

  r = await invoke(request('/api/sync/core', { method: 'PUT', headers: { ...authHeaders, 'Content-Type': 'application/json' }, body: body({ score: 65, userId: 'attacker-supplied-id' }) }));
  check('sync attaches state to verified account UID and ignores client-supplied userId', r.status === 200 && DB.states.has('sim-user-1') && !DB.states.has('attacker-supplied-id'));
  r = await invoke(request('/api/sync/core', { headers: authHeaders }));
  check('account memory GET restores only the authenticated user state', r.status === 200 && (await r.json()).state.score === 65);

  console.log(`\nROUTE SIMULATION SUMMARY: ${tests.length} route scenarios passed.`);
  console.log('LIMITATION: simulated tokens, D1 test double and mocked Dodo/API edge responses; not live services, visual browser flows, real payment processing, concurrency, or load testing.');
  globalThis.fetch = originalFetch;
})().catch(err => { console.error(err); process.exitCode = 1; });
