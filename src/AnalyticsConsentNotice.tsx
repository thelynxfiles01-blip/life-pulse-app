import { useEffect, useState } from 'react';
import {
  getAnalyticsConsent, getAnalyticsVisitorId, saveAnalyticsConsent, notifyAnalyticsConsentGranted,
  clearAnalyticsIdentifiers, trackSessionStartedOnce,
} from './analytics';
import './analytics.css';

export default function AnalyticsConsentNotice() {
  const [choice, setChoice] = useState(getAnalyticsConsent);
  const [open, setOpen] = useState(choice === 'unknown');

  useEffect(() => {
    if (choice !== 'accepted') return;
    const recordVisibleSession = () => { if (document.visibilityState === 'visible') trackSessionStartedOnce(); };
    recordVisibleSession();
    document.addEventListener('visibilitychange', recordVisibleSession);
    window.addEventListener('focus', recordVisibleSession);
    return () => {
      document.removeEventListener('visibilitychange', recordVisibleSession);
      window.removeEventListener('focus', recordVisibleSession);
    };
  }, [choice]);

  const allow = () => {
    saveAnalyticsConsent('accepted');
    setChoice('accepted');
    setOpen(false);
    notifyAnalyticsConsentGranted();
  };
  const turnOff = () => {
    const visitorId = getAnalyticsVisitorId();
    if (visitorId) {
      void fetch('/api/metrics/opt-out', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visitorId }), keepalive: true, credentials: 'same-origin',
      }).catch(() => undefined);
    }
    saveAnalyticsConsent('declined');
    clearAnalyticsIdentifiers();
    setChoice('declined');
    setOpen(false);
  };
  const close = () => {
    if (choice === 'unknown') {
      saveAnalyticsConsent('declined');
      setChoice('declined');
    }
    setOpen(false);
  };

  if (!open) return (
    <button type="button" className="lp-analytics-manage" onClick={() => setOpen(true)} aria-label="Manage optional usage measurement">
      Measurement: {choice === 'accepted' ? 'on' : 'off'} · Manage
    </button>
  );

  return (
    <aside className="lp-analytics-consent" aria-label="Optional pseudonymous usage measurement">
      <div className="lp-analytics-consent-copy">
        <strong>Help Life Pulse measure what actually helps.</strong>
        <p>
          Optional analytics counts visits and product actions with a random browser ID. It does not
          collect your task text, reflections, mood, email, account ID or IP address.
        </p>
        <details>
          <summary>What is counted and how can I opt out?</summary>
          <p>
            We count visits, Pulse moments, planner actions, returns and confirmed subscriptions.
            Events are stored as daily totals and anonymous browser records. You can turn measurement
            off at any time. Daily totals already counted remain; your pseudonymous visitor record is
            deleted when the opt-out request reaches the server.
          </p>
        </details>
      </div>
      <div className="lp-analytics-consent-actions">
        {choice === 'accepted'
          ? <button type="button" className="lp-analytics-primary" onClick={turnOff}>Turn off measurement</button>
          : <button type="button" className="lp-analytics-primary" onClick={allow}>Allow pseudonymous measurement</button>}
        <button type="button" className="lp-analytics-secondary" onClick={close}>{choice === 'unknown' ? 'No thanks' : 'Close'}</button>
      </div>
    </aside>
  );
}
