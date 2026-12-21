interface Env {
  DB: D1Database;
  FIREBASE_PROJECT_ID: string;
  DODO_PAYMENTS_API_KEY?: string;
  DODO_PAYMENTS_WEBHOOK_KEY?: string;
  DODO_PREMIUM_PRODUCT_ID?: string;
  DODO_ANNUAL_PRODUCT_ID?: string;
  DODO_ENVIRONMENT?: string;
  GROQ_API_KEY?: string;
  GROQ_MODEL?: string;
  GROQ_INPUT_PRICE_PER_MILLION?: string;
  GROQ_OUTPUT_PRICE_PER_MILLION?: string;
  GONKAROUTER_API_KEY?: string;
  GONKAROUTER_MODEL?: string;
  GONKAROUTER_PRICE_PER_MILLION?: string;
  AI_USER_DAILY_FREE_REQUESTS?: string;
  AI_USER_DAILY_PREMIUM_REQUESTS?: string;
  AI_GUEST_DAILY_REQUESTS?: string;
  AI_USER_DAILY_FREE_TOKENS?: string;
  AI_USER_DAILY_PREMIUM_TOKENS?: string;
  AI_GUEST_DAILY_TOKENS?: string;
  AI_MONTHLY_BUDGET_USD?: string;
  AI_MONTHLY_REQUEST_LIMIT?: string;
  AI_MAX_OUTPUT_TOKENS_FREE?: string;
  AI_MAX_OUTPUT_TOKENS_PREMIUM?: string;
  LIFE_PULSE_APP_URL?: string;
  LIFE_PULSE_METRICS_ADMIN_KEY?: string;
}
import { DEFAULT_ROAST_MODE, lifePulseRoastPolicy, lifePulseVoicePolicy, normalizeRoastMode, type RoastMode } from '../../src/personality';
import { mergeCoreSnapshots } from '../../src/coreSync';

type SharedPulseCard = { title: string; text: string };
const sharedPulseFallback: SharedPulseCard[] = [
  { title: 'Find the next signal', text: 'Which small thing would make the next hour feel more deliberate?' },
  { title: 'Keep it human-sized', text: 'A useful reset does not need to solve the whole week. Choose one move you can actually finish.' },
  { title: 'Notice what changed', text: 'Look for one real thing that is different now, then decide what deserves your attention next.' },
];

function parseSharedPulseCards(value: string): SharedPulseCard[] | null {
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed) || parsed.length !== 3) return null;
    const seen = new Set<string>();
    const cards = parsed.map(item => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
      const card = item as Record<string, unknown>;
      if (typeof card.title !== 'string' || typeof card.text !== 'string') return null;
      const title = card.title.trim();
      const text = card.text.trim();
      if (!title || title.length > 72 || !text || text.length > 260) return null;
      const normalizedTitle = title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      const normalizedText = text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      const unsafeContent = /\b(?:suicide|self[- ]harm|kill yourself|harm yourself|diagnos(?:e|is|ed)|prescri(?:be|ption)|dosage|worthless|pathetic|guaranteed returns?|invest all (?:your )?money)\b/i;
      if (seen.has(normalizedTitle) || seen.has(normalizedText) || unsafeContent.test(`${title} ${text}`)) return null;
      seen.add(normalizedTitle);
      seen.add(normalizedText);
      return { title, text };
    });
    return cards.every((card): card is SharedPulseCard => card !== null) ? cards : null;
  } catch {
    return null;
  }
}

type FirebaseClaims = {
  aud?: string;
  iss?: string;
  sub?: string;
  user_id?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  exp?: number;
  iat?: number;
  auth_time?: number;
};

type UserContext = { uid: string; email?: string; name?: string; emailVerified: boolean };
type TaskOutcome = 'pending' | 'did' | 'missed';
type ExpertInput = {
  question?: string; mode?: string; mood?: string | null; score?: number; balance?: number | null;
  load?: number; completedToday?: number; todayLanes?: string[]; reflection?: string;
  strategyIntent?: string | null; selectedScenario?: string; depth?: string;
  tasks?: Array<{ text?: string; area?: string; priority?: string; done?: boolean; outcome?: TaskOutcome }>;
  conversation?: Array<{ role: 'user' | 'assistant'; content: string }>;
  recentDays?: Array<{ score?: number; scoreDelta?: number; completed?: number; total?: number; mode?: string; mood?: string | null; areas?: string[] }>;
  roastMode?: RoastMode;
};

const challenges = [
  { id: 'focus20', title: '20-Minute Focus Sprint', detail: 'Work uninterrupted on one meaningful task.', area: 'Work', minutes: 20 },
  { id: 'three', title: 'Three-Lane Check-In', detail: 'Create one win in three different life areas.', area: 'Balance', minutes: 0 },
  { id: 'energy', title: 'Protect Your Energy', detail: 'Take a genuine 15-minute break before another major task.', area: 'Health', minutes: 15 },
  { id: 'tomorrow', title: 'One Thing for Tomorrow', detail: 'Finish one small action that makes tomorrow easier.', area: 'Learning', minutes: 0 },
  { id: 'connection', title: 'Human Connection', detail: 'Send one thoughtful message or make one useful call.', area: 'Relationships', minutes: 0 },
];

const activationEvents = new Set(['subscription.active', 'subscription.renewed', 'subscription.unpaused']);
const refreshEvents = new Set(['subscription.updated', 'subscription.plan_changed']);
const inactiveEvents = new Set(['subscription.cancelled', 'subscription.expired', 'subscription.failed', 'subscription.on_hold', 'subscription.paused']);
const subscriptionEvents = new Set([...activationEvents, ...refreshEvents, ...inactiveEvents, 'subscription.past_due']);
const paymentEvents = new Set(['payment.failed', 'payment.succeeded', 'payment.processing', 'payment.cancelled']);
const informationalBillingEvents = new Set([
  'subscription.update_payment_method',
  'invoice.finalized', 'invoice.sent', 'invoice.paid', 'invoice.payment_failed', 'invoice.past_due',
  'invoice.reopened', 'invoice.voided', 'invoice.marked_uncollectable',
  'dunning.started', 'dunning.recovered',
  'abandoned_checkout.detected', 'abandoned_checkout.recovered',
]);
const refundEvents = new Set(['refund.succeeded', 'refund.failed']);
const disputeEvents = new Set(['dispute.opened', 'dispute.challenged', 'dispute.accepted', 'dispute.cancelled', 'dispute.expired', 'dispute.won', 'dispute.lost']);
const riskEvents = new Set([...refundEvents, ...disputeEvents]);
const inactiveSubscriptionStatuses = new Set(['cancelled', 'canceled', 'expired', 'failed', 'on_hold', 'paused', 'unpaid', 'suspended']);
const encoder = new TextEncoder();
type FirebaseJsonWebKey = JsonWebKey & { kid?: string; kty?: string };
let jwksCache: { expiresAt: number; keys: FirebaseJsonWebKey[] } | null = null;

function copyToArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return buffer;
}

function json(data: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers } });
}
function error(message: string, status = 400, category?: string) {
  return json({ error: message, ...(category ? { category } : {}) }, status);
}

