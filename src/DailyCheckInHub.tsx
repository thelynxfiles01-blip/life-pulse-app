import { useState } from 'react';
import { Sparkles, Zap, ArrowRight } from 'lucide-react';
import './DailyCheckInHub.css';

export type DailyCheckInMode = 'notice' | 'win' | 'reset' | 'plan';
export type DailyCheckInRecord = { date: string; mode: DailyCheckInMode; label: string };
export type DailyResetIntent = 'overloaded' | 'stuck' | 'off-track' | 'balance';

type MoveLane = 'Work' | 'Health' | 'Learning' | 'Relationships';
const choices = [
  { id: 'relief', label: 'I need relief', headline: 'You can put one thing down.', detail: 'Name one responsibility that can safely wait. Make room for the one that matters now.', move: 'Write down one task that can wait and one that matters now', lane: 'Work' as const },
  { id: 'confidence', label: 'I want a win', headline: 'Give yourself something real to be proud of.', detail: 'Choose a small meaningful action you can finish, rather than another promise to do everything.', move: 'Take the first five-minute step on something important', lane: 'Work' as const },
  { id: 'energy', label: 'I need energy', headline: 'A little space for yourself counts.', detail: 'You can choose an easy physical reset before you decide what comes next.', move: 'Take a short comfortable movement or breathing break', lane: 'Health' as const },
  { id: 'hope', label: 'I want to grow', headline: 'The person you want to become starts with one action.', detail: 'Make the first practice rep small enough to do today, then save the proof.', move: 'Spend five minutes practising a skill I care about', lane: 'Learning' as const },
] as const;

type Props = {
  pulseMessage: string;
  pulseRevealed: boolean;
  isFirstUse: boolean;
  currentDate: string;
  dayNumber: number;
  onLift: () => void;
  onChooseMove: (move: string, lane: MoveLane) => void;
};

/**
 * A tiny optional pause for a new visitor. The actual planner is immediately
 * below it; this component must never become an onboarding wall.
 */
export default function DailyCheckInHub({
  pulseMessage,
  pulseRevealed,
  isFirstUse,
  currentDate,
  dayNumber,
  onLift,
  onChooseMove,
}: Props) {
  const [selected, setSelected] = useState<typeof choices[number] | null>(null);
  if (!isFirstUse) return null;

  return (
    <section className="daily-hub daily-hub-compact" aria-label="Optional Pulse moment">
      <div className="daily-hub-date">
        {currentDate} <span>·</span> LIFE PULSE DAY {dayNumber}
      </div>
      <div className="daily-hub-intro">
        <span>ONE REAL MOVE IS ENOUGH</span>
        <h2>Start with what matters today.</h2>
        <p>What would make the next few minutes feel more worthwhile?</p>
      </div>
      <div className={`daily-hub-pulse ${pulseRevealed ? 'is-revealed' : ''}`}>
        <div className="daily-hub-pulse-copy">
          <span className="daily-hub-kicker">
            <Sparkles size={14} aria-hidden="true" />
            OPTIONAL PAUSE <i aria-hidden="true">·</i> SKIP ANYTIME
          </span>
          <h2>{selected?.headline || (pulseRevealed ? 'Keep the feeling. Your day is yours.' : 'Take a breath before you begin.')}</h2>
          <p aria-live="polite">
            {selected?.detail || (pulseRevealed
              ? pulseMessage || 'One small moment. Then choose your next move.'
              : 'Tap for a quick reset, or scroll straight to your first move.')}
          </p>
        </div>
        <button
          className="daily-hub-orb"
          type="button"
          onClick={onLift}
          aria-label={pulseRevealed ? 'Pulse moment revealed' : 'Reveal an optional Pulse moment'}
          aria-pressed={pulseRevealed}
          disabled={pulseRevealed}
        >
          <span className="daily-hub-orb-ring" aria-hidden="true" />
          <span className="daily-hub-orb-core" aria-hidden="true">
            <Zap size={25} fill="currentColor" />
          </span>
        </button>
      </div>
      <div className="first-need-options" role="group" aria-label="What would help you right now?">
        {choices.map(choice => <button key={choice.id} type="button" aria-pressed={selected?.id === choice.id} className={selected?.id === choice.id ? 'selected' : ''} onClick={() => { setSelected(choice); if (!pulseRevealed) onLift(); }}>{choice.label}</button>)}
      </div>
      {selected && <div className="first-need-next"><button type="button" className="primary" onClick={() => onChooseMove(selected.move, selected.lane)}>Use a small next step <ArrowRight size={16} /></button><small>Or write your own below. Only real completed actions earn XP.</small></div>}
    </section>
  );
}
