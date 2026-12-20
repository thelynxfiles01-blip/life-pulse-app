export const CHARACTER_ATTRIBUTES = [
  { id: 'appearance', label: 'Appearance', icon: '✨', description: 'Personal presentation, care and physical confidence.', mission: 'Choose one practical action that supports your presentation, care or physical confidence.' },
  { id: 'intelligence', label: 'Intelligence', icon: '🧠', description: 'Knowledge, judgement, learning and useful skills.', mission: 'Practise a skill or learn something you can apply in the real world.' },
  { id: 'wealth', label: 'Wealth', icon: '💎', description: 'Financial capability, earning skills and deliberate money decisions.', mission: 'Take one measurable step toward stronger earning, saving or financial decisions.' },
  { id: 'socialAbility', label: 'Social Ability', icon: '🗣️', description: 'Communication, confidence in conversations and meaningful connection.', mission: 'Practise a conversation, relationship skill or useful social action.' },
  { id: 'discipline', label: 'Discipline', icon: '⚡', description: 'Keeping deliberate commitments and returning to what matters.', mission: 'Complete one useful action you chose, even if motivation is not doing the work.' },
] as const;

export type FutureSelfAttributeId = typeof CHARACTER_ATTRIBUTES[number]['id'];
export type EnvironmentArea = 'digital' | 'physical' | 'social' | 'routine';

export type FutureSelfAttributeProfile = {
  idealVision: string;
  startingAssessment: number;
  currentAssessment: number;
  assessed: boolean;
  lastAssessedAt: string | null;
};

export type FutureSelfProfile = {
  setupComplete: boolean;
  displayName: string;
  activeAttributes: FutureSelfAttributeId[];
  attributes: Record<FutureSelfAttributeId, FutureSelfAttributeProfile>;
  personality: number;
  confidence: number;
  selfBelief: number;
  randomMode: boolean;
  createdAt: string | null;
  updatedAt: string | null;
};

export type FutureSelfEnvironmentItem = {
  action: string;
  completed: boolean;
  updatedAt: string | null;
};

export type FutureSelfEvidence = {
  id: string;
  attribute: FutureSelfAttributeId;
  source: 'mission' | 'challenge';
  description: string;
  area: string;
  date: string;
  recordedAt: string;
  xpAwarded: number;
  verified: true;
};

export type FutureSelfState = {
  profile: FutureSelfProfile;
  evidence: FutureSelfEvidence[];
  environment: Record<EnvironmentArea, FutureSelfEnvironmentItem>;
  dailyCommitment: { date: string; attribute: FutureSelfAttributeId; action: string } | null;
};

export type FutureSelfAttributeProgress = {
  id: FutureSelfAttributeId;
  label: string;
  icon: string;
  description: string;
  mission: string;
  startingAssessment: number;
  currentAssessment: number;
  assessed: boolean;
  idealVision: string;
  verifiedMissions: number;
  evidenceXp: number;
  lastEvidenceDate: string | null;
  attributeLevel: number;
  levelProgress: number;
};

const isAttributeId = (value: unknown): value is FutureSelfAttributeId =>
  CHARACTER_ATTRIBUTES.some(item => item.id === value);

const clampPercent = (value: unknown, fallback = 30) =>
  typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.min(100, Math.round(value)))
    : fallback;

const defaultAttribute = (): FutureSelfAttributeProfile => ({
  idealVision: '',
  startingAssessment: 50,
  currentAssessment: 50,
  assessed: false,
  lastAssessedAt: null,
});

export function createFutureSelfState(): FutureSelfState {
  return {
    profile: {
      setupComplete: false,
      displayName: 'My Future Self',
      activeAttributes: ['intelligence', 'wealth', 'discipline'],
      attributes: {
        appearance: defaultAttribute(),
        intelligence: defaultAttribute(),
        wealth: defaultAttribute(),
        socialAbility: defaultAttribute(),
        discipline: defaultAttribute(),
      },
      personality: 50,
      confidence: 50,
      selfBelief: 50,
      randomMode: false,
      createdAt: null,
      updatedAt: null,
    },
    evidence: [],
    environment: {
      digital: { action: '', completed: false, updatedAt: null },
      physical: { action: '', completed: false, updatedAt: null },
      social: { action: '', completed: false, updatedAt: null },
      routine: { action: '', completed: false, updatedAt: null },
    },
    dailyCommitment: null,
  };
}