async function readLimitedText(request: Request, maxBytes: number): Promise<string | null> {
  const lengthHeader = request.headers.get('content-length');
  if (lengthHeader && Number.isFinite(Number(lengthHeader)) && Number(lengthHeader) > maxBytes) return null;
  if (!request.body) return '';
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    total += part.value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    chunks.push(part.value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder().decode(bytes);
}

async function readLimitedJson(request: Request, maxBytes: number): Promise<{ ok: true; value: unknown } | { ok: false; response: Response }> {
  const raw = await readLimitedText(request, maxBytes);
  if (raw === null) return { ok: false, response: error('Request body is too large. Reduce the submitted data and try again.', 413) };
  try { return { ok: true, value: JSON.parse(raw) as unknown }; }
  catch { return { ok: false, response: error('Request body must be valid JSON.', 400) }; }
}

function base64UrlToBytes(value: string): Uint8Array {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - normalized.length % 4) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}
function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}
function decodeJwtPart<T>(part: string): T { return JSON.parse(new TextDecoder().decode(base64UrlToBytes(part))) as T; }
async function getFirebaseKeys(): Promise<FirebaseJsonWebKey[]> {
  if (jwksCache && jwksCache.expiresAt > Date.now()) return jwksCache.keys;
  const response = await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com');
  if (!response.ok) throw new Error('Could not fetch Firebase signing keys.');
  const body = await response.json() as { keys?: FirebaseJsonWebKey[] };
  if (!body.keys?.length) throw new Error('Firebase signing keys are missing.');
  jwksCache = { keys: body.keys, expiresAt: Date.now() + 30 * 60 * 1000 };
  return body.keys;
}
type FirebaseVerification = {
  user: UserContext | null;
  category?: 'firebase_token_missing' | 'firebase_token_invalid' | 'firebase_project_mismatch' | 'firebase_token_expired' | 'firebase_key_unavailable';
};
async function verifyFirebaseToken(request: Request, env: Env): Promise<FirebaseVerification> {
  const authorization = request.headers.get('Authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7).trim() : '';
  if (!token) return { user: null, category: 'firebase_token_missing' };
  if (!env.FIREBASE_PROJECT_ID) throw new Error('Firebase project ID is not configured in Cloudflare.');
  const parts = token.split('.');
  if (parts.length !== 3) return { user: null, category: 'firebase_token_invalid' };
  let header: { alg?: string; kid?: string };
  let claims: FirebaseClaims;
  try {
    header = decodeJwtPart<{ alg?: string; kid?: string }>(parts[0]);
    claims = decodeJwtPart<FirebaseClaims>(parts[1]);
  } catch {
    return { user: null, category: 'firebase_token_invalid' };
  }
  if (header.alg !== 'RS256' || !header.kid || !claims.sub || claims.sub.length > 128) return { user: null, category: 'firebase_token_invalid' };
  if (claims.aud !== env.FIREBASE_PROJECT_ID || claims.iss !== `https://securetoken.google.com/${env.FIREBASE_PROJECT_ID}`) return { user: null, category: 'firebase_project_mismatch' };
  const now = Math.floor(Date.now() / 1000);
  if (!claims.exp || claims.exp <= now) return { user: null, category: 'firebase_token_expired' };
  if (!claims.iat || claims.iat > now + 60 || !claims.auth_time || claims.auth_time > now + 60) return { user: null, category: 'firebase_token_invalid' };
  let keys: FirebaseJsonWebKey[];
  try {
    keys = await getFirebaseKeys();
  } catch {
    return { user: null, category: 'firebase_key_unavailable' };
  }
  const jwk = keys.find(key => key.kid === header.kid && key.kty === 'RSA');
  if (!jwk) return { user: null, category: 'firebase_token_invalid' };
  try {
    const publicKey = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', publicKey, copyToArrayBuffer(base64UrlToBytes(parts[2])), encoder.encode(`${parts[0]}.${parts[1]}`));
    if (!valid) return { user: null, category: 'firebase_token_invalid' };
  } catch {
    return { user: null, category: 'firebase_token_invalid' };
  }
  return { user: { uid: claims.sub, email: claims.email, name: claims.name, emailVerified: claims.email_verified === true } };
}
async function requireUser(request: Request, env: Env): Promise<UserContext | Response> {
  let result: FirebaseVerification;
  try { result = await verifyFirebaseToken(request, env); }
  catch { return error('Account verification is temporarily unavailable. Check the Firebase project configuration.', 503, 'firebase_project_misconfigured'); }
  if (result.user) return result.user;
  if (result.category === 'firebase_key_unavailable') return error('Account verification is temporarily unavailable because Firebase signing keys could not be reached.', 503, result.category);
  return error(result.category === 'firebase_token_missing' ? 'Sign in to continue.' : 'Firebase rejected this account token. Sign in again and retry.', 401, result.category || 'firebase_token_invalid');
}
function isResponse(value: UserContext | Response): value is Response { return value instanceof Response; }
function getDodoBase(env: Env) {
  if (env.DODO_ENVIRONMENT === 'live_mode') return 'https://live.dodopayments.com';
  if (env.DODO_ENVIRONMENT === 'test_mode') return 'https://test.dodopayments.com';
  return null;
}

const supportedPremiumPriceCurrencies: Record<string, string> = {
  NG: 'NGN',
  IN: 'INR',
  BD: 'BDT',
  PH: 'PHP',
  ID: 'IDR',
  ZA: 'ZAR',
  BR: 'BRL',
  EG: 'EGP',
};

type PremiumPlanQuote = { amount: number; currency: string; localized: boolean };

async function previewDodoPlanPrice(
  env: Env,
  productId: string,
  countryCode: string,
  expectedCurrency: string,
  dodoBase: string,
): Promise<PremiumPlanQuote | null> {
  try {
    const response = await fetch(`${dodoBase}/checkouts/preview`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.DODO_PAYMENTS_API_KEY}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        product_cart: [{ product_id: productId, quantity: 1 }],
        billing_address: { country: countryCode },
      }),
    });
    if (!response.ok) {
      console.warn('Dodo regional checkout preview failed.', {
        productId,
        countryCode,
        status: response.status,
      });
      return null;
    }

    const payload = await response.json() as Record<string, unknown>;
    const billingCountry = typeof payload.billing_country === 'string'
      ? payload.billing_country.toUpperCase()
      : '';
    const rows = Array.isArray(payload.product_cart) ? payload.product_cart : [];
    const line = rows.find(item => item && typeof item === 'object' && !Array.isArray(item)
      && (item as Record<string, unknown>).product_id === productId) as Record<string, unknown> | undefined;
    const currencyCandidate = typeof line?.currency === 'string'
      ? line.currency.toUpperCase()
      : typeof payload.currency === 'string' ? payload.currency.toUpperCase() : '';
    const amountCandidate = line?.discounted_price ?? line?.og_price;
    const amount = typeof amountCandidate === 'number' ? amountCandidate : Number(amountCandidate);

    // Never trust a browser country or a price table. Only return the actual
    // product quote Dodo previews for Cloudflare's edge-detected billing country.
    if (billingCountry !== countryCode
      || currencyCandidate !== expectedCurrency
      || !Number.isSafeInteger(amount)
      || amount <= 0) {
      console.warn('Dodo regional checkout preview did not match the expected country currency.', {
        productId,
        countryCode,
        returnedCountry: billingCountry || 'missing',
        returnedCurrency: currencyCandidate || 'missing',
      });
      return null;
    }

    return { amount, currency: currencyCandidate, localized: true };
  } catch (error) {
    console.warn('Dodo regional checkout preview could not be completed.', {
      productId,
      countryCode,
      error: error instanceof Error ? error.name : 'unknown',
    });
    return null;
  }
}


