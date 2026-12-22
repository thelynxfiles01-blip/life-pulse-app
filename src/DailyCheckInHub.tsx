import { Sparkles, Zap } from 'lucide-react';
import './DailyCheckInHub.css';

export type DailyCheckInMode = 'notice' | 'win' | 'reset' | 'plan';
export type DailyCheckInRecord = { date: string; mode: DailyCheckInMode; label: string };
export type DailyResetIntent = 'overloaded' | 'stuck' | 'off-track' | 'balance';

type Props = {
  pulseMessage: string;
  pulseRevealed: boolean;
  isFirstUse: boolean;
  currentDate: string;
  dayNumber: number;
  onLift: () => void;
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
}: Props) {
  if (!isFirstUse) return null;

  return (
    <section className="daily-hub daily-hub-compact" aria-label="Optional Pulse moment">
      <div className="daily-hub-date">
        {currentDate} <span>·</span> LIFE PULSE DAY {dayNumber}
      </div>
      <div className="daily-hub-intro">
        <span>ONE REAL MOVE IS ENOUGH</span>
        <h2>Start with what matters today.</h2>
        <p>No perfect routine. No seven-task checklist. Your planner is right below.</p>
      </div>
      <div className={`daily-hub-pulse ${pulseRevealed ? 'is-revealed' : ''}`}>
        <div className="daily-hub-pulse-copy">
          <span className="daily-hub-kicker">
            <Sparkles size={14} aria-hidden="true" />
            OPTIONAL PAUSE <i aria-hidden="true">·</i> SKIP ANYTIME
          </span>
          <h2>{pulseRevealed ? 'Keep the feeling. Your day is yours.' : 'Take a breath before you begin.'}</h2>
          <p aria-live="polite">
            {pulseRevealed
              ? pulseMessage || 'One small moment. Then choose your next move.'
              : 'Tap for a quick reset, or scroll straight to your first move.'}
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
    </section>
  );
}
