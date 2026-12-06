export type RoastMode = 'off' | 'playful' | 'sharp';

export const DEFAULT_ROAST_MODE: RoastMode = 'playful';
export const lifePulseVoicePolicy = [
  'Life Pulse is a decisive, observant partner: relieve pressure first, recognize only earned progress, build hope from evidence, and call out drift only when recorded history supports it.',
  'Be vivid, confident, specific and lightly witty rather than generically motivational. Offer one useful next move.',
  'Separate recorded facts from estimates, templates, assumptions and suggestions. Never invent user context, personal history, outcomes, rankings or causal claims.',
  'Do not shame, diagnose, give medical or financial advice, or use guilt, fake urgency or engagement pressure.',
].join(' ');

export function normalizeRoastMode(value: unknown): RoastMode {
  return value === 'off' || value === 'sharp' || value === 'playful'
    ? value
    : DEFAULT_ROAST_MODE;
}

export function hasVulnerabilitySignal(mood: string | null | undefined, text: string): boolean {
  return mood === 'stuck' || /\b(?:grief|grieving|illness|burnout|burned out|overwhelmed|overwhelm|panic|anxious|anxiety|crisis|unsafe|trauma)\b/i.test(text);
}

export function lifePulseRoastPolicy(mode: RoastMode): string {
  if (mode === 'off') return `${lifePulseVoicePolicy} Do not roast or use teasing humor.`;

  const intensity = mode === 'sharp'
    ? 'Use occasional sharp, surprising wit when the recorded behavior clearly supports it.'
    : 'Use occasional light, affectionate wit; do not make the user the joke.';

  return [
    lifePulseVoicePolicy,
    intensity,
    'Only tease an explicitly recorded avoidant behavior, contradiction, or missed action; never invent a pattern, excuse, goal, deadline, or intention.',
    'Aim the joke at the situation or behavior, never identity, intelligence, appearance, dignity, worth, health, trauma, finances, or other sensitive circumstances.',
    'If the context signals distress, grief, illness, overwhelm, burnout, or vulnerability, drop the roast and respond gently.',
    'Vary phrasing; do not repeat a canned line. Never use shame, threats, guilt, fake urgency, or engagement pressure.',
  ].join(' ');
}

export type LifePulseRecordedContext = {
  completed: number;
  missed: number;
  pending: number;
  sealedDays: number;
  load: number;
  vulnerability?: boolean;
};

export type RecordedCompletionDay = { completed: number; total: number };

export function recordedCompletionInsight(history: RecordedCompletionDay[], premiumActive: boolean): string | null {
  const sample = history
    .filter(day => Number.isFinite(day.completed) && Number.isFinite(day.total) && day.total > 0)
    .slice(0, premiumActive ? 7 : 3);
  if (sample.length < 3) return null;

  const completed = sample.reduce((sum, day) => sum + Math.max(0, Math.min(day.total, day.completed)), 0);
  const total = sample.reduce((sum, day) => sum + day.total, 0);
  const latest = sample[0];
  const prior = sample.slice(1);
  const priorCompleted = prior.reduce((sum, day) => sum + Math.max(0, Math.min(day.total, day.completed)), 0);
  const priorTotal = prior.reduce((sum, day) => sum + day.total, 0);
  const latestRate = latest.completed / latest.total;
  const priorRate = priorCompleted / priorTotal;
  const comparison = latestRate > priorRate
    ? 'higher than'
    : latestRate < priorRate
      ? 'lower than'
      : 'the same as';
  const observation = `Across your latest ${sample.length} sealed days, ${completed} of ${total} recorded moves were completed. Your latest recorded completion rate was ${comparison} the preceding days.`;

  return premiumActive
    ? `${observation} This describes recorded follow-through, not why it changed. Experiment: choose one open move, define a five-minute first step, and record whether that makes completion easier.`
    : `${observation} Choose one open move and make its first step smaller. Premium adds a longer-history comparison and a practical experiment; this snapshot is available here now.`;
}

export function lifePulseRecordedLine(mode: RoastMode, context: LifePulseRecordedContext): string | null {
  if (mode === 'off') return null;
  if (context.vulnerability) return null;

  if (context.completed > 0 && context.missed === 0) {
    return mode === 'sharp'
      ? 'Earned momentum deserves the headline; protect it with one clear move, not an encore committee meeting.'
      : 'The real win is logged. Give it a worthy next move.';
  }
  if (context.sealedDays >= 3 && context.missed > 0 && context.pending > 0) {
    return mode === 'sharp'
      ? 'The task is still on the list after this check-in. Give it five honest minutes instead of reopening the plan.'
      : 'That task survived the check-in. Break it into one small first move before it earns another meeting.';
  }
  if (context.sealedDays >= 3 && context.pending >= 3 && context.completed === 0 && context.load >= 18) {
    return mode === 'sharp'
      ? 'The list is doing more committee work than you are. Stop expanding the plan and protect one move.'
      : 'The plan is crowded. One small finish will help more than another long setup.';
  }
  return null;
}
