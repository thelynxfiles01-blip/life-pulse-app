import { useState, type FormEvent } from 'react';
import { ArrowRight, CheckCircle2, Compass, RotateCcw, Sparkles, Target, Trophy, Zap } from 'lucide-react';
import './DailyCheckInHub.css';

export type DailyCheckInMode = 'notice' | 'win' | 'reset' | 'plan';
export type DailyCheckInRecord = { date: string; mode: DailyCheckInMode; label: string };
export type DailyResetIntent = 'overloaded' | 'stuck' | 'off-track' | 'balance';

type Props = {
  todayEntries: DailyCheckInRecord[];
  weeklyCount: number;
  taskCount: number;
  winCount: number;
  pulseMessage: string;
  pulseRevealed: boolean;
  isFirstUse: boolean;
  isDaySealed: boolean;
  onSave: (mode: DailyCheckInMode, label: string) => void;
  onPlan: (move?: string) => void;
  onRecordWin: (title: string) => boolean;
  onReset: (intent: DailyResetIntent) => void;
  onLift: () => void;
  onContinue: () => void;
};

const noticeChoices = [
  'Something went well',
  'Something feels heavy',
  'I need to protect my energy',
  'Nothing needs fixing right now',
];

const resetChoices: Array<{ id: DailyResetIntent; title: string; detail: string; move: string }> = [
  { id: 'overloaded', title: 'Too much to carry', detail: 'Put the whole list down. Protect the one outcome that matters most.', move: 'Choose the one outcome that would matter most if it were handled.' },
  { id: 'stuck', title: 'I cannot get started', detail: 'Make the entry point smaller. A beginning is enough.', move: 'Open what you need and spend five minutes on the first physical action.' },
  { id: 'off-track', title: 'Today changed', detail: 'Start from the time and energy you actually have left.', move: 'Drop one task that no longer fits and keep one useful next step.' },
  { id: 'balance', title: 'Something important is getting crowded out', detail: 'Give one quieter life area a little room. You do not have to fix everything.', move: 'Choose one small action that gives the quieter area some attention.' },
];