export function normalizeFutureSelfState(value: unknown): FutureSelfState {
  const fallback = createFutureSelfState();
  if (!value || typeof value !== 'object' || Array.isArray(value)) return fallback;
  const input = value as Record<string, unknown>;
  const rawProfile = input.profile && typeof input.profile === 'object' && !Array.isArray(input.profile)
    ? input.profile as Record<string, unknown> : {};
  const rawAttributes = rawProfile.attributes && typeof rawProfile.attributes === 'object' && !Array.isArray(rawProfile.attributes)
    ? rawProfile.attributes as Record<string, unknown> : {};
  const attributes = { ...fallback.profile.attributes };
  for (const item of CHARACTER_ATTRIBUTES) {
    const raw = rawAttributes[item.id];
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
    const field = raw as Record<string, unknown>;
    attributes[item.id] = {
      idealVision: typeof field.idealVision === 'string' ? field.idealVision.slice(0, 500) : '',
      startingAssessment: clampPercent(field.startingAssessment, 50),
      currentAssessment: clampPercent(field.currentAssessment, clampPercent(field.startingAssessment, 50)),
      assessed: field.assessed === true,
      lastAssessedAt: typeof field.lastAssessedAt === 'string' ? field.lastAssessedAt : null,
    };
  }
  const rawActive = Array.isArray(rawProfile.activeAttributes) ? rawProfile.activeAttributes : [];
  const activeAttributes = [...new Set(rawActive.filter(isAttributeId))].slice(0, 3);
  const validDate = (candidate: unknown): candidate is string =>
    typeof candidate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(candidate);
  const rawCommitment = input.dailyCommitment && typeof input.dailyCommitment === 'object' && !Array.isArray(input.dailyCommitment)
    ? input.dailyCommitment as Record<string, unknown> : null;
  const rawEnvironment = input.environment && typeof input.environment === 'object' && !Array.isArray(input.environment)
    ? input.environment as Record<string, unknown> : {};
  const environment = { ...fallback.environment };
  for (const area of ['digital', 'physical', 'social', 'routine'] as const) {
    const raw = rawEnvironment[area];
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
    const field = raw as Record<string, unknown>;
    environment[area] = {
      action: typeof field.action === 'string' ? field.action.slice(0, 240) : '',
      completed: field.completed === true,
      updatedAt: typeof field.updatedAt === 'string' ? field.updatedAt : null,
    };
  }
  const evidence = Array.isArray(input.evidence)
    ? input.evidence.flatMap((candidate): FutureSelfEvidence[] => {
      if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) return [];
      const item = candidate as Record<string, unknown>;
      if (typeof item.id !== 'string' || !isAttributeId(item.attribute)
        || (item.source !== 'mission' && item.source !== 'challenge')
        || typeof item.description !== 'string' || typeof item.area !== 'string'
        || !validDate(item.date) || typeof item.recordedAt !== 'string'
        || item.verified !== true) return [];
      return [{
        id: item.id.slice(0, 180),
        attribute: item.attribute,
        source: item.source,
        description: item.description.slice(0, 240),
        area: item.area.slice(0, 40),
        date: item.date,
        recordedAt: item.recordedAt,
        xpAwarded: Math.max(0, Math.min(30, Math.round(Number(item.xpAwarded) || 0))),
        verified: true as const,
      }];
    }).slice(-1500)
    : [];
  const dailyCommitment = rawCommitment && validDate(rawCommitment.date) && isAttributeId(rawCommitment.attribute)
    && typeof rawCommitment.action === 'string' && rawCommitment.action.trim()
    ? { date: rawCommitment.date, attribute: rawCommitment.attribute, action: rawCommitment.action.slice(0, 240) }
    : null;
  return {
    profile: {
      setupComplete: rawProfile.setupComplete === true && activeAttributes.length === 3,
      displayName: typeof rawProfile.displayName === 'string' ? rawProfile.displayName.slice(0, 60) : 'My Future Self',
      activeAttributes: activeAttributes.length ? activeAttributes : fallback.profile.activeAttributes,
      attributes,
      personality: clampPercent(rawProfile.personality, 50),
      confidence: clampPercent(rawProfile.confidence, 50),
      selfBelief: clampPercent(rawProfile.selfBelief, 50),
      randomMode: rawProfile.randomMode === true,
      createdAt: typeof rawProfile.createdAt === 'string' ? rawProfile.createdAt : null,
      updatedAt: typeof rawProfile.updatedAt === 'string' ? rawProfile.updatedAt : null,
    },
    evidence: [...new Map(evidence.map(item => [item.id, item])).values()],
    environment,
    dailyCommitment,
  };
}

