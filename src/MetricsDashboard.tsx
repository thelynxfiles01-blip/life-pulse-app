import { useState, type FormEvent } from 'react';
import './analytics.css';

type MetricReport = {
  generatedAt: string; windowStart: string; windowEnd: string; timezone: string;
  funnel: {
    newVisitors: number; sessions: number; landingViews: number; pulseReveals: number;
    dailyCheckIns: number; pulseToAction: number; resetSelections: number; resetCompletions: number;
    plannerViews: number; firstMovesSaved: number; firstMovesCompleted: number; movesCompleted: number; daySeals: number;
    checkoutIntents: number; checkoutFailures: number; accountsAuthenticated: number; decisionPreviewUnavailable: number;
    journeyViews: number; premiumViews: number; decisionPreviews: number; deepExpertUses: number;
    monthlyCheckoutStarts: number; annualCheckoutStarts: number; premiumVisitors: number;
    monthlyCheckoutVisitors: number; annualCheckoutVisitors: number; livePaidVisitors: number;
    dayOnePaidVisitors: number; dayOnePaidRate: number | null;
  };
  payments: {
    liveMonthlyActivations: number; liveAnnualActivations: number;
    liveMonthlyRenewals: number; liveAnnualRenewals: number;
    liveMonthlyCancellations: number; liveAnnualCancellations: number;
    testMonthlyActivations: number; testAnnualActivations: number;
  };
  retention: { day1: { eligible: number; returned: number; rate: number | null }; day7: { eligible: number; returned: number; rate: number | null } };
  daily: Array<{date:string; landingViews:number; pulseReveals:number; dailyCheckIns:number; plannerViews:number; premiumViews:number; checkoutStarts:number; livePaidActivations:number}>;
};

const rate = (value: number | null) => value === null ? '—' : `${Math.round(value * 100)}%`;

