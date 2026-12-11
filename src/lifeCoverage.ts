export const LIFE_COVERAGE_AREAS = [
  'Learning',
  'Health',
  'Work',
  'Relationships',
  'Finance',
  'Home',
  'Creativity',
] as const;

export type LifeCoverageArea = typeof LIFE_COVERAGE_AREAS[number];
export type LaneCoverage = {
  area: LifeCoverageArea;
  active: boolean;
  quiet: boolean;
  unobserved: boolean;
  priority: boolean;
  lastActiveDate: string | null;
};

export type LifeCoverageResult = {
  coveredAreas: LifeCoverageArea[];
  count: number;
  total: number;
  percentage: number;
  evidenceDays: number;
  lanes: LaneCoverage[];
};

type CoverageDay = { date: string; areas: string[] };

function getWindowDates(currentDate: string): Set<string> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(currentDate)) return new Set();
  const [year, month, day] = currentDate.split('-').map(Number);
  const cursor = new Date(Date.UTC(year, month - 1, day));
  if (!Number.isFinite(cursor.getTime())) return new Set();
  const dates = new Set<string>();
  for (let offset = 0; offset < 7; offset += 1) {
    const date = new Date(cursor);
    date.setUTCDate(date.getUTCDate() - offset);
    dates.add(date.toISOString().slice(0, 10));
  }
  return dates;
}

export function calculateLifeCoverage(
  history: CoverageDay[],
  currentDate: string,
  todayAreas: string[] = [],
  priorityAreas: string[] = [],
): LifeCoverageResult {
  const windowDates = getWindowDates(currentDate);
  const recent = history.filter(day => windowDates.has(day.date));
  const evidenceDates = new Set(recent.map(day => day.date));
  const activeByArea = new Map<LifeCoverageArea, Set<string>>(
    LIFE_COVERAGE_AREAS.map(area => [area, new Set<string>()]),
  );

  for (const day of recent) {
    for (const area of day.areas) {
      if (LIFE_COVERAGE_AREAS.includes(area as LifeCoverageArea)) {
        activeByArea.get(area as LifeCoverageArea)?.add(day.date);
      }
    }
  }
  for (const area of todayAreas) {
    if (LIFE_COVERAGE_AREAS.includes(area as LifeCoverageArea) && windowDates.has(currentDate)) {
      activeByArea.get(area as LifeCoverageArea)?.add(currentDate);
    }
  }

  const coveredAreas = LIFE_COVERAGE_AREAS.filter(area => activeByArea.get(area)?.size);
  const prioritySet = new Set(priorityAreas.filter(
    area => LIFE_COVERAGE_AREAS.includes(area as LifeCoverageArea),
  ));
  const lanes = LIFE_COVERAGE_AREAS.map(area => {
    const dates = [...(activeByArea.get(area) || [])].sort().reverse();
    const active = dates.length > 0;
    const quiet = !active && evidenceDates.size >= 3;
    return {
      area,
      active,
      quiet,
      unobserved: !active && !quiet,
      priority: prioritySet.has(area),
      lastActiveDate: dates[0] || null,
    };
  });

  return {
    coveredAreas,
    count: coveredAreas.length,
    total: LIFE_COVERAGE_AREAS.length,
    percentage: Math.round((coveredAreas.length / LIFE_COVERAGE_AREAS.length) * 1000) / 10,
    evidenceDays: evidenceDates.size,
    lanes,
  };
}