export function isFutureSelfState(value: unknown): value is FutureSelfState {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const normalized = normalizeFutureSelfState(value);
  const candidate = value as Record<string, unknown>;
  return Boolean(candidate.profile && typeof candidate.profile === 'object')
    && Array.isArray(candidate.evidence)
    && candidate.environment !== undefined
    && typeof normalized.profile.setupComplete === 'boolean';
}

export function recordFutureSelfEvidence(
  currentValue: FutureSelfState,
  entry: Omit<FutureSelfEvidence, 'xpAwarded' | 'verified'> & { baseXp: number },
): FutureSelfState {
  const current = normalizeFutureSelfState(currentValue);
  if (current.evidence.some(item => item.id === entry.id)) return current;
  const sameDayForAttribute = current.evidence.filter(item =>
    item.date === entry.date && item.attribute === entry.attribute && item.xpAwarded > 0
  ).length;
  // Two meaningful practice rewards per attribute per local day; further wins remain
  // recorded but do not encourage task-spam or pretend to measure exponential growth.
  const xpAwarded = sameDayForAttribute < 2
    ? Math.max(0, Math.min(30, Math.round(entry.baseXp)))
    : 0;
  return {
    ...current,
    evidence: [...current.evidence, {
      id: entry.id,
      attribute: entry.attribute,
      source: entry.source,
      description: entry.description.slice(0, 240),
      area: entry.area.slice(0, 40),
      date: entry.date,
      recordedAt: entry.recordedAt,
      xpAwarded,
      verified: true as const,
    }].slice(-1500),
  };
}

export function getFutureSelfAttributeProgress(stateValue: FutureSelfState): FutureSelfAttributeProgress[] {
  const state = normalizeFutureSelfState(stateValue);
  return CHARACTER_ATTRIBUTES.map(definition => {
    const profile = state.profile.attributes[definition.id];
    const evidence = state.evidence.filter(item => item.attribute === definition.id);
    const evidenceXp = evidence.reduce((sum, item) => sum + item.xpAwarded, 0);
    return {
      ...definition,
      startingAssessment: profile.startingAssessment,
      currentAssessment: profile.currentAssessment,
      assessed: profile.assessed,
      idealVision: profile.idealVision,
      verifiedMissions: evidence.length,
      evidenceXp,
      lastEvidenceDate: evidence.reduce<string | null>((latest, item) => !latest || item.date > latest ? item.date : latest, null),
      attributeLevel: evidenceXp > 0 ? Math.floor(evidenceXp / 100) + 1 : 0,
      levelProgress: evidenceXp % 100,
    };
  });
}

