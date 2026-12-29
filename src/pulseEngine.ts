export type PulseOutcome = 'did' | 'missed' | 'pending';
export type PulsePriority = 'low' | 'medium' | 'high';

export type PulseMission = {
  id?: string;
  text: string;
  area: string;
  priority?: PulsePriority;
  outcome: PulseOutcome;
};

export type PulseDay = {
  date: string;
  score?: number;
  scoreDelta?: number;
  balance?: number;
  coverage?: number;
  completed: number;
  total: number;
  missed?: number;
  areas?: string[];
  missions?: PulseMission[];
  reflection?: string;
};

export type PulseConfidence = 'early' | 'forming' | 'growing' | 'strong';

export type MissionReading = {
  area: string;
  intent: string;
  tags: string[];
  confidence: 'clear' | 'likely' | 'lane-only' | 'unclassified';
  explanation: string;
};

export type PulseLearningProfile = {
  sealedDays: number;
  recordedMissions: number;
  completedMissions: number;
  missedMissions: number;
  completionRate: number | null;
  recentRate: number | null;
  priorRate: number | null;
  trendPoints: number | null;
  confidence: PulseConfidence;
  strongestLane: string | null;
  hardestLane: string | null;
  repeatedMissedMission: { text: string; count: number } | null;
  intentCounts: Array<{ intent: string; completed: number; missed: number }>;
};

export type PulseStage = { label: string; headline: string; meaning: string };

const intentRules: Array<{ label: string; keywords: RegExp }> = [
  { label: 'Learning & skill', keywords: /\b(learn|study|read|course|revise|practice|practise|skill|research|lesson|train|tutorial|study)\b/i },
  { label: 'Earning & money', keywords: /\b(sell|sales|client|customer|offer|invoice|price|pricing|budget|save|saving|earn|income|prospect|proposal|payment|market)\b/i },
  { label: 'Health & energy', keywords: /\b(walk|workout|gym|run|exercise|sleep|meal|cook|hydrate|stretch|rest|recover|recovery|water|fitness)\b/i },
  { label: 'People & connection', keywords: /\b(call|message|text|visit|meet|talk|conversation|family|friend|partner|connect|check in|follow up)\b/i },
  { label: 'Making & creating', keywords: /\b(build|create|design|write|code|draw|record|edit|publish|draft|prototype|produce|make)\b/i },
  { label: 'Home & order', keywords: /\b(clean|organize|organise|repair|laundry|tidy|wash|prepare|declutter|sort|maintain)\b/i },
  { label: 'Focus & execution', keywords: /\b(focus|finish|complete|submit|ship|start|schedule|plan|prioritize|prioritise|organize|organise|block|deep work)\b/i },
];

const priorityWeight: Record<PulsePriority, number> = { low: 1, medium: 2, high: 3 };
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function readMissionIntent(text: string, area: string): MissionReading {
  const value = typeof text === 'string' ? text.trim() : '';
  const matches = intentRules.filter(rule => rule.keywords.test(value)).map(rule => rule.label);
  const tags = [...new Set(matches)].slice(0, 3);
  const confidence: MissionReading['confidence'] = tags.length >= 2
    ? 'clear'
    : tags.length === 1
      ? 'likely'
      : area.trim()
        ? 'lane-only'
        : 'unclassified';
  const intent = tags[0] || (area.trim() ? area : 'General move');
  const explanation = tags.length
    ? `Task wording points to ${tags.join(' and ').toLowerCase()}; the selected life lane remains the source of truth.`
    : area.trim()
      ? `No clear action category was inferred from the wording, so the selected ${area} lane is retained without guessing.`
      : 'There is not enough task context to classify this move.';
  return { area: area.trim() || 'Unassigned', intent, tags, confidence, explanation };
}

