import { useEffect, useState } from 'react';
import AnalyticsConsentNotice from './AnalyticsConsentNotice';
import { formatPremiumPrice, isPremiumPriceReady, usePremiumPricing } from './premiumPricing';
import { ANALYTICS_CONSENT_EVENT, trackMetric } from './analytics';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Clock3,
  HeartPulse,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Waves,
  Zap,
} from 'lucide-react';

type ResetIntent = 'overloaded' | 'stuck' | 'off-track' | 'balance';
type PulseNeed = 'relief' | 'confidence' | 'fresh-start' | 'joy';
type Entry = PulseNeed | 'decision' | 'future-self';
// These are explicitly selected campaign routes, not guesses about a visitor's emotions.
const campaignEntries: Record<Entry, { headline: string; accent: string; lede: string; cta: string; href: string; need?: PulseNeed }> = {
  relief: { headline: 'Set one thing down.', accent: 'Make room for yourself.', lede: 'Find what can safely wait and the one move that matters now.', cta: 'Give me a little relief', href: '#pulse-moment', need: 'relief' },
  confidence: { headline: 'A win you can feel.', accent: 'Proof you can keep.', lede: 'Take one meaningful step, then see the progress you actually earned.', cta: 'Find my first win', href: '#pulse-moment', need: 'confidence' },
  'fresh-start': { headline: 'Today isn’t over.', accent: 'Start where you are.', lede: 'Forget the catch-up list. Choose a realistic move for the time you still have.', cta: 'Give me a fresh start', href: '#pulse-moment', need: 'fresh-start' },
  joy: { headline: 'Make room for joy.', accent: 'Just for you.', lede: 'Pause with something good, then decide whether you want to take another step.', cta: 'Take my moment', href: '#pulse-moment', need: 'joy' },
  decision: { headline: 'A difficult choice?', accent: 'Think it through.', lede: 'Bring a real decision. Try a free first read before deciding if deeper reasoning is worth paying for.', cta: 'Try my decision free', href: '/app?tab=premium' },
  'future-self': { headline: 'Meet your future self.', accent: 'Build it for real.', lede: 'Choose the person you want to become. See how real practice, not just intentions, moves you toward that direction.', cta: 'Design my Future Self', href: '/app?tab=journey&focus=character' },
};
const starterMoves: Record<PulseNeed, { intent: ResetIntent; move: string; park: string; protect: string }> = {
  relief: { intent: 'overloaded', move: 'Write one thing that can safely wait, and choose the one thing worth focusing on now.', park: 'One responsibility that can safely wait.', protect: 'Your attention for what matters now.' },
  confidence: { intent: 'stuck', move: 'Take the first five-minute step on one thing that matters to you.', park: 'The pressure to finish everything.', protect: 'The goal you choose.' },
  'fresh-start': { intent: 'off-track', move: 'Pick one realistic action for the next five minutes and take its first step.', park: 'The old timetable.', protect: 'One useful outcome today.' },
  joy: { intent: 'balance', move: 'Spend five minutes on something you genuinely enjoy, then note what you did.', park: 'The pressure to make this moment productive.', protect: 'A little space for something you enjoy.' },
};
const readCampaignEntry = (): Entry | null => {
  const entry = new URLSearchParams(window.location.search).get('entry');
  return entry && Object.prototype.hasOwnProperty.call(campaignEntries, entry) ? entry as Entry : null;
};
type SavedLandingProgress = { intent: ResetIntent | null; minutes: 5 | 15 | 30; completedAt: string | null };

const readLandingProgress = (): SavedLandingProgress => {
  const empty: SavedLandingProgress = { intent: null, minutes: 15, completedAt: null };
  try {
    const saved = JSON.parse(localStorage.getItem('life-pulse-landing-progress-v1') || 'null') as Partial<SavedLandingProgress> | null;
    if (!saved || typeof saved !== 'object') return empty;
    const intent = ['overloaded', 'stuck', 'off-track', 'balance'].includes(String(saved.intent)) ? saved.intent as ResetIntent : null;
    const minutes = saved.minutes === 5 || saved.minutes === 30 ? saved.minutes : 15;
    const completedAt = typeof saved.completedAt === 'string' && Number.isFinite(Date.parse(saved.completedAt)) ? saved.completedAt : null;
    return { intent, minutes, completedAt };
  } catch {
    return empty;
  }
};

const resetOptions: Array<{
  id: ResetIntent;
  title: string;
  detail: string;
  shortLabel: string;
  icon: typeof Waves;
}> = [
  { id: 'overloaded', title: 'Too much at once', detail: 'Too many things feel urgent.', shortLabel: 'OVERLOADED', icon: Waves },
  { id: 'stuck', title: "Can't get started", detail: 'The first step feels hard.', shortLabel: 'STUCK', icon: Target },
  { id: 'off-track', title: 'Day went sideways', detail: 'The old plan no longer fits.', shortLabel: 'OFF TRACK', icon: RotateCcw },
  { id: 'balance', title: 'Something keeps slipping', detail: 'One area gets crowded out.', shortLabel: 'OUT OF BALANCE', icon: HeartPulse },
];