export function mergeFutureSelfStates(remoteValue: unknown, localValue: unknown): FutureSelfState {
  const remote = normalizeFutureSelfState(remoteValue);
  const local = normalizeFutureSelfState(localValue);
  const remoteTime = Date.parse(remote.profile.updatedAt || '') || 0;
  const localTime = Date.parse(local.profile.updatedAt || '') || 0;
  const profile = localTime >= remoteTime ? local.profile : remote.profile;
  const evidence = [...new Map([...remote.evidence, ...local.evidence].map(item => [item.id, item])).values()]
    .sort((a, b) => a.date.localeCompare(b.date) || a.recordedAt.localeCompare(b.recordedAt))
    .slice(-1500);
  const environment = { ...remote.environment };
  for (const area of ['digital', 'physical', 'social', 'routine'] as const) {
    const remoteTimeForItem = Date.parse(remote.environment[area].updatedAt || '') || 0;
    const localTimeForItem = Date.parse(local.environment[area].updatedAt || '') || 0;
    if (localTimeForItem >= remoteTimeForItem) environment[area] = local.environment[area];
  }
  const dailyCommitment = local.dailyCommitment && (!remote.dailyCommitment || local.dailyCommitment.date >= remote.dailyCommitment.date)
    ? local.dailyCommitment
    : remote.dailyCommitment;
  return { profile, evidence, environment, dailyCommitment };
}

export function challengeDevelopment(challengeId: string): {
  attribute: FutureSelfAttributeId;
  purpose: string;
  completionMeaning: string;
} {
  switch (challengeId) {
    case 'focus20':
      return { attribute: 'intelligence', purpose: 'Practise protecting attention and staying with one useful problem.', completionMeaning: 'You completed one deliberate focus practice. It is evidence of practice, not a test of intelligence.' };
    case 'energy':
      return { attribute: 'discipline', purpose: 'Practise respecting recovery instead of pushing through every signal.', completionMeaning: 'You protected a recovery window. Rest is part of a sustainable performance system.' };
    case 'tomorrow':
      return { attribute: 'discipline', purpose: 'Practise preparation and reducing tomorrow’s starting friction.', completionMeaning: 'You made a real starting point for tomorrow. That is one completed preparation rep.' };
    case 'connection':
      return { attribute: 'socialAbility', purpose: 'Practise intentional communication and meaningful connection.', completionMeaning: 'You took a real connection step. One conversation is practice, not a measure of popularity.' };
    case 'three':
    default:
      return { attribute: 'discipline', purpose: 'Practise directing effort across more than one part of life.', completionMeaning: 'You recorded wins in three different lanes. This is evidence of deliberate follow-through, not proof that every lane is balanced.' };
  }
}

export function futureSelfOpportunityCost(
  laneCounts: Record<string, number>,
  evidenceDays: number,
): { headline: string; detail: string; confidence: 'early' | 'forming' | 'strong' } {
  const entries = Object.entries(laneCounts).filter(([, count]) => Number.isFinite(count) && count >= 0);
  if (evidenceDays < 3 || !entries.length) {
    return {
      headline: 'Your wider-life reading is still forming.',
      detail: 'Record at least three sealed days before Life Pulse starts comparing where your completed actions are concentrated. Unrecorded time is not treated as neglect.',
      confidence: 'early',
    };
  }
  const sorted = [...entries].sort((a, b) => b[1] - a[1]);
  const [strongest, strongestCount] = sorted[0];
  const [quietest, quietestCount] = sorted[sorted.length - 1];
  const confidence = evidenceDays >= 14 ? 'strong' : 'forming';
  if (strongestCount === 0) {
    return { headline: 'There is not enough completed-lane evidence yet.', detail: 'That does not mean you did nothing. It means Life Pulse cannot yet compare recorded activity.', confidence };
  }
  if (strongest === quietest || strongestCount - quietestCount < 2) {
    return { headline: 'Your recorded activity is spread across more than one lane.', detail: 'Keep choosing the areas that matter to you. This is a description of recorded actions, not a verdict on your life.', confidence };
  }
  return {
    headline: `${strongest} is carrying more of your recorded activity.`,
    detail: `${quietest} has fewer completed actions in this window. If that area matters to you, consider what may be getting crowded out. The records do not prove it was neglected or that something bad happened.`,
    confidence,
  };
}