export function calculatePulseImpact(
  tasks: PulseMission[],
  challengeCompleted: boolean,
  history: PulseDay[],
): number {
  // Only explicit outcomes are evidence. Deduplicate repeated IDs without
  // collapsing distinct tasks with the same wording.
  const seen = new Set<string>();
  const recorded = tasks.filter(task => {
    if (task.outcome !== 'did' && task.outcome !== 'missed') return false;
    if (task.id && seen.has(task.id)) return false;
    if (task.id) seen.add(task.id);
    return true;
  });
  const did = recorded.filter(task => task.outcome === 'did');
  const missed = recorded.filter(task => task.outcome === 'missed');
  if (!recorded.length && !challengeCompleted) return 0;

  const weight = (task: PulseMission) => priorityWeight[task.priority || 'medium'] || 2;
  const didWeight = did.reduce((sum, task) => sum + weight(task), 0);
  const missedWeight = missed.reduce((sum, task) => sum + weight(task), 0);
  const completionRatio = didWeight + missedWeight ? didWeight / (didWeight + missedWeight) : 0;
  const recent = [...new Map(history.filter(day => /^\d{4}-\d{2}-\d{2}$/.test(day.date))
    .map(day => [day.date, day])).values()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  const sustained = recent.length === 3 && recent.every(day =>
    day.total >= 2 && day.completed >= 2 && day.completed / day.total >= 0.8);

  // A single success is one point. A wider, high-follow-through record may
  // earn two; only sustained evidence unlocks three. Task volume cannot
  // buy extra points. Misses cost their explicitly selected priority.
  let gain = did.length || challengeCompleted ? 1 : 0;
  if (did.length >= 2 && didWeight >= 3 && completionRatio >= 0.8) gain = 2;
  if (gain === 2 && sustained && missed.length === 0) gain = 3;
  const penalty = Math.min(6, missedWeight);
  return clamp(gain - penalty, -6, 3);
}

export function applyPulseImpact(score: number, impact: number) {
  const nextScore = clamp(score + impact, 0, 100);
  return { nextScore, scoreDelta: nextScore - score };
}

export type ReplayFilters = {
  lane: string;
  outcome: 'all' | 'did' | 'missed';
  date: string;
  time: 'all' | 'morning' | 'afternoon' | 'evening' | 'night';
};

export function matchesReplayMission(mission: Pick<PulseMission, 'area' | 'outcome'>, filters: ReplayFilters) {
  return (filters.lane === 'all' || mission.area === filters.lane)
    && (filters.outcome === 'all' || mission.outcome === filters.outcome);
}

export function matchesReplayDay(day: PulseDay & { localTime?: string }, filters: ReplayFilters) {
  if (filters.date && day.date !== filters.date) return false;
  if (filters.time !== 'all') {
    if (!day.localTime || !/^([01]\d|2[0-3]):[0-5]\d/.test(day.localTime)) return false;
    const hour = Number(day.localTime.slice(0, 2));
    const period = hour >= 5 && hour < 12 ? 'morning'
      : hour >= 12 && hour < 17 ? 'afternoon'
      : hour >= 17 && hour < 21 ? 'evening' : 'night';
    if (filters.time !== period) return false;
  }
  if (filters.lane === 'all' && filters.outcome === 'all') return true;
  if (day.missions?.length) {
    if (day.missions.some(mission => matchesReplayMission(mission, filters))) return true;
    // A lane may have been covered by a completed challenge, not a mission.
    return filters.outcome === 'all' && Boolean(day.areas?.includes(filters.lane));
  }
  // Aggregate legacy entries cannot establish a specific lane + outcome.
  if (filters.lane !== 'all' && filters.outcome !== 'all') return false;
  if (filters.lane !== 'all') return Boolean(day.areas?.includes(filters.lane));
  return filters.outcome === 'did' ? day.completed > 0 : (day.missed ?? day.total - day.completed) > 0;
}

function rate(days: PulseDay[]): number | null {
  const valid = days.filter(day => Number.isFinite(day.completed) && Number.isFinite(day.total) && day.total > 0);
  if (!valid.length) return null;
  const total = valid.reduce((sum, day) => sum + day.total, 0);
  const done = valid.reduce((sum, day) => sum + clamp(day.completed, 0, day.total), 0);
  return total ? done / total : null;
}

function normalizeMission(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function buildPulseLearningProfile(historyValue: PulseDay[]): PulseLearningProfile {
  const days = historyValue
    .filter(day => typeof day.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day.date))
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 30);
  const missions = days.flatMap(day => Array.isArray(day.missions) ? day.missions : []);
  const laneStats = new Map<string, { did: number; missed: number }>();
  const intentStats = new Map<string, { completed: number; missed: number }>();
  const missedNames = new Map<string, { text: string; count: number }>();

  for (const mission of missions) {
    const lane = laneStats.get(mission.area) || { did: 0, missed: 0 };
    if (mission.outcome === 'did') lane.did += 1;
    if (mission.outcome === 'missed') lane.missed += 1;
    laneStats.set(mission.area, lane);

    const reading = readMissionIntent(mission.text, mission.area);
    const intent = intentStats.get(reading.intent) || { completed: 0, missed: 0 };
    if (mission.outcome === 'did') intent.completed += 1;
    if (mission.outcome === 'missed') intent.missed += 1;
    intentStats.set(reading.intent, intent);

    if (mission.outcome === 'missed') {
      const key = normalizeMission(mission.text);
      if (key.length >= 4) {
        const item = missedNames.get(key) || { text: mission.text.trim(), count: 0 };
        item.count += 1;
        missedNames.set(key, item);
      }
    }
  }

  const compareLanes = [...laneStats.entries()]
    .filter(([, value]) => value.did + value.missed >= 3)
    .map(([area, value]) => ({ area, rate: value.did / (value.did + value.missed), total: value.did + value.missed }));
  const strongestLane = compareLanes.slice().sort((a, b) => b.rate - a.rate || b.total - a.total)[0]?.area || null;
  const hardestLane = compareLanes.slice().sort((a, b) => a.rate - b.rate || b.total - a.total)[0]?.area || null;
  const repeatedMissedMission = [...missedNames.values()]
    .filter(item => item.count >= 2)
    .sort((a, b) => b.count - a.count)[0] || null;
  const recentDays = days.slice(0, 7);
  const priorDays = days.slice(7, 14);
  const recentRate = rate(recentDays);
  const priorRate = rate(priorDays);
  const completionRate = rate(days);
  const confidence: PulseConfidence = days.length >= 14 ? 'strong'
    : days.length >= 7 ? 'growing'
      : days.length >= 3 ? 'forming' : 'early';

  return {
    sealedDays: days.length,
    recordedMissions: missions.length,
    completedMissions: missions.filter(mission => mission.outcome === 'did').length,
    missedMissions: missions.filter(mission => mission.outcome === 'missed').length,
    completionRate,
    recentRate,
    priorRate,
    trendPoints: recentRate !== null && priorRate !== null ? Math.round((recentRate - priorRate) * 100) : null,
    confidence,
    strongestLane,
    hardestLane,
    repeatedMissedMission,
    intentCounts: [...intentStats.entries()]
      .map(([intent, value]) => ({ intent, completed: value.completed, missed: value.missed }))
      .sort((a, b) => b.completed + b.missed - a.completed - a.missed)
      .slice(0, 5),
  };
}