export default function DailyCheckInHub({
  todayEntries, weeklyCount, taskCount, winCount, pulseMessage, pulseRevealed,
  isFirstUse, isDaySealed, onSave, onPlan, onRecordWin, onReset, onLift, onContinue,
}: Props) {
  const [activePath, setActivePath] = useState<DailyCheckInMode | null>(null);
  const [winDraft, setWinDraft] = useState('');
  const saved = (mode: DailyCheckInMode) => todayEntries.find(entry => entry.mode === mode);
  const selectedReset = resetChoices.find(choice => choice.title === saved('reset')?.label);

  const submitWin = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!winDraft.trim() || isDaySealed) return;
    if (onRecordWin(winDraft.trim())) {
      onSave('win', 'Recorded a real win');
      setWinDraft('');
      setActivePath(null);
    }
  };

  return (
    <section className="daily-hub glass" aria-label="Daily Life Pulse check-in">
      {isFirstUse && (
        <div className={pulseRevealed ? 'daily-hub-pulse is-revealed' : 'daily-hub-pulse'}>
          <div className="daily-hub-pulse-copy">
            <span><Sparkles size={14} /> {pulseRevealed ? 'YOUR PULSE MOMENT' : 'A MOMENT FOR YOU · NO TASKS'}</span>
            <h2>{pulseRevealed ? 'Stay with the lift.' : 'You get a good moment before you do anything.'}</h2>
            <p aria-live="polite">{pulseRevealed ? pulseMessage : 'No checklist, no score and no decision yet. Tap once for a little lift.'}</p>
            <small>{pulseRevealed ? 'This moment is yours. It does not award points or ask you to prove anything.' : 'One tap. No typing. Nothing to prove.'}</small>
          </div>
          <button className="daily-hub-orb" type="button" onClick={onLift} aria-label="Reveal a Pulse Moment">
            <span className="daily-hub-orb-ring" /><span className="daily-hub-orb-core"><Zap size={27} fill="currentColor" /></span>
          </button>
          <span className="daily-hub-pulse-hint">{pulseRevealed ? 'TAP AGAIN FOR ANOTHER MOMENT' : 'TAP THE GLOWING PULSE'}</span>
        </div>
      )}

      {(!isFirstUse || pulseRevealed) && (
        <div className="daily-hub-main">
          <div className="daily-hub-heading">
            <span className="eyebrow"><span className="daily-hub-dot" /> YOUR DAY · NO PLAN REQUIRED</span>
            <h2>{todayEntries.length ? 'Your day is taking shape.' : 'What would help right now?'}</h2>
            <p>Choose one path. Your choice is saved so you can return to it; changing a signal never changes XP.</p>
          </div>
          <div className="daily-hub-paths" role="group" aria-label="Choose a Life Pulse action">
            <button type="button" className={activePath === 'notice' ? 'is-active' : ''} onClick={() => setActivePath('notice')}><Compass size={18}/><span><strong>Take stock</strong><small>{saved('notice')?.label || 'Notice what is true now'}</small></span><ArrowRight size={15}/></button>
            <button type="button" className={activePath === 'reset' ? 'is-active' : ''} onClick={() => setActivePath('reset')}><RotateCcw size={18}/><span><strong>Reset direction</strong><small>{saved('reset')?.label || 'Find a practical way back in'}</small></span><ArrowRight size={15}/></button>
            <button type="button" className={activePath === 'plan' ? 'is-active' : ''} onClick={() => setActivePath('plan')}><Target size={18}/><span><strong>Plan a move</strong><small>{taskCount ? `${taskCount} move${taskCount === 1 ? '' : 's'} saved today` : 'Turn one intention into action'}</small></span><ArrowRight size={15}/></button>
            <button type="button" className={activePath === 'win' ? 'is-active' : ''} onClick={() => setActivePath('win')}><Trophy size={18}/><span><strong>Celebrate a win</strong><small>{saved('win')?.label || 'Record something you already did'}</small></span><ArrowRight size={15}/></button>
          </div>

          {activePath === 'notice' && <div className="daily-hub-workspace"><strong>What feels true today?</strong><div className="daily-hub-choices">{noticeChoices.map(choice => <button type="button" key={choice} className={saved('notice')?.label === choice ? 'is-selected' : ''} onClick={() => { onSave('notice', choice); setActivePath(null); }}>{choice}</button>)}</div>{saved('notice') && <p className="daily-hub-saved"><CheckCircle2 size={16}/> Saved today: {saved('notice')?.label}</p>}</div>}

          {activePath === 'reset' && <div className="daily-hub-workspace"><strong>What kind of reset would help?</strong><div className="daily-hub-reset-list">{resetChoices.map(choice => <button type="button" key={choice.id} className={selectedReset?.id === choice.id ? 'is-selected' : ''} onClick={() => { onReset(choice.id); onSave('reset', choice.title); }}><span><b>{choice.title}</b><small>{choice.detail}</small></span><ArrowRight size={15}/></button>)}</div>{selectedReset && <div className="daily-hub-reset-result"><p>{selectedReset.detail}</p><strong>{selectedReset.move}</strong><button className="primary" type="button" disabled={isDaySealed} onClick={() => { onPlan(selectedReset.move); setActivePath(null); }}>Use this as my next move <ArrowRight size={15}/></button></div>}</div>}

          {activePath === 'plan' && <div className="daily-hub-workspace"><strong>{taskCount ? 'Your moves are in the plan.' : 'Start with one move that matters.'}</strong><p>{taskCount ? `${taskCount} move${taskCount === 1 ? '' : 's'} saved today. Outcomes are recorded honestly.` : 'Save one useful action, then decide what actually happened.'}</p><button className="primary" type="button" disabled={isDaySealed} onClick={() => { onPlan(); setActivePath(null); }}>Open the planner <ArrowRight size={15}/></button></div>}

          {activePath === 'win' && <div className="daily-hub-workspace"><strong>{saved('win') ? 'Your win is recorded.' : 'What have you already done?'}</strong>{saved('win') ? <p className="daily-hub-saved"><CheckCircle2 size={16}/> One self-reported win recorded today.</p> : <><p>{winCount ? `${winCount} completed move${winCount === 1 ? '' : 's'} already recorded today. Add a different past accomplishment only once.` : 'A small win counts when it really happened.'}</p><form className="daily-hub-win-form" onSubmit={submitWin}><input maxLength={160} value={winDraft} onChange={event => setWinDraft(event.target.value)} placeholder="Something you handled, finished or made progress on…" aria-label="Describe a win"/><button className="primary" type="submit" disabled={!winDraft.trim() || isDaySealed}>Record this win <Trophy size={15}/></button><small>One self-reported win reward per day. Do not duplicate a task already completed.</small></form></>}</div>}

          <div className="daily-hub-footer"><div><strong>{weeklyCount}/7</strong><span>days with a check-in<br/>in the last seven</span></div><p>Missed days do not create a catch-up list. Come back when it helps.</p></div>
          {isFirstUse && <button className="daily-hub-explore" type="button" onClick={onContinue}>Explore without choosing an action <ArrowRight size={15}/></button>}
        </div>
      )}
      {!isFirstUse && <aside className="daily-hub-side"><span className="daily-hub-side-icon"><Sparkles size={20}/></span><strong>A small lift, whenever you need it</strong><p>{pulseRevealed ? pulseMessage : 'You do not have to turn every day into a project. Pause before choosing what matters.'}</p><button type="button" onClick={onLift}>Another Pulse Moment <Sparkles size={14}/></button></aside>}
    </section>
  );
}
