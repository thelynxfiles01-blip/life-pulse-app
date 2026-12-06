export type WeeklyArea =
  | 'Learning'
  | 'Health'
  | 'Work'
  | 'Relationships'
  | 'Finance'
  | 'Home'
  | 'Creativity';

export type WeeklyTask = {
  id: string;
  text: string;
  area: WeeklyArea;
  priority: 'low' | 'medium' | 'high';
  outcome: 'pending' | 'did' | 'missed';
};

export type WeeklyDay = { areas: string[]; score: number };
export type WeeklyStrategyIntent = 'Rebalance' | 'Accelerate' | 'Stabilize';
export type WeeklyStrategyResult = {
  strategy: WeeklyStrategyIntent;
  recommendations: string[];
  missingAreas: WeeklyArea[];
  evidence: number;
  reason: string;
};

const areas: WeeklyArea[] = [
  'Learning', 'Health', 'Work', 'Relationships', 'Finance', 'Home', 'Creativity',
];
const weight = { low: 1, medium: 2, high: 3 };

export function buildWeeklyStrategy(tasks: WeeklyTask[], carryover: WeeklyTask[], history: WeeklyDay[]): WeeklyStrategyResult {
  const pending = tasks.filter(task => task.outcome === 'pending');
  const load = pending.reduce((total, task) => total + weight[task.priority], 0);
  const overloaded = load > 9;
  const recent = history.slice(0, 7);
  const laneCounts = Object.fromEntries(areas.map(area => [
    area,
    recent.filter(day => day.areas.includes(area)).length,
  ])) as Record<WeeklyArea, number>;
  const hasLaneEvidence = history.length >= 3 && recent.some(day => day.areas.length > 0);
  const missingAreas = hasLaneEvidence
    ? areas.filter(area => laneCounts[area] === 0)
    : [];
  const average = recent.length
    ? recent.reduce((total, day) => total + day.score, 0) / recent.length
    : null;
  const strategy: WeeklyStrategyIntent = hasLaneEvidence && missingAreas.length >= 3
    ? 'Rebalance'
    : average !== null && recent.length >= 3 && average >= 75 && load <= 18
      ? 'Accelerate'
      : 'Stabilize';

  if (!pending.length) {
    return {
      strategy,
      recommendations: [],
      missingAreas,
      evidence: history.length,
      reason: history.length < 3
        ? 'There are no open commitments and fewer than three sealed days. Add a real goal or record more outcomes before a personal weekly strategy can be built.'
        : 'There are no open commitments to schedule. Add only actions that matter to you; no workload or available time is being guessed.',
    };
  }

  const carryoverIds = new Set(carryover.map(task => task.id));
  const sorted = pending.slice().sort((a, b) => weight[b.priority] - weight[a.priority]);
  const selected: WeeklyTask[] = [];
  const selectedAreas = new Set<WeeklyArea>();
  for (const task of sorted) {
    if (selected.length >= (overloaded ? 1 : 3)) break;
    if (!selectedAreas.has(task.area) || selected.length === 0) {
      selected.push(task);
      selectedAreas.add(task.area);
    }
  }
  for (const task of sorted) {
    if (selected.length >= (overloaded ? 1 : 3)) break;
    if (!selected.some(item => item.id === task.id)) selected.push(task);
  }

  const recommendations = selected.map(task => {
    const recordedTouches = laneCounts[task.area] || 0;
    const why = hasLaneEvidence && recordedTouches === 0
      ? `No completed move in ${task.area} appears in the latest ${recent.length} sealed days; this is a coverage observation, not a claim that the area is neglected.`
      : `${task.priority[0].toUpperCase()}${task.priority.slice(1)} priority recorded in ${task.area}${hasLaneEvidence ? `, which appears in ${recordedTouches} recent sealed day${recordedTouches === 1 ? '' : 's'}` : ''}.`;
    const adjustment = carryoverIds.has(task.id)
      ? ' It has carried over before; define a smaller first step rather than repeating the same plan.'
      : '';
    return `ACTION: ${task.text}. WHY NOW: ${why}${overloaded ? ' Your open load is high, so this is the only commitment selected.' : ''}${adjustment} AREA/GOAL: ${task.area}, from your recorded task. DONE: mark this task “Did it” after doing it, then seal that day. WHEN: choose a genuinely available slot this week; calendar availability and task duration are not connected to Life Pulse yet.`;
  });

  return {
    strategy,
    recommendations,
    missingAreas,
    evidence: history.length,
    reason: history.length < 3
      ? `This plan uses your ${pending.length} currently open task${pending.length === 1 ? '' : 's'} and recorded priorities. Area trends are not inferred from fewer than three sealed days.`
      : `This plan uses ${history.length} sealed days, recorded lane coverage, ${pending.length} open tasks, and an open-load total of ${load}.`,
  };
}