export function describeSelfAssessment(value: number): { label: string; description: string } {
  const score = clamp(Math.round(value), 0, 100);
  if (score < 20) return { label: 'Not established yet', description: 'This is the starting point you chose, not an app judgement.' };
  if (score < 40) return { label: 'Beginning to form', description: 'You see this quality as early in its development.' };
  if (score < 60) return { label: 'Building a base', description: 'You see some foundation, with room to practise.' };
  if (score < 80) return { label: 'Taking shape', description: 'You see this quality becoming more consistent.' };
  if (score < 95) return { label: 'Strong foundation', description: 'You see this as a strength you want to keep developing.' };
  return { label: 'Close to your chosen ideal', description: 'Your self-rating is near the direction you described.' };
}

export function explainLifeScore(scoreValue: number, latestDay?: PulseDay | null): PulseStage {
  const score = clamp(Math.round(scoreValue), 0, 100);
  let label: string;
  let headline: string;
  if (score < 20) { label = 'Rebuild'; headline = 'The recorded rhythm needs a smaller restart.'; }
  else if (score < 40) { label = 'Regaining traction'; headline = 'You are rebuilding repeatable follow-through.'; }
  else if (score < 60) { label = 'Building rhythm'; headline = 'A working base is forming.'; }
  else if (score < 75) { label = 'Momentum'; headline = 'More of the plan is turning into completed action.'; }
  else if (score < 90) { label = 'Strong rhythm'; headline = 'Your records show consistent follow-through.'; }
  else { label = 'High consistency'; headline = 'Your recent record shows a very high completion rhythm.'; }

  const movement = latestDay && typeof latestDay.scoreDelta === 'number' && Number.isFinite(latestDay.scoreDelta)
    ? latestDay.scoreDelta
    : null;
  const movementLine = movement === null || movement === 0
    ? 'The score changes when you record a real outcome and seal the day.'
    : movement > 0
      ? `Your latest sealed day moved the score up ${movement} point${movement === 1 ? '' : 's'} through recorded completion and priority outcomes.`
      : `Your latest sealed day moved the score down ${Math.abs(movement)} point${movement === -1 ? '' : 's'} after recorded misses outweighed completed work.`;
  return {
    label,
    headline,
    meaning: `${score}/100 is a follow-through index built from sealed task outcomes. ${movementLine} New seals gain at most 3 points or lose at most 6 for recorded misses. Missing days and pending moves do not lower it. It is not a score of your worth, intelligence or future.`,
  };
}

