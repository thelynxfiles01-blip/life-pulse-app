import './SealCelebration.css';

type Props = { active: boolean };

/** Short, non-blocking celebration after a valid day seal. */
export default function SealCelebration({ active }: Props) {
  if (!active) return null;

  return (
    <div className="seal-celebration" aria-live="polite" role="status">
      <span className="seal-celebration-message">DAY SEALED <i aria-hidden="true">·</i> BEAUTIFULLY DONE</span>
      {Array.from({ length: 22 }, (_, index) => (
        <i
          aria-hidden="true"
          className={`seal-ribbon seal-ribbon-${index % 8}`}
          key={index}
          style={{
            left: `${(index * 37 + 4) % 100}%`,
            animationDelay: `${(index % 7) * 55}ms`,
            animationDuration: `${1350 + (index % 4) * 110}ms`,
          }}
        />
      ))}
    </div>
  );
}
