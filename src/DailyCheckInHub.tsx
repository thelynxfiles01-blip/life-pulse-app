import { Sparkles, Zap } from 'lucide-react';
import './DailyCheckInHub.css';

// Keep these exports stable: App.tsx and the locally saved check-in schema
// still import/use the existing types even though the old four-path UI is gone.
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
 * A small, optional welcome moment for first-time visitors only.
 * The actual planner is rendered immediately after this component by App.tsx.
 * Returning visitors go straight to their plan; no extra paths or check-in chores.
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
    <section className="daily-hub" aria-label="A quiet moment before planning">
      <div className="daily-hub-date">{currentDate} <span>·</span> LIFE PULSE DAY {dayNumber}</div>
      <div className="daily-hub-intro">
        <h2>Your life is moving every day, whether you measure it or not.</h2>
        <p>Work and responsibilities can crowd out relationships, learning can pause, and health can keep getting postponed. Your future is shaped by the decisions you repeat. Life Pulse helps you notice where attention is going and choose what deserves it next.</p>
        <div className="daily-hub-lanes" aria-label="The seven life lanes">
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
        <small>You do not need seven missions every day. Choose one, two or three real actions; the week helps reveal what may be getting lost from view.</small>
      </div>
      <div className={`daily-hub-pulse ${pulseRevealed ? 'is-revealed' : ''}`}>
        <div className="daily-hub-pulse-copy">
          <span className="daily-hub-kicker">
            <Sparkles size={14} aria-hidden="true" />
            TAKE A BREATH <i aria-hidden="true">·</i> START WHERE YOU ARE
          </span>
          <h2>
            {pulseRevealed
              ? 'Here is what your recorded signal says.'
              : "You don't have to solve the whole day right now."}
          </h2>
          <p aria-live="polite">
            {pulseRevealed
              ? pulseMessage || 'Keep the feeling. Your plan comes next.'
              : 'Tap once for a small moment of calm before you plan.'}
          </p>
          <small>
            {pulseRevealed
              ? 'Your day is yours. Start with what matters.'
              : 'One quiet moment. Then your day is yours.'}
          </small>
        </div>

        <button
          className="daily-hub-orb"
          type="button"
          onClick={onLift}
          aria-label={pulseRevealed ? 'Recorded Pulse insight revealed' : 'Reveal your recorded Pulse insight'}
          aria-pressed={pulseRevealed}
          disabled={pulseRevealed}
        >
          <span className="daily-hub-orb-ring" aria-hidden="true" />
          <span className="daily-hub-orb-core" aria-hidden="true">
            <Zap size={25} fill="currentColor" />
          </span>
        </button>
      </div>
      <div className="daily-hub-footnote" aria-hidden="true">
        {pulseRevealed ? 'YOUR PLAN IS RIGHT BELOW' : 'NO CHECKLIST · NO PRESSURE · JUST A MOMENT'}
      </div>
    </section>
  );
}