export function explainLifeBalance(coveredLanes: number, evidenceDays: number): PulseStage {
  const count = clamp(Math.round(coveredLanes), 0, 7);
  let label: string;
  let headline: string;
  let meaning: string;
  if (count === 0) {
    label = 'Baseline · no lane evidence yet';
    headline = 'Your life is not empty. This dashboard just needs its first receipt.';
    meaning = evidenceDays === 0
      ? '0/7 means no completed life-lane action has been sealed in this seven-day window. Your life is not starting from zero; Life Pulse simply has no lane evidence yet. Give it one real move—there is no need to pretend you need all seven today.'
      : 'There are sealed days in the window, but none records a completed move in a life lane. Your life is not being judged; the measurement is simply at its starting point.';
  } else if (count <= 2) {
    label = 'Narrow recorded week';
    headline = `${count} of 7 lanes have a completed action.`;
    meaning = 'Your recent records are concentrated in a small number of life areas. If another area matters to you, give it one realistic action; unrecorded does not mean neglected.';
  } else if (count <= 4) {
    label = 'Breadth is forming';
    headline = `${count} of 7 lanes have a completed action.`;
    meaning = 'Several life areas appear in your recent completed records. The remaining lanes have no recorded completion in this window; that is a question to inspect, not a verdict.';
  } else if (count <= 6) {
    label = 'Broad recorded activity';
    headline = `${count} of 7 lanes have a completed action.`;
    meaning = 'Your completed records span most life areas in the last seven local days. Protect the areas that matter; breadth is useful, but it is not a demand to do everything every day.';
  } else {
    label = 'All lanes represented';
    headline = 'All seven life lanes have a completed action.';
    meaning = 'Every lane has at least one recorded completion in the seven-day window. This measures recorded breadth, not the quality of those actions or whether life feels balanced.';
  }
  return { label, headline, meaning };
}

export function explainXp(xpValue: number, level: number, xpToNextLevel: number): PulseStage {
  const xp = Math.max(0, Math.round(xpValue));
  return {
    label: `Level ${level} · ${xpToNextLevel} XP to next level`,
    headline: 'XP is your earned practice ledger.',
    meaning: xp === 0
      ? 'No XP has been earned yet. Adding a mission records an intention; completing it is what earns practice XP.'
      : `${xp} lifetime XP from completed, verified actions and earned rewards. XP records practice volume; it is not proof that one person is more valuable than another.`,
  };
}

export function explainStreak(streakValue: number): PulseStage {
  const streak = Math.max(0, Math.round(streakValue));
  return {
    label: `${streak} consecutive sealed day${streak === 1 ? '' : 's'}`,
    headline: streak === 0 ? 'Your sealing streak has not started.' : streak === 1 ? 'Your first sealed day is in the record.' : 'You have kept a repeatable close-out rhythm.',
    meaning: streak === 0
      ? 'A streak starts when you honestly record outcomes and seal a local calendar day. Opening the app or adding tasks does not count.'
      : 'A streak counts consecutive local calendar days with a sealed record. It tracks a repeatable review habit, not your quality as a person; a break does not erase XP or earned progress.',
  };
}

