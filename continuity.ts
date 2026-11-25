export type ContinuityDay = {
  date: string;
  completed: number;
  balanceDelta: number;
};

export type ContinuityResult = {
  ready: boolean;
  score: number;
  recordedDays: number;
  activeWeeks: number;
  recoveryReturns: number;
  recoveryOpportunities: number;
  recentWins: number;
  balanceChange: number;
};

const dateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const utcDay = (key: string) => {
  const [year, month, day] = key.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
};

export function calculateContinuity(history: ContinuityDay[], now = new Date()): ContinuityResult {
  const today = dateKey(now);
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29);
  const startKey = dateKey(start);
  const uniqueDays = new Map<string, ContinuityDay>();

  history.forEach(day => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day.date) || day.date < startKey || day.date > today) return;
    uniqueDays.set(day.date, {
      date: day.date,
      completed: Number.isFinite(day.completed) ? Math.max(0, day.completed) : 0,
      balanceDelta: Number.isFinite(day.balanceDelta) ? day.balanceDelta : 0,
    });
  });

  const window = [...uniqueDays.values()].sort((a, b) => a.date.localeCompare(b.date));
  const weekKeys = new Set(window.map(day => {
    const [year, month, date] = day.date.split('-').map(Number);
    const weekday = new Date(Date.UTC(year, month - 1, date)).getUTCDay();
    const monday = new Date(Date.UTC(year, month - 1, date - ((weekday + 6) % 7)));
    return monday.toISOString().slice(0, 10);
  }));

  let recoveryReturns = 0;
  let recoveryOpportunities = 0;
  for (let index = 1; index < window.length; index += 1) {
    const gapDays = Math.round((utcDay(window[index].date) - utcDay(window[index - 1].date)) / 86400000);
    if (gapDays >= 2) {
      recoveryOpportunities += 1;
      if (window[index].completed > 0) recoveryReturns += 1;
    }
  }

  // No absence means no recovery test was needed; it must not reduce someone's score.
  // When a gap does occur, credit is earned by returning with a real completed move.
  const recoveryFactor = recoveryOpportunities === 0
    ? 1
    : Math.min(1, recoveryReturns / recoveryOpportunities);

  const score = Math.min(100, Math.round(
    (Math.min(window.length, 12) / 12) * 65 +
    (Math.min(weekKeys.size, 4) / 4) * 25 +
    recoveryFactor * 10
  ));

  return {
    ready: window.length >= 3,
    score,
    recordedDays: window.length,
    activeWeeks: weekKeys.size,
    recoveryReturns,
    recoveryOpportunities,
    recentWins: window.reduce((sum, day) => sum + day.completed, 0),
    balanceChange: window.reduce((sum, day) => sum + day.balanceDelta, 0),
  };
}