const resetAdvice: Record<ResetIntent, { title: string; body: string; next: string; park: string; protect: string; firstAction: string }> = {
  overloaded: {
    title: 'Choose one thing. Let the rest wait.',
    body: 'One priority is enough to restart.',
    next: 'Choose one real priority',
    park: 'Smaller tasks can wait.',
    protect: 'The outcome with the biggest consequence.',
    firstAction: 'Start the next physical step on your top priority.',
  },
  stuck: {
    title: 'Make the first step tiny.',
    body: 'Start small. Keep the goal.',
    next: 'Write the first physical action',
    park: 'The pressure to finish it all now.',
    protect: 'The goal—not the full workload.',
    firstAction: 'Open it. Take one small step.',
  },
  'off-track': {
    title: 'Change the plan—not the goal.',
    body: 'Use the time you have now.',
    next: 'Choose one realistic move',
    park: 'The old timetable and catch-up list.',
    protect: 'One outcome that still matters.',
    firstAction: 'Drop one task that no longer fits. Start the useful one.',
  },
  balance: {
    title: 'Give one quiet area some room.',
    body: 'One small action is enough for today.',
    next: 'Pick one quieter life area',
    park: 'Trying to fix everything at once.',
    protect: 'The area you do not want to neglect.',
    firstAction: 'Give that area one small action today.',
  },
};

const faqs = [
  {
    question: 'Can I try it before creating an account?',
    answer: 'Yes. The first reset works on this device without signup, a card or an AI request. Create an account when you want to save and sync your progress.',
  },
  {
    question: 'What does Premium add on day one?',
    answer: 'Deep Expert gives a fuller review of the decision in front of you: compares options and trade-offs, recommends what to protect or postpone, and gives you a practical first move plus a seven-day test. It does not need months of history to help with today’s decision.',
  },
  {
    question: 'Does Life Pulse invent personal patterns?',
    answer: 'No. Pattern Replay and Monthly Direction Review use your recorded, sealed days. When the record is thin, Life Pulse says so instead of pretending to know you.',
  },
  {
    question: 'Do I need to complete all seven life lanes every day?',
    answer: 'No. Choose one, two or three actions that matter today. Life Pulse looks at meaningful coverage over time so a demanding area does not quietly take over your whole view.',
  },
  {
    question: 'Why not use Notes or a checklist?',
    answer: 'For storing tasks, Notes may be enough. Life Pulse is for connecting plans with real outcomes, spotting repeated friction when there is enough evidence, and choosing a better next move. You do not need to plan or open it every day.',
  },
];