export function buildDailyPulseCoach(
  tasks: PulseMission[],
  learning: PulseLearningProfile,
  options: { roastMode?: 'off' | 'playful' | 'sharp'; vulnerable?: boolean } = {},
): { headline: string; detail: string; tone: 'neutral' | 'earned' | 'roast' } {
  const completed = tasks.filter(task => task.outcome === 'did').length;
  const missed = tasks.filter(task => task.outcome === 'missed').length;
  if (options.vulnerable) {
    return {
      headline: 'Keep today human-sized.',
      detail: 'The Engine will not turn a difficult day into a verdict. Pick the next workable step and let the record be honest.',
      tone: 'neutral',
    };
  }
  if (missed > 0) {
    const firstMiss = tasks.find(task => task.outcome === 'missed');
    const joke = options.roastMode === 'off'
      ? ''
      : options.roastMode === 'sharp'
        ? 'A task on the list is still only an intention; give it a first step that can survive the real day.'
        : 'That task got a place on the plan, not a place in the finished column. Shrink the first step before it gets another meeting.';
    return {
      headline: `${missed} recorded miss${missed === 1 ? '' : 'es'} — adjust the system, not your worth.`,
      detail: `${firstMiss ? `“${firstMiss.text}” was marked missed. ` : ''}${joke}`,
      tone: options.roastMode === 'off' ? 'neutral' : 'roast',
    };
  }
  if (completed > 0) {
    const patternLine = learning.strongestLane
      ? ` In your sealed record, ${learning.strongestLane} currently has the strongest completion rate among lanes with at least three resolved missions.`
      : '';
    return {
      headline: `${completed} real move${completed === 1 ? '' : 's'} completed.`,
      detail: options.roastMode === 'off'
        ? `That is recorded follow-through. Choose the next move only if it genuinely matters.${patternLine}`
        : `An intention became evidence. That is the flex; no imaginary trophy needed.${patternLine}`,
      tone: 'earned',
    };
  }
  if (!tasks.length && learning.sealedDays === 0) {
    return {
      headline: 'The blank plan is undefeated.',
      detail: options.roastMode === 'off'
        ? 'No move has been added yet. One real action gives the Engine its first useful signal.'
        : 'Your dashboard has seven lanes and currently zero clues. Give it one real move and let the system earn its first opinion.',
      tone: options.roastMode === 'off' ? 'neutral' : 'roast',
    };
  }
  if (learning.hardestLane && learning.missedMissions > 0 && learning.sealedDays >= 3) {
    const laneStats = learning.intentCounts.slice(0, 3).map(item => item.intent).join(', ');
    return {
      headline: `${learning.hardestLane} needs a smaller first step.`,
      detail: `Across at least three resolved missions in that lane, your sealed record shows the lowest completion rate. Try defining the first five minutes rather than adding more tasks. The intent categories seen in your recent record include ${laneStats || 'mixed activities'}; check whether the selected lane and task wording still fit.`,
      tone: options.roastMode === 'off' ? 'neutral' : 'roast',
    };
  }
  if (learning.repeatedMissedMission) {
    return {
      headline: 'One recurring task needs a smaller shape.',
      detail: `“${learning.repeatedMissedMission.text}” has been marked missed ${learning.repeatedMissedMission.count} times in the sealed record. Try defining the first five minutes, or decide whether it still belongs on the plan.`,
      tone: 'roast',
    };
  }
  return {
    headline: learning.sealedDays < 3 ? 'Your baseline is still forming.' : 'The next signal should come from one real action.',
    detail: learning.sealedDays < 3
      ? 'A few honest sealed days will help the Engine learn your rhythm. It will not invent a pattern from an empty record.'
      : learning.trendPoints !== null && learning.trendPoints < -10
        ? 'Your recent completion rate is lower than the prior window. Reduce task size before increasing task count.'
        : 'Add only what matters, record what happened, and let the next decision adapt to the result.',
    tone: 'neutral',
  };
}

export type TrendPoint = { x: number; y: number; value: number };

export function buildDottedTrend(values: number[], width = 240, height = 42): TrendPoint[] {
  const source = values.filter(value => Number.isFinite(value)).slice(-14);
  if (!source.length) return [];
  const min = Math.min(...source);
  const max = Math.max(...source);
  const range = Math.max(1, max - min);
  const inset = 4;
  return source.map((value, index) => ({
    x: source.length === 1 ? width / 2 : inset + index * ((width - inset * 2) / (source.length - 1)),
    y: height - inset - ((value - min) / range) * (height - inset * 2),
    value,
  }));
}
