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

export function lifePulseRecordedLine(mode: RoastMode, context: LifePulseRecordedContext): string | null {
  if (mode === 'off') return null;
  if (context.vulnerability) return null;

  if (context.completed > 0 && context.missed === 0) {
    return mode === 'sharp'
      ? 'Earned momentum deserves the headline; protect it with one clear move, not an encore committee meeting.'
      : 'The real win is logged. Give it a worthy next move.';
  }
  if (context.missed > 0 && context.pending > 0) {
    return mode === 'sharp'
      ? 'You have recorded the miss and kept the task alive. That is not a personality flaw; it is a scheduling problem. Stop renegotiating the first five minutes.'
      : 'The miss is recorded honestly, and the task is still waiting. Start smaller than your excuses usually require.';
  }
  if (context.pending >= 3 && context.completed === 0 && context.load >= 18) {
    return mode === 'sharp'
      ? 'The list is doing more committee work than you are. Stop expanding the plan and protect one move.'
      : 'The plan is crowded. One small finish will help more than another long setup.';
  }
  if (context.sealedDays >= 3 && context.missed > context.completed) {
    return 'Three or more sealed days show a drift worth correcting; lower friction before adding ambition.';
  }
  return null;
}