export default function LandingPage() {
  const [priceVisible, setPriceVisible] = useState(false);
  const premiumPricing = usePremiumPricing(priceVisible);
  const monthlyPricingReady = isPremiumPriceReady(premiumPricing, 'monthly');
  const annualPricingReady = isPremiumPriceReady(premiumPricing, 'annual');
  const monthlyPrice = monthlyPricingReady
    ? formatPremiumPrice(premiumPricing.monthly, premiumPricing.countryCode)
    : premiumPricing.status === 'loading' ? 'Checking regional price…' : 'Regional price unavailable';
  const annualPrice = annualPricingReady
    ? formatPremiumPrice(premiumPricing.annual, premiumPricing.countryCode)
    : premiumPricing.status === 'loading' ? 'Checking regional price…' : 'Regional price unavailable';
  const [initialLandingProgress] = useState<SavedLandingProgress>(readLandingProgress);
  const [resetIntent, setResetIntent] = useState<ResetIntent | null>(initialLandingProgress.intent);
  const [nextMove, setNextMove] = useState('');
  const [protectedOutcome, setProtectedOutcome] = useState('');
  const [remainingMinutes, setRemainingMinutes] = useState<5 | 15 | 30>(initialLandingProgress.minutes);
  const [resetCompletedAt, setResetCompletedAt] = useState<string | null>(initialLandingProgress.completedAt);
  // A landing-only campaign visitor need not spend a backend request unless
  // the regional price (or the returning visitor's price link) is approaching view.
  useEffect(() => {
    if (priceVisible) return;
    if (typeof IntersectionObserver === 'undefined') { setPriceVisible(true); return; }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { setPriceVisible(true); observer.disconnect(); }
    }, { rootMargin: '400px' });
    for (const selector of ['#premium', '.lp-reset-returning-card']) {
      const target = document.querySelector(selector);
      if (target) observer.observe(target);
    }
    return () => observer.disconnect();
  }, [priceVisible, resetCompletedAt]);
  const [pulseRevealed, setPulseRevealed] = useState(false);
  const [pulseNeed, setPulseNeed] = useState<PulseNeed | null>(null);
  const [campaignEntry] = useState(readCampaignEntry);
  const campaign = campaignEntry ? campaignEntries[campaignEntry] : null;
  const campaignTool = campaign && campaign.href.startsWith('/app');
  const entryHref = campaignTool ? campaign.href : resetCompletedAt ? '/app' : '#pulse-moment';
  const entryLabel = campaignTool ? campaign.cta : resetCompletedAt ? 'Continue my progress' : campaign?.cta || 'Find my first move';
  const pulseStarter = pulseNeed ? starterMoves[pulseNeed] : null;
  const pulseNeedMessages: Record<PulseNeed, { message: string; note: string }> = {
    relief: { message: 'Let your shoulders drop. Name one thing that can safely wait. You don’t have to carry it all at once.', note: 'Give yourself that little bit of room.' },
    confidence: { message: 'Think of one difficult thing you’ve handled before. That is real proof you can take another step.', note: 'Start with the part you can influence.' },
    'fresh-start': { message: 'A rough morning doesn’t get to own your whole day. Your next five minutes are still yours.', note: 'Begin again, without the catch-up list.' },
    joy: { message: 'Think of one tiny thing you’re glad happened today. Give it your attention for a moment.', note: 'You don’t have to earn a moment of joy.' },
  };
  const currentPulseMessage = pulseNeed ? pulseNeedMessages[pulseNeed] : null;
  const choosePulseNeed = (need: PulseNeed) => {
    setPulseNeed(need);
    revealPulse();
  };
  const takePulseToAction = () => {
    if (resetCompletedAt) return;
    if (pulseRevealed) void trackMetric('pulse_to_action');
    const nextIntent = pulseNeed === 'relief' ? 'overloaded' : pulseNeed === 'confidence' ? 'stuck' : pulseNeed === 'fresh-start' ? 'off-track' : null;
    if (!nextIntent) return;
    setResetIntent(nextIntent);
    void trackMetric('quick_reset_selected', { resetIntent: nextIntent });
  };
  const revealPulse = () => {
    void trackMetric('pulse_revealed');
    setPulseRevealed(true);
    try { navigator.vibrate?.(12); } catch { /* Haptics are optional. */ }
  };
  useEffect(() => {
    const recordLandingView = () => { void trackMetric('landing_view'); };
    recordLandingView();
    window.addEventListener(ANALYTICS_CONSENT_EVENT, recordLandingView);
    return () => window.removeEventListener(ANALYTICS_CONSENT_EVENT, recordLandingView);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('life-pulse-landing-progress-v1', JSON.stringify({ intent: resetIntent, minutes: remainingMinutes, completedAt: resetCompletedAt }));
    } catch { /* The reset still works when browser storage is unavailable. */ }
  }, [resetIntent, remainingMinutes, resetCompletedAt]);

  const startFreshReset = () => {
    setResetCompletedAt(null);
    setResetIntent(null);
    setNextMove('');
    setProtectedOutcome('');
    setRemainingMinutes(15);
    try {
      localStorage.setItem('life-pulse-landing-progress-v1', JSON.stringify({ intent: null, minutes: 15, completedAt: null }));
    } catch { /* The next reset remains usable without browser storage. */ }
  };
  const startPulseMove = () => {
    if (!pulseStarter || resetCompletedAt) return;
    const { intent, move, park, protect } = pulseStarter;
    void trackMetric('pulse_to_action');
    void trackMetric('quick_reset_selected', { resetIntent: intent });
    void trackMetric('quick_reset_completed', { resetIntent: intent });
    void trackMetric('planner_opened');
    const completedAt = new Date().toISOString();
    setResetIntent(intent);
    setRemainingMinutes(5);
    setResetCompletedAt(completedAt);
    try { localStorage.setItem('life-pulse-landing-progress-v1', JSON.stringify({ intent, minutes: 5, completedAt })); } catch { /* Optional local storage. */ }
    try {
      sessionStorage.setItem('life-pulse-quick-reset-draft', move);
      sessionStorage.setItem('life-pulse-quick-reset-brief', JSON.stringify({ intent, remainingMinutes: 5, park, protect, nextMove: move }));
    } catch { /* The user can still write their own move. */ }
    // This is an editable draft only. No task, completion, XP or score is awarded here.
    window.location.assign(`/app?mode=reset&intent=${encodeURIComponent(intent)}`);
  };
  const selectedAdvice = resetIntent ? resetAdvice[resetIntent] : null;
  const protectedText = protectedOutcome.trim().slice(0, 160);
  const parkForNow = !selectedAdvice ? '' : resetIntent === 'off-track'
    ? 'The original timetable and any task that no longer fits the time you have left. Do not try to recover every missed item.'
    : selectedAdvice.park;
  const protectNow = protectedText || selectedAdvice?.protect || '';
  const suggestedNextMove = !selectedAdvice ? '' : resetIntent === 'stuck'
    ? protectedText
      ? `Open the item you have been avoiding and spend ${remainingMinutes} focused minutes on the first physical step toward “${protectedText}”.`
      : `Open the item you have been avoiding and spend ${remainingMinutes} focused minutes on its first physical step.`
    : protectedText
      ? `Give “${protectedText}” ${remainingMinutes} focused minutes. Start with the next physical action, then reassess instead of rebuilding the whole day.`
      : resetIntent === 'off-track'
        ? `Choose the one item with the nearest real consequence. Give its first physical step ${remainingMinutes} focused minutes; let the rest wait.`
        : resetIntent === 'overloaded'
          ? `Choose the one outcome that matters most, write its next physical step, and give that step ${remainingMinutes} focused minutes.`
          : `Choose one small action in the area you want to protect and give it ${remainingMinutes} focused minutes.`;
  const plannerHref = resetIntent
    ? `/app?mode=reset&intent=${encodeURIComponent(resetIntent)}`
    : '/app?mode=reset';

  const continueToPlanner = () => {
    void trackMetric('quick_reset_completed', { resetIntent: resetIntent || undefined });
    void trackMetric('planner_opened');
    const move = (nextMove.trim() || suggestedNextMove || selectedAdvice?.firstAction || '').slice(0, 160);
    const completedAt = new Date().toISOString();
    setResetCompletedAt(completedAt);
    try {
      // Completion is remembered separately from the private free-text handoff.
      localStorage.setItem('life-pulse-landing-progress-v1', JSON.stringify({ intent: resetIntent, minutes: remainingMinutes, completedAt }));
    } catch { /* The planner still opens if browser storage is unavailable. */ }
    try {
      // Same-tab handoff keeps private task text out of the URL and analytics.
      sessionStorage.setItem('life-pulse-quick-reset-draft', move);
      sessionStorage.setItem('life-pulse-quick-reset-brief', JSON.stringify({
        intent: resetIntent,
        remainingMinutes,
        park: parkForNow,
        protect: protectNow,
        nextMove: move,
      }));
    } catch {
      // The planner still opens if browser storage is unavailable.
    }
    window.location.assign(plannerHref);
  };

  return (
    <div className="lp-landing">
      <header className="lp-nav-wrap">
        <nav className="lp-nav" aria-label="Main navigation">
          <a className="lp-wordmark" href="/" aria-label="Life Pulse home">
            <span className="lp-logo"><Activity size={22} strokeWidth={2.5} /></span>
            <span>life<span>pulse</span></span>
          </a>
          <div className="lp-nav-links">
            <a href="#quick-reset">Free reset</a>
            <a href="#premium">Premium</a>
          </div>
          <a className="lp-nav-cta" href={entryHref} onClick={() => { if (!resetCompletedAt && campaign?.need) choosePulseNeed(campaign.need); }}>
            {campaignTool ? 'Open tool' : resetCompletedAt ? 'Continue my progress' : 'Start free'} <ArrowRight size={15} />
          </a>
        </nav>
      </header>

      <main>
        <section className="lp-hero lp-wrap">
          <div className="lp-hero-copy">
            <div className="lp-eyebrow"><span className="lp-eyebrow-dot" /> FEEL THE WIN · BUILD YOUR FUTURE SELF</div>
            <h1>{campaign ? <>{campaign.headline} <span>{campaign.accent}</span></> : <>Do what matters. <span>Feel the progress.</span></>}</h1>
            <p className="lp-hero-lede">{campaign?.lede || 'Get one thing off your mind. Turn real wins into visible progress toward the person you want to become.'}</p>
            <div className="lp-hero-actions">
              <a className="lp-btn lp-btn-primary" href={entryHref} onClick={() => { if (!resetCompletedAt && campaign?.need) choosePulseNeed(campaign.need); }}>{entryLabel} <ArrowRight size={17} /></a>
              <a className="lp-btn lp-btn-secondary" href={campaignTool ? '#pulse-moment' : '/app?tab=premium'}>{campaignTool ? 'Try a Pulse moment' : 'Try Expert free'}</a>
            </div>
            <div className="lp-trust-row">
              <span><CheckCircle2 size={15} /> Feel progress today</span>
              <span><ShieldCheck size={15} /> Earned growth, no fake ranks</span>
              <span><Clock3 size={15} /> No shame. No backlog.</span>
            </div>
            <p className="lp-quiet-note">Start with one move. Keep the progress you earn.</p>
          </div>

          <div id="pulse-moment" className="lp-preview-wrap lp-pulse-moment-wrap" aria-label="Interactive Life Pulse Moment">
            <div className="lp-preview-glow" />
            <div className="lp-preview-card lp-recovery-preview lp-pulse-moment-card">
              <div className="lp-preview-top">
                <div><span className="lp-preview-kicker">A MOMENT JUST FOR YOU · FREE</span><h2>{pulseRevealed ? 'This moment is yours.' : 'A little lift, right now.'}</h2></div>
                <span className="lp-preview-icon"><Sparkles size={19} /></span>
              </div>
              <button className={pulseRevealed ? 'lp-pulse-orb is-revealed' : 'lp-pulse-orb'} type="button" onClick={revealPulse} aria-label="Reveal an optional Pulse Moment">
                <span className="lp-pulse-orb-ring" /><span className="lp-pulse-orb-core"><Zap size={30} fill="currentColor" /></span><span className="lp-pulse-orb-spark">✦</span>
              </button>
              <div className="lp-pulse-message" aria-live="polite">
                <span>{pulseRevealed ? 'YOUR PULSE MOMENT' : 'NO ACCOUNT · NO PRESSURE'}</span>
                <strong>{pulseRevealed ? (currentPulseMessage?.message || 'You do not owe today a perfect performance. You can choose one thing to make lighter.') : 'What would feel good right now?'}</strong>
                <small>{pulseRevealed ? (currentPulseMessage?.note || 'Choose the feeling you need, then take it into a real next step.') : 'Choose what you need today.'}</small>
              </div>
              {
                <div className="lp-pulse-needs" role="group" aria-label="Choose what would help most right now">
                  <span>WHAT WOULD HELP MOST RIGHT NOW?</span>
                  <div>
                    {([['relief', 'A little relief'], ['confidence', 'A confidence boost'], ['fresh-start', 'A fresh start'], ['joy', 'A moment of joy']] as const).map(([need, label]) => (
                      <button key={need} type="button" className={pulseNeed === need ? 'selected' : ''} aria-pressed={pulseNeed === need} onClick={() => choosePulseNeed(need)}>{label}</button>
                    ))}
                  </div>
                </div>
              }
               {pulseStarter && !resetCompletedAt ? (
                <>
                  <button className="lp-btn lp-btn-primary lp-btn-full" type="button" onClick={startPulseMove}>Try my 5-minute move <ArrowRight size={16} /></button>
                  <div className="lp-pulse-starter-details">
                    <small className="lp-pulse-starter-copy">{pulseStarter.move}</small>
                    <a className="lp-text-link lp-pulse-custom" href="#quick-reset" onClick={takePulseToAction}>Make my own reset <ArrowRight size={14} /></a>
                  </div>
                </>
              ) : (
                <a className="lp-btn lp-btn-primary lp-btn-full" href={resetCompletedAt ? '/app' : '#quick-reset'} onClick={takePulseToAction}>Turn this into my next move <ArrowRight size={16} /></a>
              )}
              <p className="lp-pulse-honesty">Relief first. Progress when you are ready.</p>
            </div>
          </div>
        </section>

        <section id="quick-reset" className="lp-reset-section lp-wrap">
          <div className="lp-section-heading">
            <div className="lp-eyebrow">FREE · NO ACCOUNT REQUIRED</div>
            <h2>Make one thing lighter, right now.</h2>
            <p>Choose what is happening. Name what matters, and walk away with a next move you can actually do.</p>
          </div>
          {!resetCompletedAt && <div className="lp-reset-layout">
            <div className="lp-reset-options" role="group" aria-label="Choose what you need help with">
              {resetOptions.map(option => {
                const Icon = option.icon;
                return (
                  <button key={option.id} type="button" className={`lp-reset-choice ${resetIntent === option.id ? 'selected' : ''}`} aria-pressed={resetIntent === option.id}
                    onClick={() => { setResetIntent(option.id); setNextMove(''); setProtectedOutcome(''); void trackMetric('quick_reset_selected', { resetIntent: option.id }); if (pulseRevealed) void trackMetric('pulse_to_action'); }}>
                    <span className="lp-reset-choice-icon"><Icon size={32} strokeWidth={1.8} /></span>
                    <span className="lp-reset-choice-copy"><strong>{option.title}</strong><small>{option.detail}</small></span>
                    <span className="lp-reset-choice-mark"><CheckCircle2 size={19} /></span>
                  </button>
                );
              })}
            </div>
            <div className="lp-reset-result" aria-live="polite">
              {selectedAdvice ? (
                <>
                  <div className="lp-reset-result-kicker"><Sparkles size={18} /> YOUR RESET</div>
                  <h3>{selectedAdvice.title}</h3>
                  <label className="lp-reset-task-label" htmlFor="lp-reset-protect">What matters most to you right now?</label>
                  <input id="lp-reset-protect" className="lp-reset-task-input" type="text" maxLength={160} value={protectedOutcome} onChange={event => setProtectedOutcome(event.target.value)} placeholder="E.g. finish my proposal, make that call…" />
                  <div className="lp-reset-visual-plan" aria-label="Your three-part reset">
                    <article className="park">
                      <span className="lp-reset-visual-icon"><RotateCcw size={28} /></span>
                      <span className="lp-reset-visual-label">PARK</span>
                      <strong>{parkForNow}</strong>
                    </article>
                    <article className="protect">
                      <span className="lp-reset-visual-icon"><ShieldCheck size={28} /></span>
                      <span className="lp-reset-visual-label">PROTECT</span>
                      <strong>{protectNow}</strong>
                    </article>
                    <article className="move">
                      <span className="lp-reset-visual-icon"><Target size={28} /></span>
                      <span className="lp-reset-visual-label">DO NEXT</span>
                      <strong>{nextMove.trim() || suggestedNextMove}</strong>
                    </article>
                  </div>
                  <div className="lp-reset-time-choice" role="group" aria-label="Choose how much time you have">
                    <span>YOUR TIME</span>
                    {[5, 15, 30].map(minutes => (
                      <button key={minutes} type="button" className={remainingMinutes === minutes ? 'selected' : ''} aria-pressed={remainingMinutes === minutes} onClick={() => setRemainingMinutes(minutes as 5 | 15 | 30)}>
                        <strong>{minutes}</strong><small>MIN</small>
                      </button>
                    ))}
                  </div>
                  <details className="lp-reset-customize">
                    <summary>Make it more personal <span>OPTIONAL</span></summary>
                    <label className="lp-reset-task-label" htmlFor="lp-reset-next-move">Change the next move</label>
                    <input id="lp-reset-next-move" className="lp-reset-task-input" type="text" maxLength={160} value={nextMove}
                      onChange={event => setNextMove(event.target.value)} placeholder="Optional: write it your way…" />
                  </details>
                  <button className="lp-btn lp-btn-primary lp-btn-full" type="button" onClick={continueToPlanner}>Save my next move <ArrowRight size={18} /></button>
                  <small className="lp-reset-footnote">No account needed. Nothing is marked done until you do it.</small>
                </>
              ) : (
                <>
                  <div className="lp-reset-result-kicker"><Sparkles size={18} /> THREE SIMPLE STEPS</div>
                  <h3>Pause. Protect. Move.</h3>
                  <div className="lp-reset-preview-visuals" aria-label="Pause, protect, and take one move">
                    <article><span><RotateCcw size={30} /></span><strong>PAUSE</strong></article>
                    <article><span><ShieldCheck size={30} /></span><strong>PROTECT</strong></article>
                    <article><span><Target size={30} /></span><strong>MOVE</strong></article>
                  </div>
                  <a className="lp-text-link" href="/app?mode=reset">Skip the reset <ArrowRight size={16} /></a>
                </>
              )}
            </div>
          </div>}
          {resetCompletedAt && (
            <div className="lp-reset-returning-card" role="status">
              <div className="lp-reset-result-kicker"><CheckCircle2 size={16} /> YOUR FIRST RECOVERY IS COMPLETE</div>
              <h3>Your recovery is ready in the planner.</h3>
              <p>Pick up from today. You do not need to repeat the introduction or recreate yesterday’s decision.</p>
              <div className="lp-reset-returning-actions">
                <a className="lp-btn lp-btn-primary" href="/app">Open my planner <ArrowRight size={16} /></a>
                <button className="lp-btn lp-btn-secondary" type="button" onClick={startFreshReset}>Start another reset <RotateCcw size={15} /></button>
                <a className="lp-text-link" href="/app?tab=premium">See the deeper decision review{monthlyPricingReady ? ` · ${monthlyPrice}/mo` : ''}</a>
              </div>
            </div>
          )}
        </section>

        <section className="lp-lane-ribbon lp-wrap" aria-label="Seven life lanes">
          <div className="lp-lane-ribbon-copy">
            <strong>Your life is bigger than your to-do list.</strong>
            <span>Life Pulse helps keep important parts in view. You do not need to complete every lane each day; meaningful coverage matters over time.</span>
          </div>
          <div className="lp-lane-ribbon-list">
            {[
              ['📚', 'Learning'],
              ['❤️', 'Health'],
              ['💼', 'Work'],
              ['🤝', 'Relationships'],
              ['💰', 'Finance'],
              ['🏠', 'Home'],
              ['💡', 'Creativity'],
            ].map(([icon, label]) => <span key={label}><i aria-hidden="true">{icon}</i>{label}</span>)}
          </div>
        </section>

        <section className="lp-section lp-wrap lp-outcome-story" aria-labelledby="lp-outcome-story-title">
          <div className="lp-section-heading">
            <div className="lp-eyebrow">FROM A HEAVY MOMENT TO A REAL WIN</div>
            <h2 id="lp-outcome-story-title">Here is what changes when you make one move.</h2>
            <p>Not another dashboard to maintain. A small decision that makes the next hour feel different—and a record that helps the next decision get better.</p>
          </div>
          <div className="lp-outcome-story-grid">
            <article><span className="lp-outcome-number">01</span><div><b>Before</b><strong>Everything is competing for your attention.</strong><p>You are carrying too many open loops. It is hard to tell what matters most.</p></div></article>
            <article><span className="lp-outcome-number">02</span><div><b>Today</b><strong>One move gives you room to breathe.</strong><p>Choose what can wait, protect one meaningful outcome and take a realistic next step.</p></div></article>
            <article><span className="lp-outcome-number">03</span><div><b>Over time</b><strong>You can see what your actions are building.</strong><p>Honest outcomes become evidence. Repeated patterns become easier to recognise. You decide what to change next.</p></div></article>
          </div>
          <p className="lp-outcome-footnote">A plan is an intention. A completed or missed outcome is evidence. Life Pulse keeps those separate.</p>
        </section>

        <details className="lp-section lp-wrap lp-how-it-works" id="how-it-works">
          <summary className="lp-section-heading lp-how-it-works-summary">
            <span className="lp-eyebrow">HOW THE VALUE BUILDS</span>
            <span className="lp-how-title" role="heading" aria-level={2}>A short loop. No daily attendance rule.</span>
            <span className="lp-how-description">Reset when needed. Record what happened. Learn from real days. Adjust the next decision. Skip days without creating a backlog.</span>
          </summary>
          <div className="lp-steps-grid lp-steps-four">
            <article className="lp-step-card"><div className="lp-step-top"><span>01</span><Target size={21} /></div><h3>Reset</h3><p>Choose one realistic move for the day you have.</p></article>
            <article className="lp-step-card"><div className="lp-step-top"><span>02</span><CheckCircle2 size={21} /></div><h3>Record</h3><p>Mark what happened honestly. Misses are information, not judgment.</p></article>
            <article className="lp-step-card"><div className="lp-step-top"><span>03</span><TrendingUp size={21} /></div><h3>Learn</h3><p>See repeated friction only after enough real history exists.</p></article>
            <article className="lp-step-card"><div className="lp-step-top"><span>04</span><RotateCcw size={21} /></div><h3>Adjust</h3><p>Use the evidence to make the next move more realistic.</p></article>
          </div>
        </details>

        <section className="lp-section lp-wrap lp-transformation" aria-labelledby="lp-transformation-title">
          <div className="lp-section-heading">
            <div className="lp-eyebrow">RELIEF FIRST · PROGRESS WITH RECEIPTS · PROTECTION WITH EVIDENCE</div>
            <h2 id="lp-transformation-title">Feel lighter now. See what your progress is building.</h2>
            <p>Life Pulse moves from an immediate reset to earned confidence, a believable next week and protection based only on what your sealed history can support.</p>
          </div>
          <ol className="lp-transformation-steps">
            <li><b>01 · RELIEF</b><strong>Start lighter</strong><span>Get a quick, no-account reset before turning the day into another project.</span></li>
            <li><b>02 · EARNED STATUS</b><strong>Progress you can prove</strong><span>Real completed moves earn XP, badges and milestones. No fake ranks.</span></li>
            <li><b>03 · HOPE</b><strong>See a workable way forward</strong><span>Your next direction grows from actual outcomes—not generic promises.</span></li>
            <li><b>04 · PROTECTION</b><strong>Don’t let familiar patterns choose your next year</strong><span>When priorities stay unwritten, urgent work can take the hours that mattered most. Life Pulse flags drift only when your own sealed history supports it, then helps you decide what to protect next.</span></li>
          </ol>
        </section>

        <section className="lp-section lp-wrap lp-future-self-intro" aria-labelledby="lp-future-self-title">
          <div className="lp-section-heading">
            <div className="lp-eyebrow">YOUR REAL-LIFE CHARACTER · BUILT THROUGH PRACTICE</div>
            <h2 id="lp-future-self-title">What would the version of you that you respect most actually look like?</h2>
            <p>Picture the everyday proof: how you carry yourself, what you know how to do, how you earn and manage money, how you connect with people, and whether you keep the promises you make to yourself. Start with that picture. You do not need to become all of it at once.</p>
          </div>
          <div className="lp-future-self-attribute-grid">
            <article><span>✨</span><strong>Appearance</strong><p>Care, presentation and physical confidence.</p></article>
            <article><span>🧠</span><strong>Intelligence</strong><p>Learning, judgement and useful skills.</p></article>
            <article><span>💎</span><strong>Wealth</strong><p>Earning skills and deliberate financial decisions.</p></article>
            <article><span>🗣️</span><strong>Social Ability</strong><p>Communication and meaningful connection.</p></article>
            <article><span>⚡</span><strong>Discipline</strong><p>Keeping commitments and returning to what matters.</p></article>
          </div>
          <div className="lp-future-self-example">
            <div className="lp-future-self-example-heading"><span>AN EXAMPLE · DISCIPLINE</span><b>From intention to visible proof</b></div>
            <div className="lp-future-self-example-flow">
              <article><small>YOUR IDEAL</small><strong>"I keep the important promises I make to myself, even when the day gets inconvenient."</strong></article>
              <span aria-hidden="true">→</span>
              <article><small>ONE REAL ACTION</small><strong>"Put my phone away and study for 25 minutes."</strong></article>
              <span aria-hidden="true">→</span>
              <article><small>WHAT HAPPENED</small><strong>Mark it honestly as done or missed. A saved plan alone does not count as progress.</strong></article>
            </div>
            <p>The current dot changes only when there is recorded evidence. It can move forward or backward; it is not a judgement of your worth or a measurement of your attractiveness, intelligence or wealth.</p>
          </div>
          <div className="lp-future-self-proof">
            <div><b>FIRST · PICTURE IT</b><span>Describe what you want each of the five areas to look like in real life. Examples help you find your own words.</span></div>
            <div><b>THEN · FOCUS</b><span>Choose three areas to practise first. You can change those priorities as life changes.</span></div>
            <div><b>FINALLY · SEE IT</b><span>Record what happened. Your current progress is calculated from outcomes, not from the ideal you selected.</span></div>
          </div>
          <p className="lp-future-self-honesty">You are choosing a direction—not claiming you have already arrived. Life Pulse helps you notice whether your actions are moving you closer, using the evidence you record.</p>
          <a className="lp-btn lp-btn-primary lp-future-self-cta" href="/app?tab=journey&focus=character">Design my Future Self <ArrowRight size={18}/></a>
        </section>

        <section className="lp-section lp-wrap lp-premium-section" id="premium">
          <div className="lp-section-heading">
            <div className="lp-eyebrow">FREE TO START · PREMIUM FOR THE FULL REVIEW</div>
            <h2>Get a second mind on the decision that matters.</h2>
            <p>Bring a real choice: two job offers, a business move, or three priorities competing for your time. Premium compares the trade-offs, shows what each option asks you to give up, recommends what to protect and turns the decision into a seven-day experiment. As your record grows, the review can test more of your own patterns.</p>
          </div>
          <div className="lp-premium-example" aria-label="Example of a Premium decision review">
            <div className="lp-premium-example-top"><span>SEE THE RESULT BEFORE YOU PAY</span><b>ILLUSTRATIVE EXAMPLE</b></div>
            <h3>Two job offers. One decision that changes your next year.</h3>
            <div className="lp-premium-options">
              <article><small>OFFER A</small><strong>Higher salary</strong><p>More money now, but a longer commute and less time to build a side project.</p></article>
              <article><small>OFFER B</small><strong>Lower salary</strong><p>More room to learn, better hours and more time for family or a second income stream.</p></article>
            </div>
            <div className="lp-premium-review">
              <span>WHAT A USEFUL REVIEW SHOULD GIVE YOU</span>
              <ul>
                <li><b>The trade-off:</b> what each option gives you—and what it costs.</li>
                <li><b>The recommendation:</b> which priorities to protect, based on the facts you provide.</li>
                <li><b>The experiment:</b> one practical seven-day step to test the decision before overcommitting.</li>
              </ul>
            </div>
            <p>This is an illustration, not a real customer result or a promise that the system can know facts you have not provided. Better inputs produce a more useful review.</p>
          </div>
          <div className="lp-pricing-grid">
            <article className="lp-price-card">
              <div className="lp-price-top"><span>FREE</span><span className="lp-price-dot" /></div>
              <h3>Make today more manageable.</h3>
              <p>For a realistic next move and an honest record without a perfect routine.</p>
              <div className="lp-price-amount">$0 <small>to start</small></div>
              <ul>
                <li><CheckCircle2 size={16} /> No-account Quick Reset</li>
                <li><CheckCircle2 size={16} /> Daily check-ins and honest outcomes</li>
                <li><CheckCircle2 size={16} /> Progress and earned milestones</li>
              </ul>
              <a className="lp-btn lp-btn-secondary lp-btn-full" href="/app">Start free <ArrowRight size={16} /></a>
            </article>
            <article className="lp-price-card lp-price-card-featured">
              <div className="lp-price-top"><span>PREMIUM</span><span className="lp-best-value">DEEPER REASONING</span></div>
              <h3>Turn a difficult choice into a tested direction.</h3>
              <p>For a fuller review now, followed by learning from what actually happens.</p>
              <div className="lp-price-amount">{monthlyPrice} {monthlyPricingReady && <small>/ month</small>}</div>
              <div className="lp-annual-note">{annualPricingReady ? `Or ${annualPrice}/year · billed annually` : premiumPricing.status === 'loading' ? 'Checking annual price…' : 'Annual price temporarily unavailable'}</div>
              {premiumPricing.countryCode && ((monthlyPricingReady && !premiumPricing.monthly.localized) || (annualPricingReady && !premiumPricing.annual.localized)) && (
                <p className="lp-regional-fallback-note">Dodo returned a USD quote for at least one available plan. Confirm the final currency and tax at checkout.</p>
              )}
              <ul>
                <li><CheckCircle2 size={16} /> Deep Expert compares options and costs today</li>
                <li><CheckCircle2 size={16} /> Clear recommendation: protect, park and first move</li>
                <li><CheckCircle2 size={16} /> Editable seven-day Strategy Lab experiment</li>
                <li><CheckCircle2 size={16} /> Replay and Monthly Direction Review from real records</li>
              </ul>
              <a className="lp-btn lp-btn-primary lp-btn-full" href="/app?tab=premium">Explore Premium{monthlyPricingReady ? ` · ${monthlyPrice}/mo` : ''} <ArrowRight size={16} /></a>
              <small className="lp-price-disclaimer">Recurring subscription. Cancel or manage billing through the secure customer portal. AI requests have usage limits.</small>
            </article>
          </div>
          <p className="lp-pricing-honesty">Deep Expert works from day one. Personal patterns become more useful as your own sealed history grows.</p>
        </section>

        <section className="lp-faq-section">
          <div className="lp-wrap lp-faq-layout">
            <div className="lp-faq-intro"><div className="lp-eyebrow">BE CLEAR BEFORE YOU COMMIT</div><h2>Five useful answers.</h2><p>No inflated promises. See what the product does before you decide.</p></div>
            <div className="lp-faq-list">{faqs.map(item => <details key={item.question}><summary>{item.question}<span>+</span></summary><p>{item.answer}</p></details>)}</div>
          </div>
        </section>
      </main>

      <footer className="lp-footer lp-wrap">
        <a className="lp-wordmark" href="/" aria-label="Life Pulse home"><span className="lp-logo"><Activity size={20} /></span><span>life<span>pulse</span></span></a>
        <span>Feel lighter now. Build self-trust. Learn from real outcomes.</span>
        <div><a href="/app">Open app</a><a href="#premium">Premium</a></div>
        <nav className="legal-footer-links" aria-label="Site information"><a href="/about/">About</a><a href="/privacy/">Privacy</a><a href="/terms/">Terms</a><a href="/billing/">Billing & cancellation</a><a href="/contact/">Contact</a></nav>
      </footer>
      <AnalyticsConsentNotice />
    </div>
  );
}
