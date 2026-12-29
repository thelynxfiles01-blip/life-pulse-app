export type AnalyticsConsent = 'unknown' | 'accepted' | 'declined';
export type ResetIntentMetric = 'overloaded' | 'stuck' | 'off-track' | 'balance';
export type MetricPlan = 'monthly' | 'annual';
export type CheckInMetricMode = 'notice' | 'win' | 'reset' | 'plan';

export type MetricEvent =
  | 'session_started' | 'landing_view' | 'pulse_revealed' | 'pulse_to_action'
  | 'quick_reset_selected' | 'quick_reset_completed'
  | 'planner_opened' | 'planner_viewed'
  | 'move_saved' | 'first_move_saved' | 'move_completed' | 'move_missed'
  | 'day_sealed' | 'journey_viewed' | 'premium_viewed' | 'checkout_started'
  | 'daily_checkin_saved' | 'decision_preview_used' | 'deep_expert_used'
  | 'first_move_completed' | 'checkout_intent' | 'checkout_failed' | 'account_authenticated' | 'decision_preview_unavailable';

type MetricProperties = {
  plan?: MetricPlan;
  resetIntent?: ResetIntentMetric;
  checkInMode?: CheckInMetricMode;
};

const CONSENT_KEY = 'life-pulse-analytics-consent-v1';
const VISITOR_KEY = 'life-pulse-analytics-visitor-v1';
const SESSION_KEY = 'life-pulse-analytics-session-v1';
export const ANALYTICS_CONSENT_EVENT = 'life-pulse-analytics-consent-granted';

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function getAnalyticsConsent(): AnalyticsConsent {
  try {
    const value = localStorage.getItem(CONSENT_KEY);
    return value === 'accepted' || value === 'declined' ? value : 'unknown';
  } catch { return 'unknown'; }
}

export function saveAnalyticsConsent(value: Exclude<AnalyticsConsent, 'unknown'>): void {
  try { localStorage.setItem(CONSENT_KEY, value); } catch { /* No consent storage means no measurement. */ }
}

export function clearAnalyticsIdentifiers(): void {
  try {
    localStorage.removeItem(VISITOR_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY + '-utc-date');
    Object.keys(localStorage).filter(key => key.startsWith('life-pulse-metric-sent-') || key.startsWith('life-pulse-first-move-saved-')).forEach(key => localStorage.removeItem(key));
    const oldKeys = Object.keys(sessionStorage).filter(key => key.startsWith('life-pulse-metric-sent-'));
    oldKeys.forEach(key => sessionStorage.removeItem(key));
  } catch { /* Failure to clear identifiers never re-enables measurement. */ }
}

export function getAnalyticsVisitorId(): string | null {
  if (getAnalyticsConsent() !== 'accepted') return null;
  try {
    let value = localStorage.getItem(VISITOR_KEY);
    if (!value) { value = createId(); localStorage.setItem(VISITOR_KEY, value); }
    return value;
  } catch { return null; }
}

function getAnalyticsSessionId(): string | null {
  if (getAnalyticsConsent() !== 'accepted') return null;
  try {
    const date = new Date().toISOString().slice(0, 10);
    const dateKey = `${SESSION_KEY}-utc-date`;
    let value = sessionStorage.getItem(SESSION_KEY);
    if (!value || sessionStorage.getItem(dateKey) !== date) {
      value = createId(); sessionStorage.setItem(SESSION_KEY, value); sessionStorage.setItem(dateKey, date);
    }
    return value;
  } catch { return null; }
}

const pendingMarkers = new Set<string>();

export async function trackMetric(event: MetricEvent, properties: MetricProperties = {}): Promise<void> {
  const visitorId = getAnalyticsVisitorId();
  const sessionId = getAnalyticsSessionId();
  if (!visitorId || !sessionId) return;
  const lifetime = event === 'first_move_saved' || event === 'first_move_completed';
  const oneOff = ['session_started', 'landing_view', 'planner_viewed', 'journey_viewed', 'premium_viewed', 'pulse_to_action'].includes(event);
  let storage: Storage;
  try { storage = lifetime ? localStorage : sessionStorage; } catch { return; }
  const marker = lifetime ? `life-pulse-metric-sent-${visitorId}-${event}` : oneOff ? `life-pulse-metric-sent-${sessionId}-${event}` : null;
  let eventId = createId();
  if (marker) {
    try {
      if (storage.getItem(marker) === '1' || pendingMarkers.has(marker)) return;
      if (event === 'first_move_saved' && localStorage.getItem(`life-pulse-first-move-saved-${visitorId}`) === '1') return;
      const prior = storage.getItem(marker);
      if (prior) eventId = prior;
      else storage.setItem(marker, eventId);
      pendingMarkers.add(marker);
    } catch { return; }
  }
  try {
    const response = await fetch('/api/metrics/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ eventId, visitorId, sessionId, event, ...properties }),
      keepalive: true,
    });
    if (response.ok && marker && getAnalyticsConsent() === 'accepted') storage.setItem(marker, '1');
  } catch { /* Optional measurement must never interrupt the product. */ }
  finally { if (marker) pendingMarkers.delete(marker); }
}

export function trackSessionStartedOnce(): void {
  void trackMetric('session_started');
}

export function notifyAnalyticsConsentGranted(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(ANALYTICS_CONSENT_EVENT));
}