export default function MetricsDashboard() {
  const [adminKey, setAdminKey] = useState('');
  const [report, setReport] = useState<MetricReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!adminKey.trim() || busy) return;
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/metrics/report', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ adminKey }), credentials: 'same-origin',
      });
      const data = await response.json() as { report?: MetricReport; error?: string };
      if (!response.ok || !data.report) throw new Error(data.error || 'The measurement report is not available.');
      setReport(data.report);
    } catch (cause) { setError((cause as Error).message || 'Could not load the report.'); }
    finally { setBusy(false); }
  };

  const cards: Array<[string, number | string, string?]> = report ? [
    ['New opt-in visitors', report.funnel.newVisitors, 'First seen in the last 30 UTC days'],
    ['Sessions', report.funnel.sessions, 'Distinct opted-in browser sessions'],
    ['Day 1 return', rate(report.retention.day1.rate), `${report.retention.day1.returned} of ${report.retention.day1.eligible} eligible visitors`],
    ['Day 7 return', rate(report.retention.day7.rate), `${report.retention.day7.returned} of ${report.retention.day7.eligible} eligible visitors`],
    ['Premium viewers', report.funnel.premiumVisitors],
    ['Live paid visitors', report.funnel.livePaidVisitors, 'First recorded paid date; earlier records may predate the first-date fix'],
    ['Same-day paid conversion', rate(report.funnel.dayOnePaidRate ?? null), `${report.funnel.dayOnePaidVisitors ?? 0} of ${report.funnel.newVisitors} opted-in visitors · UTC calendar day`],
  ] : [];

  return (
    <main className="lp-metrics-page">
      <header className="lp-metrics-header">
        <a href="/" className="lp-metrics-brand">LIFE PULSE</a>
        <span>PRIVATE MEASUREMENT</span>
      </header>
      <section className="lp-metrics-panel">
        <p className="lp-metrics-eyebrow">FOUNDER VIEW · LAST 30 DAYS</p>
        <h1>Measure the real journey.</h1>
        <p>Consent-based, pseudonymous counts. Checkout starts are not paid subscriptions; paid activations and renewals are counted only after signed Dodo subscription events.</p>
        <form className="lp-metrics-key-form" onSubmit={load}>
          <label htmlFor="lp-metrics-key">Metrics access key</label>
          <input id="lp-metrics-key" type="password" autoComplete="off" value={adminKey} onChange={event => setAdminKey(event.target.value)} placeholder="Enter the Cloudflare secret" required />
          <button type="submit" disabled={!adminKey.trim() || busy}>{busy ? 'Loading…' : 'Load report'}</button>
        </form>
        {error && <p className="lp-metrics-error" role="alert">{error}</p>}
      </section>
      {report && <>
        <section className="lp-metrics-grid" aria-label="Retention and visitor summary">
          {cards.map(([label, value, note]) => <article className="lp-metric-card" key={label}><span>{label}</span><strong>{value}</strong>{note && <small>{note}</small>}</article>)}
        </section>
        <section className="lp-metrics-panel">
          <p className="lp-metrics-eyebrow">VISITOR → ACTION → SUBSCRIPTION</p>
          <h2>Funnel activity</h2>
          <div className="lp-metrics-grid lp-metrics-grid-wide">
            {([
              ['Landing views', report.funnel.landingViews], ['Pulse reveals', report.funnel.pulseReveals],
              ['Pulse → action', report.funnel.pulseToAction], ['Reset selections', report.funnel.resetSelections],
              ['Reset completions', report.funnel.resetCompletions], ['Planner views', report.funnel.plannerViews],
              ['Daily check-ins', report.funnel.dailyCheckIns], ['First moves saved', report.funnel.firstMovesSaved],
              ['First moves completed', report.funnel.firstMovesCompleted], ['Moves completed', report.funnel.movesCompleted], ['Days sealed', report.funnel.daySeals],
              ['Journey views', report.funnel.journeyViews], ['Premium views', report.funnel.premiumViews],
              ['Free decision reads', report.funnel.decisionPreviews], ['Free reads unavailable', report.funnel.decisionPreviewUnavailable], ['Deep Expert uses', report.funnel.deepExpertUses],
              ['Checkout intents', report.funnel.checkoutIntents], ['Authenticated accounts (events)', report.funnel.accountsAuthenticated], ['Checkout failures', report.funnel.checkoutFailures], ['Monthly checkout starts', report.funnel.monthlyCheckoutStarts], ['Annual checkout starts', report.funnel.annualCheckoutStarts],
              ['Monthly checkout visitors', report.funnel.monthlyCheckoutVisitors], ['Annual checkout visitors', report.funnel.annualCheckoutVisitors],
            ] as Array<[string, number]>).map(([label, value]) => <article className="lp-metric-card" key={label}><span>{label}</span><strong>{value}</strong></article>)}
          </div>
        </section>
        <section className="lp-metrics-panel">
          <p className="lp-metrics-eyebrow">VERIFIED PAYMENT EVENTS</p>
          <h2>Activation, renewal and cancellation</h2>
          <div className="lp-metrics-grid lp-metrics-grid-wide">
            {([
              ['Live monthly activations', report.payments.liveMonthlyActivations], ['Live annual activations', report.payments.liveAnnualActivations],
              ['Live monthly renewals', report.payments.liveMonthlyRenewals], ['Live annual renewals', report.payments.liveAnnualRenewals],
              ['Live monthly cancellations', report.payments.liveMonthlyCancellations], ['Live annual cancellations', report.payments.liveAnnualCancellations],
              ['Test monthly activations', report.payments.testMonthlyActivations], ['Test annual activations', report.payments.testAnnualActivations],
            ] as Array<[string, number]>).map(([label, value]) => <article className="lp-metric-card" key={label}><span>{label}</span><strong>{value}</strong></article>)}
          </div>
        </section>
        <section className="lp-metrics-panel">
          <p className="lp-metrics-eyebrow">UTC · LAST SEVEN DAYS</p>
          <h2>Daily trend</h2>
          <div className="lp-metrics-table-scroll"><table><thead><tr><th>Date</th><th>Landing</th><th>Pulse</th><th>Check-ins</th><th>Planner</th><th>Premium</th><th>Checkout</th><th>Paid</th></tr></thead><tbody>
            {report.daily.map(day => <tr key={day.date}><td>{day.date}</td><td>{day.landingViews}</td><td>{day.pulseReveals}</td><td>{day.dailyCheckIns}</td><td>{day.plannerViews}</td><td>{day.premiumViews}</td><td>{day.checkoutStarts}</td><td>{day.livePaidActivations}</td></tr>)}
          </tbody></table></div>
        </section>
        <p className="lp-metrics-footnote">Window: {report.windowStart} to {report.windowEnd} ({report.timezone}). Day 1 and Day 7 retention use exact UTC calendar-day return windows. Only opted-in random browser IDs are counted. Generated {new Date(report.generatedAt).toLocaleString()}.</p>
      </>}
      <a className="lp-metrics-back" href="/">Back to Life Pulse</a>
    </main>
  );
}
