export const LIFE_AREAS = [
  'Learning',
  'Health',
  'Work',
  'Relationships',
  'Finance',
  'Home',
  'Creativity',
] as const;

export type BalanceDay = {
  areas: string[];
  balance?: number;
};

export function getRecordedBalance(history: BalanceDay[]): number | null {
  if (history.length < 3 || !history.some(day => day.areas.some(area => LIFE_AREAS.includes(area as typeof LIFE_AREAS[number])))) {
    return null;
  }
  const value = history[0]?.balance;
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(100, Math.max(0, Math.round(value))) : null;
}

export function calculateBalanceDelta(todayAreas: string[], history: BalanceDay[]): number {
  const recent = history.slice(0, 7);
  const counts = Object.fromEntries(LIFE_AREAS.map(area => [area, 0])) as Record<typeof LIFE_AREAS[number], number>;
  recent.forEach(day => day.areas.forEach(area => {
    if (LIFE_AREAS.includes(area as typeof LIFE_AREAS[number])) counts[area as typeof LIFE_AREAS[number]] += 1;
  }));
  const lanesToday = new Set(todayAreas.filter(area => LIFE_AREAS.includes(area as typeof LIFE_AREAS[number]))).size;
  const neglectedDays = LIFE_AREAS.filter(area => counts[area] === 0).length;
  const hasRecordedLaneActivity = Object.values(counts).some(count => count > 0);

  let delta = lanesToday >= 4 ? 5 : lanesToday === 3 ? 3 : lanesToday === 2 ? 1 : 0;
  if (history.length >= 3 && hasRecordedLaneActivity && neglectedDays >= 4 && lanesToday <= 1) delta -= 2;
  return Math.max(-4, Math.min(6, delta));
}