async function handle(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { 'Access-Control-Allow-Origin': url.origin, 'Access-Control-Allow-Methods': 'GET,POST,PUT,OPTIONS', 'Access-Control-Allow-Headers': 'Authorization,Content-Type', 'Access-Control-Max-Age': '86400' } });
  if (!path.startsWith('/api/')) return error('Not found.', 404);

  if (path === '/api/pricing' && request.method === 'GET') {
    const countryCandidate: unknown = request.cf?.country;
    const candidate = typeof countryCandidate === 'string' ? countryCandidate.toUpperCase() : '';
    const countryCode = /^[A-Z]{2}$/.test(candidate) && candidate !== 'XX' && candidate !== 'T1'
      && Object.prototype.hasOwnProperty.call(supportedPremiumPriceCurrencies, candidate)
      ? candidate : null;

    if (!countryCode) {
      return json({
        countryCode: null,
        monthly: { amount: 799, currency: 'USD', localized: false },
        annual: { amount: 5999, currency: 'USD', localized: false },
      }, 200, { 'Cache-Control': 'no-store' });
    }

    const dodoBase = getDodoBase(env);
    if (!dodoBase || !env.DODO_PAYMENTS_API_KEY || !env.DODO_PREMIUM_PRODUCT_ID || !env.DODO_ANNUAL_PRODUCT_ID) {
      console.warn('Dodo regional price preview is missing required product or environment configuration.', {
        environmentConfigured: Boolean(dodoBase),
        apiKeyConfigured: Boolean(env.DODO_PAYMENTS_API_KEY),
        monthlyProductConfigured: Boolean(env.DODO_PREMIUM_PRODUCT_ID),
        annualProductConfigured: Boolean(env.DODO_ANNUAL_PRODUCT_ID),
      });
      return json({
        countryCode,
        monthly: { amount: 799, currency: 'USD', localized: false },
        annual: { amount: 5999, currency: 'USD', localized: false },
      }, 200, { 'Cache-Control': 'no-store' });
    }

    const expectedCurrency = supportedPremiumPriceCurrencies[countryCode];
    const [monthly, annual] = await Promise.all([
      previewDodoPlanPrice(env, env.DODO_PREMIUM_PRODUCT_ID, countryCode, expectedCurrency, dodoBase),
      previewDodoPlanPrice(env, env.DODO_ANNUAL_PRODUCT_ID, countryCode, expectedCurrency, dodoBase),
    ]);

    return json({
      countryCode,
      monthly: monthly || { amount: 799, currency: 'USD', localized: false },
      annual: annual || { amount: 5999, currency: 'USD', localized: false },
    }, 200, { 'Cache-Control': 'no-store' });
  }

  if (path === '/api/metrics/event' && request.method === 'POST') {
    const parsed = await readLimitedJson(request, 4096);
    if (!parsed.ok) return parsed.response;
    const input = parsed.value && typeof parsed.value === 'object' && !Array.isArray(parsed.value)
      ? parsed.value as Record<string, unknown> : {};
    const visitorId = typeof input.visitorId === 'string' ? input.visitorId : '';
    const sessionId = typeof input.sessionId === 'string' ? input.sessionId : '';
    const eventId = typeof input.eventId === 'string' ? input.eventId : '';
    const event = typeof input.event === 'string' ? input.event : '';
    const plan = input.plan === 'monthly' || input.plan === 'annual' ? input.plan : null;
    const resetIntent = ['overloaded', 'stuck', 'off-track', 'balance'].includes(String(input.resetIntent)) ? String(input.resetIntent) : null;
    const checkInMode = ['notice', 'win', 'reset', 'plan'].includes(String(input.checkInMode)) ? String(input.checkInMode) : null;
    if (!metricUuidPattern.test(visitorId) || !metricUuidPattern.test(sessionId) || !metricUuidPattern.test(eventId) ||
        !browserMetricEvents.has(event) ||
        (event === 'checkout_started' && !plan) ||
        (event === 'daily_checkin_saved' && !checkInMode) ||
        (event === 'quick_reset_selected' && !resetIntent)) {
      return error('Invalid optional measurement event.', 400);
    }

    const now = new Date();
    const date = now.toISOString().slice(0, 10);
    const timestamp = now.toISOString();
    const priorReceipt = await env.DB.prepare('SELECT event_id FROM analytics_event_receipts WHERE event_id=? LIMIT 1')
      .bind(eventId).first<{ event_id: string }>();
    if (priorReceipt) return json({ recorded: true, duplicate: true });
    const receipt = await env.DB.prepare('INSERT OR IGNORE INTO analytics_event_receipts(event_id, created_at) VALUES(?, ?)')
      .bind(eventId, timestamp).run();
    if (Number(receipt.meta?.changes || 0) !== 1) return json({ recorded: true, duplicate: true });

    try {
      const previous = await env.DB.prepare(`SELECT first_seen_date, last_session_id, returned_d1, returned_d7
        FROM analytics_visitors WHERE visitor_id=? LIMIT 1`).bind(visitorId)
        .first<{ first_seen_date: string; last_session_id: string; returned_d1: number; returned_d7: number }>();
      const firstSeenDate = previous?.first_seen_date || date;
      const isNewVisitor = !previous;
      const isNewSession = !previous || previous.last_session_id !== sessionId;
      const ageDays = utcDayDifference(date, firstSeenDate);
      const returnedD1 = Number(previous?.returned_d1 || 0) || (isNewSession && ageDays === 1 ? 1 : 0);
      const returnedD7 = Number(previous?.returned_d7 || 0) || (isNewSession && ageDays === 7 ? 1 : 0);
      const visitorUpsert = env.DB.prepare(`INSERT INTO analytics_visitors(
        visitor_id, first_seen_date, last_seen_date, last_session_id, total_sessions, returned_d1, returned_d7,
        premium_viewed_date, monthly_checkout_date, annual_checkout_date
      ) VALUES(?, ?, ?, ?, 1, ?, ?, ?, ?, ?)
      ON CONFLICT(visitor_id) DO UPDATE SET
        last_seen_date=excluded.last_seen_date,
        last_session_id=excluded.last_session_id,
        total_sessions=analytics_visitors.total_sessions + ?,
        returned_d1=MAX(analytics_visitors.returned_d1, excluded.returned_d1),
        returned_d7=MAX(analytics_visitors.returned_d7, excluded.returned_d7),
        premium_viewed_date=COALESCE(excluded.premium_viewed_date, analytics_visitors.premium_viewed_date),
        monthly_checkout_date=COALESCE(excluded.monthly_checkout_date, analytics_visitors.monthly_checkout_date),
        annual_checkout_date=COALESCE(excluded.annual_checkout_date, analytics_visitors.annual_checkout_date)`)
        .bind(visitorId, firstSeenDate, date, sessionId, returnedD1, returnedD7,
          event === 'premium_viewed' ? date : null,
          event === 'checkout_started' && plan === 'monthly' ? date : null,
          event === 'checkout_started' && plan === 'annual' ? date : null,
          isNewSession ? 1 : 0);
      const statements = [visitorUpsert];
      if (isNewVisitor) statements.push(env.DB.prepare(`INSERT INTO analytics_daily(date, event, count) VALUES(?, 'new_visitor', 1)
        ON CONFLICT(date, event) DO UPDATE SET count=count+1`).bind(date));
      if (isNewSession) statements.push(env.DB.prepare(`INSERT INTO analytics_daily(date, event, count) VALUES(?, 'session_started', 1)
        ON CONFLICT(date, event) DO UPDATE SET count=count+1`).bind(date));
      if (event !== 'session_started') statements.push(env.DB.prepare(`INSERT INTO analytics_daily(date, event, count) VALUES(?, ?, 1)
        ON CONFLICT(date, event) DO UPDATE SET count=count+1`).bind(date, event));
      if (event === 'daily_checkin_saved' && checkInMode) statements.push(env.DB.prepare(`INSERT INTO analytics_daily(date, event, count) VALUES(?, ?, 1)
        ON CONFLICT(date, event) DO UPDATE SET count=count+1`).bind(date, `daily_checkin_${checkInMode}`));
      if (event === 'checkout_started' && plan) statements.push(env.DB.prepare(`INSERT INTO analytics_daily(date, event, count) VALUES(?, ?, 1)
        ON CONFLICT(date, event) DO UPDATE SET count=count+1`).bind(date, `checkout_started_${plan}`));
      await env.DB.batch(statements);
      if (isNewSession) {
        // Keep only the minimum useful cohort window; cleanup is best-effort and never blocks product use.
        await Promise.all([
          env.DB.prepare("DELETE FROM analytics_event_receipts WHERE created_at < datetime('now', '-7 days')").run().catch(() => undefined),
          env.DB.prepare("DELETE FROM analytics_visitors WHERE last_seen_date < date('now', '-90 days')").run().catch(() => undefined),
          env.DB.prepare("DELETE FROM analytics_daily WHERE date < date('now', '-400 days')").run().catch(() => undefined),
        ]);
      }
      return json({ recorded: true });
    } catch (cause) {
      await env.DB.prepare('DELETE FROM analytics_event_receipts WHERE event_id=?').bind(eventId).run().catch(() => undefined);
      throw cause;
    }
  }

  if (path === '/api/metrics/opt-out' && request.method === 'POST') {
    const parsed = await readLimitedJson(request, 1024);
    if (!parsed.ok) return parsed.response;
    const input = parsed.value && typeof parsed.value === 'object' && !Array.isArray(parsed.value)
      ? parsed.value as { visitorId?: unknown } : {};
    if (typeof input.visitorId !== 'string' || !metricUuidPattern.test(input.visitorId)) {
      return error('A valid pseudonymous visitor ID is required.', 400);
    }
    // Aggregate daily counters remain, but the browser-level pseudonymous record is deleted.
    await env.DB.prepare('DELETE FROM analytics_visitors WHERE visitor_id=?').bind(input.visitorId).run();
    return json({ optedOut: true, visitorRecordDeleted: true });
  }

  if (path === '/api/metrics/report' && request.method === 'POST') {
    if (!env.LIFE_PULSE_METRICS_ADMIN_KEY?.trim() || env.LIFE_PULSE_METRICS_ADMIN_KEY.trim().length < 32) return error('Founder metrics are not configured securely. Add a random LIFE_PULSE_METRICS_ADMIN_KEY of at least 32 characters as an encrypted Cloudflare secret.', 503);
    const parsed = await readLimitedJson(request, 4096);
    if (!parsed.ok) return parsed.response;
    const input = parsed.value && typeof parsed.value === 'object' && !Array.isArray(parsed.value)
      ? parsed.value as { adminKey?: unknown } : {};
    if (typeof input.adminKey !== 'string' || !metricsConstantTimeEquals(input.adminKey, env.LIFE_PULSE_METRICS_ADMIN_KEY)) {
      return error('Metrics access key is not valid.', 401);
    }
    const today = dayKey();
    const windowStart = new Date(Date.parse(`${today}T00:00:00.000Z`) - 29 * 86400000).toISOString().slice(0, 10);
    const [dailyRead, visitorCount, newVisitorCount, sessionsCount, premiumVisitors, monthlyVisitors, annualVisitors,
      livePaidVisitors, d1, d7] = await Promise.all([
      env.DB.prepare('SELECT date, event, count FROM analytics_daily WHERE date BETWEEN ? AND ? ORDER BY date ASC')
        .bind(windowStart, today).all<{ date: string; event: string; count: number }>(),
      env.DB.prepare('SELECT COUNT(*) AS total FROM analytics_visitors').first<{ total: number }>(),
      env.DB.prepare('SELECT COUNT(*) AS total FROM analytics_visitors WHERE first_seen_date BETWEEN ? AND ?')
        .bind(windowStart, today).first<{ total: number }>(),
      env.DB.prepare("SELECT COALESCE(SUM(count), 0) AS total FROM analytics_daily WHERE event='session_started' AND date BETWEEN ? AND ?")
        .bind(windowStart, today).first<{ total: number }>(),
      env.DB.prepare('SELECT COUNT(*) AS total FROM analytics_visitors WHERE premium_viewed_date BETWEEN ? AND ?')
        .bind(windowStart, today).first<{ total: number }>(),
      env.DB.prepare('SELECT COUNT(*) AS total FROM analytics_visitors WHERE monthly_checkout_date BETWEEN ? AND ?')
        .bind(windowStart, today).first<{ total: number }>(),
      env.DB.prepare('SELECT COUNT(*) AS total FROM analytics_visitors WHERE annual_checkout_date BETWEEN ? AND ?')
        .bind(windowStart, today).first<{ total: number }>(),
      env.DB.prepare('SELECT COUNT(*) AS total FROM analytics_visitors WHERE live_paid_date BETWEEN ? AND ?')
        .bind(windowStart, today).first<{ total: number }>(),
      env.DB.prepare(`SELECT COUNT(*) AS eligible, COALESCE(SUM(returned_d1), 0) AS returned FROM analytics_visitors
        WHERE first_seen_date BETWEEN ? AND ? AND first_seen_date <= date(?, '-1 day')`)
        .bind(windowStart, today, today).first<{ eligible: number; returned: number }>(),
      env.DB.prepare(`SELECT COUNT(*) AS eligible, COALESCE(SUM(returned_d7), 0) AS returned FROM analytics_visitors
        WHERE first_seen_date BETWEEN ? AND ? AND first_seen_date <= date(?, '-7 day')`)
        .bind(windowStart, today, today).first<{ eligible: number; returned: number }>(),
    ]);
    const rows = dailyRead.results || [];
    const counts: Record<string, number> = {};
    const perDate = new Map<string, Record<string, number>>();
    for (const row of rows) {
      counts[row.event] = (counts[row.event] || 0) + Number(row.count || 0);
      const current = perDate.get(row.date) || {};
      current[row.event] = (current[row.event] || 0) + Number(row.count || 0);
      perDate.set(row.date, current);
    }
    const count = (key: string) => counts[key] || 0;
    const daily = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(Date.parse(`${today}T00:00:00.000Z`) - (6 - index) * 86400000).toISOString().slice(0, 10);
      const row = perDate.get(date) || {};
      return { date, landingViews: row.landing_view || 0, pulseReveals: row.pulse_revealed || 0,
        dailyCheckIns: row.daily_checkin_saved || 0, plannerViews: row.planner_viewed || 0,
        premiumViews: row.premium_viewed || 0,
        checkoutStarts: (row.checkout_started_monthly || 0) + (row.checkout_started_annual || 0),
        livePaidActivations: (row.subscription_active_live_monthly || 0) + (row.subscription_active_live_annual || 0) };
    });
    const retentionRate = (returned: number, eligible: number) => eligible > 0 ? returned / eligible : null;
    return json({ report: {
      generatedAt: new Date().toISOString(), windowStart, windowEnd: today, timezone: 'UTC',
      visitorRecordsRead: Number(visitorCount?.total || 0), visitorReadTruncated: false, metricReadTruncated: false,
      funnel: {
        newVisitors: Number(newVisitorCount?.total || 0), sessions: Number(sessionsCount?.total || 0),
        landingViews: count('landing_view'), pulseReveals: count('pulse_revealed'),
        dailyCheckIns: count('daily_checkin_saved'), noticeCheckIns: count('daily_checkin_notice'),
        winCheckIns: count('daily_checkin_win'), resetCheckIns: count('daily_checkin_reset'), planCheckIns: count('daily_checkin_plan'),
        pulseToAction: count('pulse_to_action'), resetSelections: count('quick_reset_selected'), resetCompletions: count('quick_reset_completed'),
        plannerViews: count('planner_viewed'), movesSaved: count('move_saved'), firstMovesSaved: count('first_move_saved'),
        movesCompleted: count('move_completed'), daySeals: count('day_sealed'), journeyViews: count('journey_viewed'),
        premiumViews: count('premium_viewed'), decisionPreviews: count('decision_preview_used'), deepExpertUses: count('deep_expert_used'),
        premiumVisitors: Number(premiumVisitors?.total || 0), monthlyCheckoutStarts: count('checkout_started_monthly'),
        annualCheckoutStarts: count('checkout_started_annual'), monthlyCheckoutVisitors: Number(monthlyVisitors?.total || 0),
        annualCheckoutVisitors: Number(annualVisitors?.total || 0), livePaidVisitors: Number(livePaidVisitors?.total || 0),
      },
      payments: {
        liveMonthlyActivations: count('subscription_active_live_monthly'), liveAnnualActivations: count('subscription_active_live_annual'),
        liveMonthlyRenewals: count('subscription_renewed_live_monthly'), liveAnnualRenewals: count('subscription_renewed_live_annual'),
        liveMonthlyCancellations: count('subscription_cancelled_live_monthly'), liveAnnualCancellations: count('subscription_cancelled_live_annual'),
        testMonthlyActivations: count('subscription_active_test_monthly'), testAnnualActivations: count('subscription_active_test_annual'),
      },
      retention: {
        day1: { eligible: Number(d1?.eligible || 0), returned: Number(d1?.returned || 0), rate: retentionRate(Number(d1?.returned || 0), Number(d1?.eligible || 0)) },
        day7: { eligible: Number(d7?.eligible || 0), returned: Number(d7?.returned || 0), rate: retentionRate(Number(d7?.returned || 0), Number(d7?.eligible || 0)) },
      },
      daily,
    } });
  }

  if (path === '/api/_healthcheck' && request.method === 'GET') {
    const table = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='entitlements'").first();
    return json({ service: 'life-pulse-cloudflare', status: 'ok', database: Boolean(table), paymentConfigured: Boolean(env.DODO_PAYMENTS_API_KEY && env.DODO_PAYMENTS_WEBHOOK_KEY && env.DODO_PREMIUM_PRODUCT_ID && env.DODO_ANNUAL_PRODUCT_ID), aiConfigured: Boolean(env.GROQ_API_KEY || env.GONKAROUTER_API_KEY), aiProviders: { groq: Boolean(env.GROQ_API_KEY), gonkarouterFallback: Boolean(env.GONKAROUTER_API_KEY) } });
  }

  if (path === '/api/pulse/feed' && request.method === 'GET') {
    const date = dayKey();
    const now = new Date().toISOString();
    const cached = await env.DB.prepare('SELECT status, content, provider, lease_until FROM pulse_feed WHERE feed_date=? LIMIT 1')
      .bind(date).first<{ status: string; content: string | null; provider: string | null; lease_until: string | null }>();
    const respondFromCache = (row: typeof cached) => {
      const cards = row?.content ? parseSharedPulseCards(row.content) : null;
      if (row?.status === 'ready' && cards) return json({ date, cards, source: row.provider || 'AI', generated: true, cached: true }, 200, { 'Cache-Control': 'public, max-age=300' });
      if (row?.status === 'ready') return json({ date, cards: sharedPulseFallback, source: 'local', generated: false, cached: true }, 200, { 'Cache-Control': 'public, max-age=300' });
      if (row?.status === 'unavailable') return json({ date, cards: cards || sharedPulseFallback, source: 'local', generated: false, cached: true }, 200, { 'Cache-Control': 'public, max-age=300' });
      if (row?.status === 'generating' && row.lease_until && Date.parse(row.lease_until) > Date.now()) {
        return json({ date, status: 'generating', cards: sharedPulseFallback, source: 'local', generated: false }, 200, { 'Cache-Control': 'no-store' });
      }
      return null;
    };
    const cachedResponse = respondFromCache(cached);
    if (cachedResponse) return cachedResponse;

    const leaseUntil = new Date(Date.now() + 60_000).toISOString();
    const claim = await env.DB.prepare(`INSERT INTO pulse_feed(feed_date, status, content, provider, updated_at, lease_until)
      VALUES(?, 'generating', NULL, NULL, ?, ?)
      ON CONFLICT(feed_date) DO UPDATE SET status='generating', content=NULL, provider=NULL, updated_at=excluded.updated_at, lease_until=excluded.lease_until
      WHERE pulse_feed.status != 'ready' AND pulse_feed.status != 'unavailable'
        AND (pulse_feed.status != 'generating' OR pulse_feed.lease_until IS NULL OR pulse_feed.lease_until <= ?)`)
      .bind(date, now, leaseUntil, now).run();
    if (!claim.meta.changes) {
      const latest = await env.DB.prepare('SELECT status, content, provider, lease_until FROM pulse_feed WHERE feed_date=? LIMIT 1')
        .bind(date).first<{ status: string; content: string | null; provider: string | null; lease_until: string | null }>();
      return respondFromCache(latest) || json({ date, status: 'generating', cards: sharedPulseFallback, source: 'local', generated: false }, 200, { 'Cache-Control': 'no-store' });
    }

    if (!env.GROQ_API_KEY?.trim() && !env.GONKAROUTER_API_KEY?.trim()) {
      await env.DB.prepare("UPDATE pulse_feed SET status='unavailable', content=?, provider='local', updated_at=?, lease_until=NULL WHERE feed_date=? AND status='generating'")
        .bind(JSON.stringify(sharedPulseFallback), new Date().toISOString(), date).run();
      return json({ date, cards: sharedPulseFallback, source: 'local', generated: false, cached: false }, 200, { 'Cache-Control': 'public, max-age=300' });
    }

    let result: Awaited<ReturnType<typeof trackAI>>;
    try {
      result = await trackAI(
        env,
        'shared:pulse-feed',
        1,
        6000,
        `${lifePulseVoicePolicy} Write the shared Life Pulse daily feed as concise, vivid prompts about one deliberate next move. This feed is not personalized and has no access to user data; do not claim to have observed any user's behavior. Return only valid JSON with exactly three objects, each containing a short title and one practical reflective text.`,
        `Create three fresh reusable Pulse cards for UTC date ${date}. Each title must be at most 72 characters and text at most 260 characters. Do not mention the date or claim that you have observed any user's behavior. JSON only: [{"title":"...","text":"..."},{"title":"...","text":"..."},{"title":"...","text":"..."}]`,
        450,
      );
    } catch {
      await env.DB.prepare("UPDATE pulse_feed SET status='unavailable', content=?, provider='local', updated_at=?, lease_until=NULL WHERE feed_date=? AND status='generating'")
        .bind(JSON.stringify(sharedPulseFallback), new Date().toISOString(), date).run();
      return json({ date, cards: sharedPulseFallback, source: 'local', generated: false, cached: false }, 200, { 'Cache-Control': 'public, max-age=300' });
    }
    const cards = parseSharedPulseCards(result.text);
    if (!cards) {
      await env.DB.prepare("UPDATE pulse_feed SET status='unavailable', content=?, provider='local', updated_at=?, lease_until=NULL WHERE feed_date=? AND status='generating'")
        .bind(JSON.stringify(sharedPulseFallback), new Date().toISOString(), date).run();
      return json({ date, cards: sharedPulseFallback, source: 'local', generated: false, cached: false }, 200, { 'Cache-Control': 'public, max-age=300' });
    }
    await env.DB.prepare("UPDATE pulse_feed SET status='ready', content=?, provider=?, updated_at=?, lease_until=NULL WHERE feed_date=? AND status='generating'")
      .bind(JSON.stringify(cards), result.provider, new Date().toISOString(), date).run();
    return json({ date, cards, source: result.provider, generated: true, cached: false }, 200, { 'Cache-Control': 'public, max-age=300' });
  }

  if (path === '/api/challenge/today' && request.method === 'GET') {
    const date = url.searchParams.get('date') || dayKey();
    const seed = [...date].reduce((sum, char) => sum + char.charCodeAt(0), 0);
    return json({ date, challenge: challenges[seed % challenges.length], source: 'cloudflare' });
  }

  if (path === '/api/dodo/webhook' && request.method === 'POST') {
    if (!env.DODO_PAYMENTS_WEBHOOK_KEY) return error('Dodo webhook secret is not configured.', 503);
    const rawBody = await readLimitedText(request, 128 * 1024);
    if (rawBody === null) return error('Webhook payload is too large.', 413);
    if (!(await verifyDodoSignature(rawBody, request, env.DODO_PAYMENTS_WEBHOOK_KEY))) return error('Invalid Dodo webhook signature.', 401);
    let decoded: unknown;
    try { decoded = JSON.parse(rawBody) as unknown; } catch { return error('Webhook body is not valid JSON.', 400); }
    if (!decoded || typeof decoded !== 'object' || Array.isArray(decoded)) return error('Webhook body must be a JSON object.', 400);
    const payload = decoded as Record<string, unknown>;
    const eventId = request.headers.get('webhook-id') || '';
    const eventType = typeof payload.type === 'string' ? payload.type : typeof payload.event_type === 'string' ? payload.event_type : '';
    const rawData = payload.data;
    if (!eventId || !eventType) return error('Webhook delivery ID or event type is missing.', 400);
    if (!rawData || typeof rawData !== 'object' || Array.isArray(rawData)) return error('Webhook data must be a JSON object.', 400);
    const data = rawData as Record<string, any>;
    const metadataValue = data.metadata || data.subscription?.metadata || data.payment?.metadata;
    const metadata = metadataValue && typeof metadataValue === 'object' && !Array.isArray(metadataValue) ? metadataValue as Record<string, unknown> : {};
    const subscriptionStatus = String(data.status || data.subscription_status || data.subscription?.status || '').toLowerCase();
    const statusIsInactive = inactiveSubscriptionStatuses.has(subscriptionStatus);
    const statusIsActive = subscriptionStatus === 'active';
    const productId = String(data.product_id || data.product?.product_id || data.product_cart?.[0]?.product_id || data.subscription?.product_id || '');
    const isLifecycleEvent = subscriptionEvents.has(eventType);
    const isPaymentEvent = paymentEvents.has(eventType);
    const isRiskEvent = riskEvents.has(eventType);
    // Dodo Payment webhooks identify related subscriptions with the top-level
    // subscription_ids array. Life Pulse creates one subscription per checkout;
    // a multi-subscription payment is ambiguous and must never be guessed.
    const hasPaymentSubscriptionArray = Array.isArray(data.subscription_ids);
    const paymentSubscriptionIds: unknown[] = hasPaymentSubscriptionArray ? data.subscription_ids : [];
    const singlePaymentSubscriptionId = paymentSubscriptionIds.length === 1 &&
      typeof paymentSubscriptionIds[0] === 'string' && paymentSubscriptionIds[0].length > 0
      ? paymentSubscriptionIds[0] : null;
    const directPaymentReferences = [data.subscription_id, data.subscription?.subscription_id, data.payment?.subscription_id]
      .filter((value): value is string => typeof value === 'string' && value.length > 0);
    const allPaymentReferences = [...directPaymentReferences, ...(singlePaymentSubscriptionId ? [singlePaymentSubscriptionId] : [])];
    const ambiguousPayment = isPaymentEvent && (
      data.is_multi_subscription === true ||
      (hasPaymentSubscriptionArray && (paymentSubscriptionIds.length !== 1 || !singlePaymentSubscriptionId)) ||
      paymentSubscriptionIds.length > 1 ||
      new Set(allPaymentReferences).size > 1
    );
    let subscriptionId = ambiguousPayment
      ? null
      : directPaymentReferences[0] || (isPaymentEvent ? singlePaymentSubscriptionId : null);
    const customerId = data.customer?.customer_id || data.customer_id || null;
    const eventMillis = typeof payload.timestamp === 'string' ? Date.parse(payload.timestamp) : NaN;
    if ((isLifecycleEvent || isRiskEvent) && !Number.isFinite(eventMillis)) return error('Webhook is missing a valid provider event timestamp.', 400);
    if (isLifecycleEvent && !subscriptionId) return error('Subscription lifecycle webhook is missing subscription_id; entitlement was not changed.', 400);
    const paymentId = [data.payment_id, data.payment?.payment_id].find((value): value is string => typeof value === 'string' && value.length > 0) || null;
    let mappedPaymentUserId: string | null = null;
    if (isRiskEvent) {
      if (!paymentId) return error('Refund or dispute webhook is missing payment_id.', 400);
      const paymentMapping = await env.DB.prepare('SELECT subscription_id, user_id FROM dodo_payment_subscriptions WHERE payment_id = ? LIMIT 1')
        .bind(paymentId).first<{ subscription_id: string; user_id: string }>();
      const directSubscriptionId = typeof data.subscription_id === 'string' ? data.subscription_id : null;
      if (directSubscriptionId && paymentMapping && directSubscriptionId !== paymentMapping.subscription_id) {
        return error('Refund or dispute payment reference does not match its stored subscription mapping.', 400);
      }
      subscriptionId = directSubscriptionId || paymentMapping?.subscription_id || null;
      if (!subscriptionId) return error('Refund or dispute payment is not mapped to a Life Pulse subscription yet; retry delivery.', 503);
      mappedPaymentUserId = paymentMapping?.user_id || null;
    }
    // Payment failures are charge-attempt events, not subscription-state events.
    // They may have no subscription_id at all, so they are never allowed to revoke access.
    if (isPaymentEvent && (!subscriptionId || !Number.isFinite(eventMillis))) {
      return json({ received: true, ignored: true, reason: 'Payment event has no mapped subscription or valid timestamp.' });
    }
    const eventAt = Number.isFinite(eventMillis) ? new Date(eventMillis).toISOString() : null;
    const mappedEntitlement = subscriptionId
      ? await env.DB.prepare('SELECT user_id, plan, active, last_event_at FROM entitlements WHERE subscription_id = ? LIMIT 1').bind(String(subscriptionId)).first<{ user_id: string; plan: string | null; active: number; last_event_at: string | null }>()
      : null;
    // An existing subscription-to-user mapping is authoritative; metadata is used
    // only for a new subscription and can never move another user's subscription.
    const uid = String(mappedEntitlement?.user_id || (isRiskEvent ? mappedPaymentUserId : metadata.app_user_id) || '');
    const claimEvent = async () => {
      const result = await env.DB.prepare('INSERT OR IGNORE INTO dodo_events(event_id, event_type, received_at) VALUES(?, ?, ?)').bind(eventId, eventType, new Date().toISOString()).run();
      return Number(result.meta.changes) > 0;
    };
    const releaseEventClaim = async () => env.DB.prepare('DELETE FROM dodo_events WHERE event_id = ?').bind(eventId).run().catch(() => undefined);

    if (informationalBillingEvents.has(eventType)) {
      if (!await claimEvent()) return json({ received: true, duplicate: true });
      return json({ received: true, observed: true, entitlementChanged: false });
    }
    if (!isLifecycleEvent && !isPaymentEvent && !isRiskEvent) return json({ received: true, ignored: true });
    if (!uid) return json({ received: true, ignored: true, reason: 'No Life Pulse account mapping.' });

    const current = await getEntitlement(env, uid);
    const currentMatchesEventSubscription = Boolean(current && current.subscription_id === String(subscriptionId));

    if (isRiskEvent) {
      if (!uid || (mappedPaymentUserId && mappedEntitlement && mappedPaymentUserId !== mappedEntitlement.user_id)) {
        return error('Refund or dispute does not match a linked Life Pulse account; retry delivery.', 503);
      }
      const caseId = eventType.startsWith('refund.')
        ? (typeof data.refund_id === 'string' ? data.refund_id : null)
        : (typeof data.dispute_id === 'string' ? data.dispute_id : null);
      if (!caseId) return error('Refund or dispute webhook is missing its provider case ID.', 400);
      const outcome = eventType === 'refund.succeeded' ? 'refund_review'
        : eventType === 'dispute.opened' || eventType === 'dispute.challenged' ? 'open'
          : ['dispute.lost', 'dispute.accepted', 'dispute.expired'].includes(eventType) ? 'lost'
            : ['dispute.won', 'dispute.cancelled'].includes(eventType) ? 'resolved' : 'failed';
      if (!await claimEvent()) return json({ received: true, duplicate: true });
      try {
        await env.DB.batch([
          env.DB.prepare(`INSERT INTO dodo_risk_events(event_id, event_type, case_id, payment_id, subscription_id, user_id, event_at, outcome)
            VALUES(?, ?, ?, ?, ?, ?, ?, ?)`).bind(eventId, eventType, caseId, paymentId, String(subscriptionId), uid, new Date(eventMillis).toISOString(), outcome),
          ...(outcome === 'failed' ? [] : [env.DB.prepare(`INSERT INTO dodo_risk_cases(case_id, risk_type, payment_id, subscription_id, user_id, status, updated_at)
            VALUES(?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(case_id) DO UPDATE SET status=excluded.status, updated_at=excluded.updated_at
            WHERE dodo_risk_cases.updated_at < excluded.updated_at`)
            .bind(caseId, eventType.startsWith('refund.') ? 'refund' : 'dispute', paymentId, String(subscriptionId), uid, outcome === 'refund_review' ? 'review' : outcome, new Date(eventMillis).toISOString())]),
        ]);
      } catch (cause) {
        await releaseEventClaim();
        throw cause;
      }
      return json({ received: true, audited: true, accessReviewRequired: ['refund_review', 'open', 'lost'].includes(outcome) });
    }

    if (isPaymentEvent) {
      // A payment event must match a subscription already linked to this user.
      // Metadata alone cannot claim ownership or create/reactivate an entitlement.
      if (!currentMatchesEventSubscription || !mappedEntitlement) {
        return json({ received: true, ignored: true, reason: 'Payment event does not match a linked Life Pulse subscription.' });
      }
      if ((current?.last_payment_event_at && eventMillis <= Date.parse(current.last_payment_event_at)) ||
          (current?.last_event_at && eventMillis <= Date.parse(current.last_event_at))) {
        return json({ received: true, ignored: true, stale: true });
      }
      const retryAttempt = Number.isInteger(data.retry_attempt) ? Math.max(0, Math.min(20, data.retry_attempt)) : 0;
      if (!await claimEvent()) return json({ received: true, duplicate: true });
      try {
        if (eventType === 'payment.processing' || eventType === 'payment.cancelled') {
          return json({ received: true, payment: eventType.replace('payment.', ''), entitlementChanged: false });
        }
        if (paymentId) {
          await env.DB.prepare(`INSERT INTO dodo_payment_subscriptions(payment_id, subscription_id, user_id, recorded_at)
            VALUES(?, ?, ?, ?) ON CONFLICT(payment_id) DO NOTHING`)
            .bind(paymentId, String(subscriptionId), uid, new Date().toISOString()).run();
        }
        if (eventType === 'payment.failed') {
          await env.DB.prepare(`UPDATE entitlements SET last_payment_failed_at=?, payment_retry_attempt=?, last_payment_event_at=?, updated_at=?
            WHERE user_id=? AND subscription_id=? AND (last_payment_event_at IS NULL OR last_payment_event_at < ?)`)
            .bind(eventAt, retryAttempt, eventAt, new Date().toISOString(), uid, String(subscriptionId), eventAt).run();
        } else {
          // A successful charge clears the payment warning, but subscription.renewed
          // remains the authoritative event for restoring access after past_due/on_hold.
          await env.DB.prepare(`UPDATE entitlements SET last_payment_failed_at=NULL, payment_retry_attempt=0, last_payment_event_at=?, updated_at=?
            WHERE user_id=? AND subscription_id=? AND (last_payment_event_at IS NULL OR last_payment_event_at < ?)`)
            .bind(eventAt, new Date().toISOString(), uid, String(subscriptionId), eventAt).run();
        }
      } catch (cause) {
        await releaseEventClaim();
        throw cause;
      }
      return json({ received: true, payment: eventType === 'payment.failed' ? 'failed' : 'succeeded', entitlementChanged: false });
    }

    if (current?.last_event_at && eventMillis <= Date.parse(current.last_event_at)) {
      return json({ received: true, ignored: true, stale: true });
    }

    const productPlan = planForProduct(productId, env);
    const isPastDue = eventType === 'subscription.past_due' || subscriptionStatus === 'past_due';
    const providerEndValue = data.next_billing_date || data.subscription?.next_billing_date || data.expires_at || data.subscription?.expires_at;
    const providerEndMillis = typeof providerEndValue === 'string' ? Date.parse(providerEndValue) : NaN;
    const providerEndAt = Number.isFinite(providerEndMillis) ? new Date(providerEndMillis).toISOString() : null;
    const scheduledEnd = data.cancel_at_next_billing_date === true && providerEndAt && Date.parse(providerEndAt) > Date.now()
      ? providerEndAt
      : null;
    const cancellationScheduled = eventType === 'subscription.cancelled' &&
      Boolean(scheduledEnd);
    const shouldDeactivate = (inactiveEvents.has(eventType) && !cancellationScheduled) ||
      (statusIsInactive && !(eventType === 'subscription.cancelled' && cancellationScheduled));
    const shouldActivate = !shouldDeactivate && !isPastDue && (
      activationEvents.has(eventType) ||
      (refreshEvents.has(eventType) && currentMatchesEventSubscription &&
        (statusIsActive || (Number(current?.active || 0) === 1 && current?.billing_status !== 'past_due')))
    ) && (!subscriptionStatus || statusIsActive);

    if (isPastDue) {
      if (!currentMatchesEventSubscription || !current || Number(current.active) !== 1) {
        return json({ received: true, ignored: true, reason: 'Past-due event does not match an active linked subscription.' });
      }
      const rawGraceEnd = data.past_due_ends_at || data.subscription?.past_due_ends_at || null;
      const graceEndMillis = typeof rawGraceEnd === 'string' ? Date.parse(rawGraceEnd) : NaN;
      const pastDueEndsAt = Number.isFinite(graceEndMillis) ? new Date(graceEndMillis).toISOString() : null;
      const retainDuringGrace = Boolean(pastDueEndsAt && graceEndMillis > Date.now());
      if (!await claimEvent()) return json({ received: true, duplicate: true });
      try {
        await env.DB.prepare(`UPDATE entitlements SET active=?, billing_status='past_due', past_due_ends_at=?, updated_at=?, last_event_at=?
          WHERE user_id=? AND subscription_id=? AND active=1 AND (last_event_at IS NULL OR last_event_at < ?)`)
          .bind(retainDuringGrace ? 1 : 0, pastDueEndsAt, new Date().toISOString(), eventAt, uid, String(subscriptionId), eventAt).run();
      } catch (cause) {
        await releaseEventClaim();
        throw cause;
      }
      return json({ received: true, active: retainDuringGrace, billingStatus: 'past_due', pastDueEndsAt });
    }

    if (shouldDeactivate) {
      // A delayed cancellation for an old subscription must not disable a new one.
      if (!currentMatchesEventSubscription) return json({ received: true, ignored: true, reason: 'Subscription does not match the current entitlement.' });
      // Keep the event receipt and entitlement writes retryable. If a prior invocation
      // claimed this event but failed before updating D1, a replay must be able to repair
      // the entitlement. Event-time guards below make reprocessing idempotent.
      if (!await claimEvent()) return json({ received: true, duplicate: true });
      try {
        await env.DB.prepare('UPDATE entitlements SET active=0, billing_status=?, past_due_ends_at=NULL, access_until_at=NULL, updated_at=?, last_event_at=? WHERE user_id=? AND subscription_id=? AND (last_event_at IS NULL OR last_event_at < ?)')
          .bind(eventType.replace('subscription.', ''), new Date().toISOString(), eventAt, uid, String(subscriptionId), eventAt).run();
      } catch (cause) {
        await releaseEventClaim();
        throw cause;
      }
      if (eventType === 'subscription.cancelled' && productPlan) {
        await recordVerifiedBillingMetric(env, metadata as Record<string, unknown>, eventType, productPlan).catch(() => undefined);
      }
      return json({ received: true, active: false });
    }

    if (cancellationScheduled && currentMatchesEventSubscription) {
      if (!await claimEvent()) return json({ received: true, duplicate: true });
      try {
        await env.DB.prepare(`UPDATE entitlements SET active=1, billing_status='cancelled', past_due_ends_at=NULL, access_until_at=?, updated_at=?, last_event_at=?
          WHERE user_id=? AND subscription_id=? AND (last_event_at IS NULL OR last_event_at < ?)`)
          .bind(scheduledEnd, new Date().toISOString(), eventAt, uid, String(subscriptionId), eventAt).run();
      } catch (cause) {
        await releaseEventClaim();
        throw cause;
      }
      if (productPlan) await recordVerifiedBillingMetric(env, metadata, eventType, productPlan).catch(() => undefined);
      return json({ received: true, active: true, billingStatus: 'cancelled', accessUntilAt: scheduledEnd });
    }

    if (shouldActivate) {
      if (productId && !productPlan) {
        // A mapped subscription which changes to a non-Life-Pulse product loses
        // access. Unknown new products never create an entitlement.
        if (!currentMatchesEventSubscription || !mappedEntitlement) {
          return json({ received: true, ignored: true, reason: 'Unrecognized Premium product; entitlement unchanged.' });
        }
        if (!await claimEvent()) return json({ received: true, duplicate: true });
        try {
          await env.DB.prepare("UPDATE entitlements SET active=0, billing_status='unrecognized_product', past_due_ends_at=NULL, updated_at=?, last_event_at=? WHERE user_id=? AND subscription_id=? AND (last_event_at IS NULL OR last_event_at < ?)")
            .bind(new Date().toISOString(), eventAt, uid, String(subscriptionId), eventAt).run();
        } catch (cause) {
          await releaseEventClaim();
          throw cause;
        }
        return json({ received: true, active: false, reason: 'Subscription product is not a configured Life Pulse plan.' });
      }

      if (!productPlan) {
        // If the provider omits product_id from a later event, it may refresh an
        // already-active matching subscription, but it can never reactivate one.
        if (!currentMatchesEventSubscription || Number(current?.active || 0) !== 1 || !mappedEntitlement?.active) {
          return json({ received: true, ignored: true, reason: 'Missing product ID cannot grant Premium.' });
        }
        if (!await claimEvent()) return json({ received: true, duplicate: true });
        try {
          await env.DB.prepare("UPDATE entitlements SET billing_status='active', past_due_ends_at=NULL, access_until_at=?, last_payment_failed_at=NULL, payment_retry_attempt=0, updated_at=?, last_event_at=? WHERE user_id=? AND subscription_id=? AND active=1 AND (last_event_at IS NULL OR last_event_at < ?)")
            .bind(scheduledEnd, new Date().toISOString(), eventAt, uid, String(subscriptionId), eventAt).run();
        } catch (cause) {
          await releaseEventClaim();
          throw cause;
        }
        return json({ received: true, active: true, product: 'unchanged' });
      }

      // Keep the event receipt and entitlement writes retryable. If a prior invocation
      // claimed this event but failed before updating D1, a replay must be able to repair
      // the entitlement. Event-time guards below make reprocessing idempotent.
      if (!await claimEvent()) return json({ received: true, duplicate: true });
      try {
        await env.DB.prepare(`INSERT INTO entitlements(user_id, level, active, plan, subscription_id, customer_id, updated_at, last_event_at, billing_status, past_due_ends_at, last_payment_failed_at, payment_retry_attempt, access_until_at)
          VALUES(?, 'premium', 1, ?, ?, ?, ?, ?, 'active', NULL, NULL, 0, ?)
          ON CONFLICT(user_id) DO UPDATE SET level='premium', active=1, plan=excluded.plan,
            subscription_id=excluded.subscription_id, customer_id=COALESCE(excluded.customer_id, entitlements.customer_id),
            billing_status='active', past_due_ends_at=NULL, last_payment_failed_at=NULL, payment_retry_attempt=0,
            access_until_at=excluded.access_until_at,
            updated_at=excluded.updated_at, last_event_at=excluded.last_event_at
          WHERE entitlements.last_event_at IS NULL OR entitlements.last_event_at < excluded.last_event_at`)
          .bind(uid, productPlan, String(subscriptionId), customerId, new Date().toISOString(), eventAt, scheduledEnd).run();
      } catch (cause) {
        await releaseEventClaim();
        throw cause;
      }
      if (['subscription.active', 'subscription.renewed', 'subscription.unpaused'].includes(eventType)) {
        await recordVerifiedBillingMetric(env, metadata as Record<string, unknown>, eventType, productPlan).catch(() => undefined);
      }
      return json({ received: true, active: true, plan: productPlan });
    }

    return json({ received: true, ignored: true, reason: 'Subscription state did not qualify for activation.' });
  }

  if (path === '/api/dodo/checkout' && request.method === 'POST') {
    const authResult = await requireUser(request, env);
    if (isResponse(authResult)) return authResult;
    if (!env.DODO_PAYMENTS_API_KEY || !env.DODO_PREMIUM_PRODUCT_ID || !env.DODO_ANNUAL_PRODUCT_ID) return error('Dodo is not configured yet. Add the API key and both recurring product IDs in Cloudflare Pages settings.', 503);
    const dodoBase = getDodoBase(env);
    if (!dodoBase) return error('DODO_ENVIRONMENT must be explicitly set to test_mode or live_mode.', 503);
    // Do not accept a paid subscription while its defining Premium AI service is unavailable.
    // This prevents a successful first charge from unlocking an experience that cannot deliver Deep Expert.
    if (!env.GROQ_API_KEY?.trim() && !env.GONKAROUTER_API_KEY?.trim()) return error('Premium decision support is not configured yet. Add at least one AI provider key before enabling checkout.', 503);
    const parsed = await readLimitedJson(request, 8 * 1024);
    if (!parsed.ok) return parsed.response;
    const input = parsed.value && typeof parsed.value === 'object' && !Array.isArray(parsed.value) ? parsed.value as { plan?: string; visitorId?: string } : {};
    if (input.plan !== 'monthly' && input.plan !== 'annual') return error('Choose a monthly or annual recurring plan.', 400);
    const existingEntitlement = await getEntitlement(env, authResult.uid);
    if (['past_due', 'on_hold'].includes(existingEntitlement?.billing_status || '') && existingEntitlement?.subscription_id) {
      return error('A Premium subscription is already linked to this account and needs payment recovery. Open Manage subscription on the Premium screen instead of starting another checkout.', 409);
    }
    if (hasPremiumAccess(existingEntitlement)) {
      return error('Premium is already active on this account. Open Premium to manage your subscription instead of starting another checkout.', 409);
    }
    const productId = input.plan === 'annual' ? env.DODO_ANNUAL_PRODUCT_ID : env.DODO_PREMIUM_PRODUCT_ID;
    const origin = getAppBase(env, url.origin);
    // Cloudflare's edge-derived country pre-fills Dodo's editable billing-country field.
    // Never accept a country supplied in the browser body or trust a forwarded client header.
    const countryCandidate: unknown = request.cf?.country;
    const detectedCountry = typeof countryCandidate === 'string' ? countryCandidate.toUpperCase() : undefined;
    const billingAddress = typeof detectedCountry === 'string' &&
      /^[A-Z]{2}$/.test(detectedCountry) && detectedCountry !== 'XX' && detectedCountry !== 'T1'
      ? { country: detectedCountry }
      : undefined;
    try {
      const response = await fetch(`${dodoBase}/checkouts`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.DODO_PAYMENTS_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          product_cart: [{ product_id: productId, quantity: 1 }],
          customer: authResult.email ? { email: authResult.email, name: authResult.name || undefined } : undefined,
          ...(billingAddress ? { billing_address: billingAddress } : {}),
          metadata: { app_user_id: authResult.uid, plan: input.plan, ...(typeof input.visitorId === 'string' && metricUuidPattern.test(input.visitorId) ? { visitor_id: input.visitorId } : {}) },
          return_url: `${origin}/app?status=success&plan=${input.plan}&tab=premium`,
        }),
      });
      const result = await response.json() as { checkout_url?: string; session_id?: string; checkout_session_id?: string; message?: string; error?: string };
      if (!response.ok || !result.checkout_url) return error(result.message || result.error || 'Dodo could not create the checkout session. Verify the product ID and whether the key is test or live.', 502);
      return json({ checkoutUrl: result.checkout_url, sessionId: result.session_id || result.checkout_session_id, plan: input.plan });
    } catch {
      return error('Could not reach Dodo. Check the Dodo environment, product IDs, and API key.', 502);
    }
  }

  if (path === '/api/dodo/portal' && request.method === 'POST') {
    const authResult = await requireUser(request, env);
    if (isResponse(authResult)) return authResult;
    const dodoBase = getDodoBase(env);
    if (!env.DODO_PAYMENTS_API_KEY || !dodoBase) return error('Dodo billing is not configured for an explicit test or live environment.', 503);
    const entitlement = await getEntitlement(env, authResult.uid);
    if (!entitlement?.customer_id) return error('No billing portal is linked to this Life Pulse account yet. The first successful subscription webhook creates that link.', 404);
    const returnUrl = `${getAppBase(env, url.origin)}/app?tab=premium`;
    try {
      const portalUrl = new URL(`${dodoBase}/customers/${encodeURIComponent(entitlement.customer_id)}/customer-portal/session`);
      portalUrl.searchParams.set('return_url', returnUrl);
      const response = await fetch(portalUrl.toString(), { method: 'POST', headers: { Authorization: `Bearer ${env.DODO_PAYMENTS_API_KEY}`, 'Content-Type': 'application/json' } });
      const result = await response.json() as { link?: string; message?: string; error?: string };
      if (!response.ok || !result.link) return error(result.message || result.error || 'Dodo could not create a billing portal session.', 502);
      return json({ portalUrl: result.link });
    } catch {
      return error('Could not reach Dodo to open the billing portal.', 502);
    }
  }

  if (path === '/api/premium/status' && request.method === 'GET') {
    const authResult = await requireUser(request, env);
    if (isResponse(authResult)) return authResult;
    const entitlement = await getEntitlement(env, authResult.uid);
    const active = hasPremiumAccess(entitlement);
    return json({ active, level: active ? 'premium' : 'free', plan: entitlement?.plan || null, source: entitlement?.subscription_id ? 'dodo' : null, updatedAt: entitlement?.updated_at || null, billingStatus: entitlement?.billing_status || 'none', pastDueEndsAt: entitlement?.past_due_ends_at || null, accessUntilAt: entitlement?.access_until_at || null, riskReviewRequired: Number(entitlement?.risk_blocked || 0) === 1, lastPaymentFailedAt: entitlement?.last_payment_failed_at || null, paymentRetryAttempt: Number(entitlement?.payment_retry_attempt || 0) });
  }

  if (path === '/api/seal/status' && request.method === 'GET') {
    const authResult = await requireUser(request, env);
    if (isResponse(authResult)) return authResult;
    const timezone = url.searchParams.get('timezone') || '';
    if (!timezone || timezone.length > 80) return error('Provide your browser IANA timezone to check the local seal state.', 400);
    const now = new Date();
    let local: ReturnType<typeof zonedDateTime>;
    try { local = zonedDateTime(now, timezone); }
    catch { return error('The supplied IANA timezone is invalid.', 400); }
    const row = await env.DB.prepare('SELECT local_date, timezone, sealed_at, local_time, life_pulse_day_number, progress_json FROM user_seals WHERE user_id = ? AND local_date = ? LIMIT 1')
      .bind(authResult.uid, local.date)
      .first<{ local_date: string; timezone: string; sealed_at: string; local_time: string; life_pulse_day_number: number; progress_json: string }>();
    const latest = await env.DB.prepare('SELECT timezone, sealed_at FROM user_seals WHERE user_id = ? ORDER BY sealed_at DESC LIMIT 1')
      .bind(authResult.uid)
      .first<{ timezone: string; sealed_at: string }>();
    const cooldownMs = 20 * 60 * 60 * 1000;
    const timezoneChangeBlocked = Boolean(latest && latest.timezone !== timezone && now.getTime() - Date.parse(latest.sealed_at) < cooldownMs);
    const availableAt = timezoneChangeBlocked && latest
      ? new Date(Date.parse(latest.sealed_at) + cooldownMs).toISOString()
      : null;
    let seal: Record<string, unknown> | null = null;
    if (row) {
      try {
        const progress = JSON.parse(row.progress_json) as Record<string, unknown>;
        seal = { ...progress, date: row.local_date, timezone: row.timezone, sealedAt: row.sealed_at, localTime: row.local_time, lifePulseDayNumber: row.life_pulse_day_number };
      } catch {
        return error('The saved seal record could not be read. Contact support before trying to seal again.', 500);
      }
    }
    return json({
      date: local.date,
      timezone,
      sealed: Boolean(row),
      timezoneChangeBlocked,
      lastTimezone: timezoneChangeBlocked ? latest?.timezone : null,
      availableAt,
      seal,
    });
  }

  if (path === '/api/seal' && request.method === 'POST') {
    const authResult = await requireUser(request, env);
    if (isResponse(authResult)) return authResult;
    const parsed = await readLimitedJson(request, 64 * 1024);
    if (!parsed.ok) return parsed.response;
    if (!parsed.value || typeof parsed.value !== 'object' || Array.isArray(parsed.value)) return error('Seal request must be a JSON object.', 400);
    const input = parsed.value as { timezone?: unknown; day?: unknown };
    if (typeof input.timezone !== 'string' || !input.timezone || input.timezone.length > 80) return error('Provide your browser IANA timezone.', 400);
    if (!input.day || typeof input.day !== 'object' || Array.isArray(input.day)) return error('A recorded day is required to seal.', 400);
    const sourceDay = input.day as Record<string, unknown>;
    if (['score', 'balance', 'completed', 'total'].some(key =>
      typeof sourceDay[key] !== 'number' || !Number.isFinite(sourceDay[key] as number)
    )) return error('The recorded day is missing valid score or completion data.', 400);
    let local: ReturnType<typeof zonedDateTime>;
    try { local = zonedDateTime(new Date(), input.timezone); }
    catch { return error('The supplied IANA timezone is invalid.', 400); }

    const now = new Date();
    const sealedAt = now.toISOString();
    const previous = await env.DB.prepare('SELECT local_date, timezone, sealed_at, life_pulse_day_number FROM user_seals WHERE user_id = ? ORDER BY sealed_at DESC LIMIT 1')
      .bind(authResult.uid)
      .first<{ local_date: string; timezone: string; sealed_at: string; life_pulse_day_number: number }>();
    if (previous?.local_date === local.date) return error('Today is already sealed in this timezone. You can seal again after your next local day begins.', 409);
    const cutoff = new Date(now.getTime() - 20 * 60 * 60 * 1000).toISOString();
    if (previous && previous.timezone !== input.timezone && previous.sealed_at > cutoff) {
      return error('A recent seal was made in another timezone. Keep that timezone until the next local day, or wait 20 hours before changing it.', 409);
    }
    const first = await env.DB.prepare('SELECT MIN(local_date) AS first_date FROM user_seals WHERE user_id = ?')
      .bind(authResult.uid)
      .first<{ first_date: string | null }>();
    let savedStartDate: string | null = null;
    const savedState = await env.DB.prepare('SELECT state_json FROM user_state WHERE user_id = ?')
      .bind(authResult.uid)
      .first<{ state_json: string }>();
    if (savedState) {
      try {
        const state = JSON.parse(savedState.state_json) as Record<string, unknown>;
        if (typeof state.pulseStartedOn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(state.pulseStartedOn)) {
          savedStartDate = state.pulseStartedOn;
        }
      } catch {
        return error('Saved account memory could not be read. Contact support before sealing.', 500);
      }
    }
    const startDate = [savedStartDate, first?.first_date].filter((value): value is string => Boolean(value)).sort()[0];
    const elapsedDay = startDate ? calendarDayDistance(local.date, startDate) + 1 : 1;
    const lifePulseDayNumber = Math.max(1, elapsedDay, Number(previous?.life_pulse_day_number || 0) + (previous ? 1 : 0));
    const validAreas = new Set(['Learning', 'Health', 'Work', 'Relationships', 'Finance', 'Home', 'Creativity']);
    const validCharacterAttributes = new Set(['appearance', 'intelligence', 'wealth', 'socialAbility', 'discipline']);
    const validCharacterAttribute = (value: unknown) => typeof value === 'string' && validCharacterAttributes.has(value) ? value : undefined;
    const validTimestamp = (value: unknown) =>
      typeof value === 'string' && value.length <= 40 && Number.isFinite(Date.parse(value))
        ? value
        : undefined;
    const missions = Array.isArray(sourceDay.missions)
      ? sourceDay.missions.slice(0, 100).flatMap((value): Record<string, unknown>[] => {
          if (!value || typeof value !== 'object' || Array.isArray(value)) return [];
          const mission = value as Record<string, unknown>;
          const outcome = mission.outcome === 'did' || mission.outcome === 'missed' ? mission.outcome : null;
          if (!outcome || typeof mission.id !== 'string' || typeof mission.text !== 'string') return [];
          if (typeof mission.area !== 'string' || !validAreas.has(mission.area)) return [];
          const intendedTime = typeof mission.intendedTime === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(mission.intendedTime)
            ? mission.intendedTime
            : undefined;
          const localDate = typeof mission.localDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(mission.localDate)
            ? mission.localDate
            : undefined;
          const localTime = typeof mission.localTime === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(mission.localTime)
            ? mission.localTime
            : undefined;
          return [{
            id: boundedText(mission.id, 100),
            text: boundedText(mission.text, 180),
            area: mission.area,
            priority: mission.priority === 'high' || mission.priority === 'low' ? mission.priority : 'medium',
            outcome,
            createdAt: validTimestamp(mission.createdAt),
            intendedTime,
            completedAt: outcome === 'did' ? validTimestamp(mission.completedAt) : undefined,
            outcomeAt: validTimestamp(mission.outcomeAt),
            localDate,
            localTime,
            timezone: typeof mission.timezone === 'string' ? boundedText(mission.timezone, 80) : undefined,
            developmentAttribute: validCharacterAttribute(mission.developmentAttribute),
            lifePulseDayNumber,
            sealedAt,
          }];
        })
      : [];
    const progress: Record<string, unknown> = {
      id: boundedText(sourceDay.id, 100, crypto.randomUUID()),
      score: boundedNumber(sourceDay.score, 0, 100),
      balance: boundedNumber(sourceDay.balance, 0, 100),
      scoreDelta: boundedNumber(sourceDay.scoreDelta, -100, 100),
      balanceDelta: boundedNumber(sourceDay.balanceDelta, -100, 100),
      completed: boundedNumber(sourceDay.completed, 0, 100),
      missed: boundedNumber(sourceDay.missed, 0, 100),
      total: boundedNumber(sourceDay.total, 0, 100),
      coverage: boundedNumber(sourceDay.coverage, 0, 7),
      mood: ['energised', 'focused', 'calm', 'stuck'].includes(String(sourceDay.mood)) ? sourceDay.mood : null,
      mode: boundedText(sourceDay.mode, 24, 'STEADY'),
      areas: Array.isArray(sourceDay.areas) ? [...new Set(sourceDay.areas.filter((area): area is string => typeof area === 'string' && validAreas.has(area)))].slice(0, 7) : [],
      challengeId: boundedText(sourceDay.challengeId, 80),
      challengeCompleted: sourceDay.challengeCompleted === true,
      challengeAttribute: sourceDay.challengeCompleted === true ? validCharacterAttribute(sourceDay.challengeAttribute) : undefined,
      reflection: boundedText(sourceDay.reflection, 1000),
      protectedCount: boundedNumber(sourceDay.protectedCount, 0, 100),
      xpEarned: boundedNumber(sourceDay.xpEarned, 0, 10000),
      date: local.date,
      timezone: input.timezone,
      sealedAt,
      localTime: local.time,
      lifePulseDayNumber,
      missions,
    };
    const inserted = await env.DB.prepare(`INSERT INTO user_seals(user_id, local_date, timezone, sealed_at, local_time, life_pulse_day_number, progress_json)
      SELECT ?, ?, ?, ?, ?, ?, ?
      WHERE NOT EXISTS (SELECT 1 FROM user_seals WHERE user_id = ? AND local_date = ?)
        AND NOT EXISTS (SELECT 1 FROM user_seals AS latest
          WHERE latest.user_id = ? AND latest.sealed_at = (
            SELECT MAX(sealed_at) FROM user_seals WHERE user_id = ?
          ) AND latest.timezone <> ? AND latest.sealed_at > ?)
      ON CONFLICT(user_id, local_date) DO NOTHING`)
      .bind(authResult.uid, local.date, input.timezone, sealedAt, local.time, lifePulseDayNumber, JSON.stringify(progress), authResult.uid, local.date, authResult.uid, authResult.uid, input.timezone, cutoff)
      .run();
    if (!inserted.meta.changes) return error('A seal already exists for today or the 20-hour server cooldown is still active.', 409);
    return json({ sealed: true, seal: progress }, 201);
  }

  if (path === '/api/sync/core' && request.method === 'GET') {
    const authResult = await requireUser(request, env);
    if (isResponse(authResult)) return authResult;
    let existing: { state_json: string; updated_at: string } | null;
    let sealRows: { results?: Array<{ progress_json: string }> };
    try {
      existing = await env.DB.prepare('SELECT state_json, updated_at FROM user_state WHERE user_id = ?')
        .bind(authResult.uid).first<{ state_json: string; updated_at: string }>();
      sealRows = await env.DB.prepare('SELECT progress_json FROM user_seals WHERE user_id = ? ORDER BY sealed_at DESC LIMIT 90')
        .bind(authResult.uid).all<{ progress_json: string }>();
    } catch {
      return error('Cloud memory could not be read from D1. Your local records were not changed.', 500, 'd1_read_failed');
    }
    try {
      const state = existing ? JSON.parse(existing.state_json) as Record<string, unknown> : {};
      const savedSeals = (sealRows.results || []).map(row => JSON.parse(row.progress_json) as Record<string, unknown>);
      const history = Array.isArray(state.history) ? state.history.filter(day => day && typeof day === 'object' && typeof (day as Record<string, unknown>).date === 'string') as Record<string, unknown>[] : [];
      const byDate = new Map(history.map(day => [String(day.date), day]));
      savedSeals.forEach(day => byDate.set(String(day.date), day));
      const mergedHistory = [...byDate.values()].sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 90);
      if (mergedHistory.length) {
        const latest = mergedHistory[0];
        const scores = mergedHistory.map(day => Number(day.score)).filter(Number.isFinite);
        const priorLife = state.life && typeof state.life === 'object' ? state.life as Record<string, unknown> : {};
        state.life = {
          ...priorLife,
          score: latest.score,
          balance: latest.balance,
          totalSeals: Math.max(Number(priorLife.totalSeals) || 0, mergedHistory.length),
          bestScore: Math.max(Number(priorLife.bestScore) || 0, ...scores),
          lastSealDate: latest.date,
        };
        state.history = mergedHistory;
      }
      if (!existing && !mergedHistory.length) return json({ synced: false, state: null });
      return json({ synced: true, state: { ...state, updatedAt: existing?.updated_at || null } });
    } catch {
      return error('Saved account memory could not be read. Contact support; no stored data was changed.', 500);
    }
  }

  if (path === '/api/sync/core' && request.method === 'PUT') {
    const authResult = await requireUser(request, env);
    if (isResponse(authResult)) return authResult;
    const parsed = await readLimitedJson(request, 256 * 1024);
    if (!parsed.ok) return parsed.response;
    const input = parsed.value && typeof parsed.value === 'object' && !Array.isArray(parsed.value) ? parsed.value as Record<string, unknown> : {};
    let existing: { state_json: string; updated_at: string } | null;
    try {
      existing = await env.DB.prepare('SELECT state_json, updated_at FROM user_state WHERE user_id = ?')
        .bind(authResult.uid).first<{ state_json: string; updated_at: string }>();
    } catch {
      return error('Cloud memory could not be read before saving. Your local records were not changed.', 500, 'd1_read_failed');
    }
    let remoteState: Record<string, unknown> = {};
    if (existing) {
      try { remoteState = JSON.parse(existing.state_json) as Record<string, unknown>; }
      catch { return error('Saved account memory could not be read. Contact support; no stored data was changed.', 500); }
    }
    const state = mergeCoreSnapshots(input, remoteState);
    delete state.userId;
    const encoded = JSON.stringify(state);
    if (encoded.length > 240_000) return error('Life Pulse memory is too large to sync. Keep task notes concise.', 413);
    const updatedAt = new Date().toISOString();
    try {
      await env.DB.prepare('INSERT INTO user_state(user_id, state_json, updated_at) VALUES(?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET state_json=excluded.state_json, updated_at=excluded.updated_at')
        .bind(authResult.uid, encoded, updatedAt).run();
    } catch {
      return error('Cloud memory could not be saved to D1. Your local records remain on this device.', 500, 'd1_write_failed');
    }
    return json({ synced: true, updatedAt });
  }

  if ((path === '/api/expert/pulse' || path === '/api/expert/deep') && request.method === 'POST') {
    const parsed = await readLimitedJson(request, 24 * 1024);
    if (!parsed.ok) return parsed.response;
    if (!parsed.value || typeof parsed.value !== 'object' || Array.isArray(parsed.value)) return error('Expert request must be a JSON object.', 400);
    const input = normalizeExpertInput(parsed.value);
    const deep = path === '/api/expert/deep';
    let user: UserContext | null = null;
    try { user = (await verifyFirebaseToken(request, env)).user; } catch { /* Guest mode is still eligible for tightly limited standard reads. */ }
    if (deep && !user) return error('Sign in to use Premium Deep Expert.', 401);
    const entitlement = user ? await getEntitlement(env, user.uid) : null;
    const premiumActive = hasPremiumAccess(entitlement);
    if (deep && !premiumActive) return error('Deep Expert is a Premium feature.', 403);
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const subject = user ? `user:${user.uid}` : `guest:${(await sha256Hex(ip)).slice(0, 48)}`;
    const { system, prompt } = expertPrompt(input, deep);
    if (!env.GROQ_API_KEY?.trim() && !env.GONKAROUTER_API_KEY?.trim()) return error('AI is not configured. Your local Life Pulse plan remains available.', 503);
    const maxTokens = deep ? toNum(env.AI_MAX_OUTPUT_TOKENS_PREMIUM, 500) : toNum(env.AI_MAX_OUTPUT_TOKENS_FREE, 250);
    const limit = user ? (premiumActive ? toNum(env.AI_USER_DAILY_PREMIUM_REQUESTS, 12) : toNum(env.AI_USER_DAILY_FREE_REQUESTS, 3)) : toNum(env.AI_GUEST_DAILY_REQUESTS, 2);
    const tokenLimit = user ? (premiumActive ? toNum(env.AI_USER_DAILY_PREMIUM_TOKENS, 15000) : toNum(env.AI_USER_DAILY_FREE_TOKENS, 5000)) : toNum(env.AI_GUEST_DAILY_TOKENS, 2500);
    try {
      const result = await trackAI(env, subject, limit, tokenLimit, system, prompt, maxTokens);
      return json({ advice: result.text, provider: result.provider, model: result.model, depth: deep ? 'deep' : 'standard', usage: { inputTokens: result.inputTokens, outputTokens: result.outputTokens, remainingToday: result.remainingToday } });
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'AI recommendation temporarily unavailable.';
      const lowerMessage = message.toLowerCase();
      if (lowerMessage.includes('daily ai limit') || lowerMessage.includes('daily ai token limit') || lowerMessage.includes('monthly ai budget') || lowerMessage.includes('monthly ai request limit')) return error(message, 429);
      if (message.includes('AI is not configured') || message.includes('authentication failed')) return error(message, 503);
      return error('The AI recommendation is temporarily unavailable. Your deterministic Life Pulse plan remains available.', 503);
    }
  }

  if (path === '/api/ai/usage' && request.method === 'GET') {
    const authResult = await requireUser(request, env);
    if (isResponse(authResult)) return authResult;
    const [daily, entitlement] = await Promise.all([
      env.DB.prepare('SELECT request_count, input_tokens, output_tokens FROM ai_daily_usage WHERE subject_id=? AND day=?').bind(`user:${authResult.uid}`, dayKey()).first<{ request_count: number; input_tokens: number; output_tokens: number }>(),
      getEntitlement(env, authResult.uid),
    ]);
    const premiumActive = hasPremiumAccess(entitlement);
    const dailyLimit = premiumActive ? toNum(env.AI_USER_DAILY_PREMIUM_REQUESTS, 12) : toNum(env.AI_USER_DAILY_FREE_REQUESTS, 3);
    const tokenLimit = premiumActive ? toNum(env.AI_USER_DAILY_PREMIUM_TOKENS, 15000) : toNum(env.AI_USER_DAILY_FREE_TOKENS, 5000);
    const usedTokens = (daily?.input_tokens || 0) + (daily?.output_tokens || 0);
    return json({ daily: { used: daily?.request_count || 0, limit: dailyLimit, remaining: Math.max(0, dailyLimit - (daily?.request_count || 0)), tokens: usedTokens, tokenLimit, remainingTokens: Math.max(0, tokenLimit - usedTokens) } });
  }

  return error('Not found.', 404);
}

export const onRequest: PagesFunction<Env> = async ({ request, env }) => {
  try {
    // Preview has no isolated D1 binding until a dedicated staging database is provisioned.
    // Fail closed rather than accidentally reaching for, or mutating, production data.
    const response = !env.DB
      ? error('Life Pulse Preview backend is disabled until an isolated Preview D1 database is configured.', 503)
      : await handle(request, env);
    const headers = new Headers(response.headers);
    headers.set('Access-Control-Allow-Origin', new URL(request.url).origin);
    headers.set('Vary', 'Origin');
    return new Response(response.body, { status: response.status, headers });
  } catch (cause) {
    return error('Life Pulse backend failed safely. Check the Cloudflare Function logs and database migration.', 500);
  }
};
