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
  intendedTime?: string;
};

export type WeeklyDay = { areas: string[]; score: number; completed?: number; total?: number };
export type WeeklyStrategyIntent = 'Rebalance' | 'Accelerate' | 'Stabilize';
export type WeeklyStrategyResult = {
  strategy: WeeklyStrategyIntent;
  recommendations: string[];
  missingAreas: WeeklyArea[];
  evidence: number;
  reason: string;
  selectedTasks: WeeklyTask[];
};

const areas: WeeklyArea[] = [
  'Learning', 'Health', 'Work', 'Relationships', 'Finance', 'Home', 'Creativity',
];
const weight = { low: 1, medium: 2, high: 3 };

export function buildWeeklyStrategy(tasks: WeeklyTask[], carryover: WeeklyTask[], history: WeeklyDay[], preferred?: WeeklyStrategyIntent): WeeklyStrategyResult {
  const taskById = new Map<string, WeeklyTask>();
  tasks.forEach(task => taskById.set(task.id, task));
  carryover.forEach(task => {
    if (!taskById.has(task.id)) taskById.set(task.id, task);
  });
  const allTasks = [...taskById.values()];
  const pending = allTasks.filter(task => task.outcome === 'pending');
  const load = pending.reduce((total, task) => total + weight[task.priority], 0);
  const overloaded = load > 9;
  const recent = history.slice(0, 7);
  const evidence = recent.length;
  const laneCounts = Object.fromEntries(areas.map(area => [
    area,
    recent.filter(day => day.areas.includes(area)).length,
  ])) as Record<WeeklyArea, number>;
  const hasLaneEvidence = evidence >= 3 && recent.some(day => day.areas.some(area => areas.includes(area as WeeklyArea)));
  const missingAreas = hasLaneEvidence
    ? areas.filter(area => laneCounts[area] === 0)
    : [];
  const average = recent.length
    ? recent.reduce((total, day) => total + day.score, 0) / recent.length
    : null;
  const outcomeDays = recent.filter(day =>
    Number.isFinite(day.completed) && Number.isFinite(day.total) && Number(day.total) > 0,
  );
  const outcomeTotals = outcomeDays.reduce((totals, day) => ({
    completed: totals.completed + Number(day.completed),
    planned: totals.planned + Number(day.total),
  }), { completed: 0, planned: 0 });
  const hasOutcomeEvidence = outcomeDays.length >= 3;
  const completedMoves = allTasks.filter(task => task.outcome === 'did').length;
  const missedMoves = allTasks.filter(task => task.outcome === 'missed').length;
  const strategy: WeeklyStrategyIntent = preferred || (hasLaneEvidence && missingAreas.length >= 3
    ? 'Rebalance'
    : average !== null && evidence >= 3 && average >= 75 && load <= 18
      ? 'Accelerate'
      : 'Stabilize');

  if (!pending.length) {
    return {
      strategy,
      recommendations: [],
      missingAreas,
      evidence,
      reason: evidence < 3
        ? 'There are no open commitments and fewer than three sealed days. Add a real goal or record more outcomes before a personal weekly strategy can be built.'
        : 'There are no open commitments to schedule. Add only actions that matter to you; no workload or available time is being guessed.',
      selectedTasks: [],
    };
  }

  const carryoverIds = new Set(carryover.map(task => task.id));
  const laneMax = Math.max(...Object.values(laneCounts));
  const scoreTask = (task: WeeklyTask) => {
    const coverageGap = hasLaneEvidence ? laneMax - laneCounts[task.area] : 0;
    const laneWeight = !hasLaneEvidence || preferred === 'Stabilize' ? 0 : preferred === 'Accelerate'
      ? laneCounts[task.area] * 2
      : coverageGap * 2 + (laneCounts[task.area] === 0 ? 2 : 0);
    return weight[task.priority] * 3 + laneWeight + (carryoverIds.has(task.id) ? 1 : 0);
  };
  const selectionLimit = overloaded || preferred === 'Stabilize' ? 1 : 3;
  const sorted = pending.slice().sort((a, b) => scoreTask(b) - scoreTask(a) || weight[b.priority] - weight[a.priority]);
  const selected: WeeklyTask[] = [];
  const selectedAreas = new Set<WeeklyArea>();
  for (const task of sorted) {
    if (selected.length >= selectionLimit) break;
    if (!selectedAreas.has(task.area) || selected.length === 0) {
      selected.push(task);
      selectedAreas.add(task.area);
    }
  }
  for (const task of sorted) {
    if (selected.length >= selectionLimit) break;
    if (!selected.some(item => item.id === task.id)) selected.push(task);
  }

  const recommendations = selected.map(task => {
    const recordedTouches = laneCounts[task.area] || 0;
    const why = hasLaneEvidence && recordedTouches === 0
      ? `No completed move in ${task.area} appears in the latest ${recent.length} sealed days; this is a coverage observation, not a claim that the area is neglected.`
      : `${task.priority[0].toUpperCase()}${task.priority.slice(1)} priority recorded in ${task.area}${hasLaneEvidence ? `, which appears in ${recordedTouches} of the latest ${recent.length} sealed days` : ''}.`;
    const adjustment = carryoverIds.has(task.id)
      ? ' It has carried over before; define a smaller first step rather than repeating the same plan.'
      : '';
    const evidenceOutcome = hasOutcomeEvidence
      ? ` Recorded outcomes show ${outcomeTotals.completed} of ${outcomeTotals.planned} planned moves completed across ${outcomeDays.length} sealed days.`
      : completedMoves + missedMoves > 0
        ? ` Your task record includes ${completedMoves} completed and ${missedMoves} missed outcome${completedMoves + missedMoves === 1 ? '' : 's'}; no broader completion trend is inferred.`
        : '';
    return `ACTION: ${task.text}. WHY NOW: ${why}${evidenceOutcome}${overloaded ? ' Your open load is high, so this is the only commitment selected.' : preferred === 'Stabilize' ? ' Stabilize protects one reliable commitment instead of adding stretch.' : ''}${adjustment} AREA/GOAL: ${task.area}, from your recorded task. DONE: mark this task “Did it” after doing it, then seal that day. WHEN: choose a genuinely available slot this week; calendar availability and task duration are not connected to Life Pulse yet.`;
  });

  return {
    strategy,
    recommendations,
    missingAreas,
    evidence,
    reason: evidence < 3
      ? `This plan uses your ${pending.length} currently open task${pending.length === 1 ? '' : 's'} and recorded priorities. Area trends are not inferred from fewer than three sealed days.`
      : `This plan uses ${evidence} recent sealed days, recorded area coverage, ${pending.length} open commitments including carryovers, and an open-load total of ${load}.`,
    selectedTasks: selected,
  };
}
