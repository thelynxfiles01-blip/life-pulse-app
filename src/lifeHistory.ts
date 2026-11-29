export type LifeHistoryDay = {
  id: string;
  date: string;
  scoreDelta: number;
  balanceDelta: number;
  completed: number;
  total: number;
  areas: string[];
  mode: string;
};

export type LifeHistoryMonth = {
  month: string;
  sealedDays: number;
  completedMoves: number;
  plannedMoves: number;
  scoreChange: number;
  balanceChange: number;
  laneCounts: Record<string, number>;
  modeCounts: Record<string, number>;
  recordedDates: string[];
  firstDate: string;
  lastDate: string;
};

const emptyMonth = (month: string): LifeHistoryMonth => ({
  month,
  sealedDays: 0,
  completedMoves: 0,
  plannedMoves: 0,
  scoreChange: 0,
  balanceChange: 0,
  laneCounts: {},
  modeCounts: {},
  recordedDates: [],
  firstDate: '',
  lastDate: '',
});

export function recordLifeHistoryDay(
  archive: LifeHistoryMonth[],
  day: LifeHistoryDay
): LifeHistoryMonth[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day.date)) return archive;
  const monthKey = day.date.slice(0, 7);
  const next = archive.map(item => ({
    ...item,
    laneCounts: { ...item.laneCounts },
    modeCounts: { ...item.modeCounts },
    recordedDates: [...item.recordedDates],
  }));
  let month = next.find(item => item.month === monthKey);
  if (!month) {
    month = emptyMonth(monthKey);
    next.push(month);
  }
  if (month.recordedDates.includes(day.date)) return next.sort((a, b) => b.month.localeCompare(a.month));

  month.recordedDates.push(day.date);
  month.recordedDates.sort();
  month.sealedDays += 1;
  month.completedMoves += Math.max(0, Number(day.completed) || 0);
  month.plannedMoves += Math.max(0, Number(day.total) || 0);
  month.scoreChange += Number(day.scoreDelta) || 0;
  month.balanceChange += Number(day.balanceDelta) || 0;
  if (!month.firstDate || day.date < month.firstDate) month.firstDate = day.date;
  if (!month.lastDate || day.date > month.lastDate) month.lastDate = day.date;
  for (const lane of day.areas || []) month.laneCounts[lane] = (month.laneCounts[lane] || 0) + 1;
  const mode = day.mode || 'STEADY';
  month.modeCounts[mode] = (month.modeCounts[mode] || 0) + 1;

  return next.sort((a, b) => b.month.localeCompare(a.month));
}

export function buildLifeHistoryArchive(history: LifeHistoryDay[]): LifeHistoryMonth[] {
  return history
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date))
    .reduce<LifeHistoryMonth[]>((archive, day) => recordLifeHistoryDay(archive, day), []);
}

export function summarizeLifeHistory(archive: LifeHistoryMonth[]) {
  return archive.reduce((summary, month) => ({
    sealedDays: summary.sealedDays + month.sealedDays,
    completedMoves: summary.completedMoves + month.completedMoves,
    scoreChange: summary.scoreChange + month.scoreChange,
    balanceChange: summary.balanceChange + month.balanceChange,
    months: summary.months + 1,
  }), { sealedDays: 0, completedMoves: 0, scoreChange: 0, balanceChange: 0, months: 0 });
}
