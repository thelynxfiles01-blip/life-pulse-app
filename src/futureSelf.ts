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
  /** User-defined destination; current development is calculated from outcomes. */
  idealTarget: number;
  /** Legacy fields remain for safe migration, but are no longer used for current ratings. */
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
  source: 'mission' | 'challenge' | 'environment';
  description: string;
  area: string;
  date: string;
  recordedAt: string;
  xpAwarded: number;
  verified: true;
};

export type FutureSelfOutcomeRecord = {
  id: string;
  text: string;
  attribute: FutureSelfAttributeId;
  area: string;
  priority: 'low' | 'medium' | 'high';
  outcome: 'did' | 'missed';
  date: string;
  recordedAt: string;
  source: 'mission' | 'challenge' | 'environment';
};

export type FutureSelfState = {
  profile: FutureSelfProfile;
  evidence: FutureSelfEvidence[];
  outcomes: FutureSelfOutcomeRecord[];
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
  developmentScore: number;
  stageIndex: number;
  stageLabel: string;
  stageDescription: string;
  nextStep: string;
  confidence: 'none' | 'early' | 'forming' | 'strong';
  completedPractice: number;
  missedCommitments: number;
  activeDays: number;
  laneCount: number;
  breadthDays: number;
  stagesToTarget: number;
  repeatedMissPattern: string | null;
  repeatedMissCount: number;
  idealTarget: number;
};

const isAttributeId = (value: unknown): value is FutureSelfAttributeId =>
  CHARACTER_ATTRIBUTES.some(item => item.id === value);

const clampPercent = (value: unknown, fallback = 30) =>
  typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.min(100, Math.round(value)))
    : fallback;

const defaultAttribute = (): FutureSelfAttributeProfile => ({
  idealVision: '',
  idealTarget: 100,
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
    outcomes: [],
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
      idealTarget: clampPercent(field.idealTarget, 100),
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
        || (item.source !== 'mission' && item.source !== 'challenge' && item.source !== 'environment')
        || typeof item.description !== 'string' || typeof item.area !== 'string'
        || !validDate(item.date) || typeof item.recordedAt !== 'string'
        || item.verified !== true) return [];
      return [{
        id: item.id.slice(0, 180),
        attribute: item.attribute,
        source: item.id.startsWith('environment:') ? 'environment' : item.source,
        description: item.description.slice(0, 240),
        area: item.area.slice(0, 40),
        date: item.date,
        recordedAt: item.recordedAt,
        xpAwarded: Math.max(0, Math.min(30, Math.round(Number(item.xpAwarded) || 0))),
        verified: true as const,
      }];
    }).slice(-1500)
    : [];
  const rawOutcomes = Array.isArray(input.outcomes) ? input.outcomes : [];
  const outcomes: FutureSelfOutcomeRecord[] = rawOutcomes.flatMap((candidate): FutureSelfOutcomeRecord[] => {
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) return [];
    const item = candidate as Record<string, unknown>;
    if (typeof item.id !== 'string' || !isAttributeId(item.attribute) || typeof item.text !== 'string'
      || typeof item.area !== 'string' || (item.outcome !== 'did' && item.outcome !== 'missed')
      || !validDate(item.date) || typeof item.recordedAt !== 'string') return [];
    return [{
      id: item.id.slice(0, 180), text: item.text.slice(0, 240), attribute: item.attribute,
      area: item.area.slice(0, 40),
      priority: item.priority === 'high' || item.priority === 'low' ? item.priority : 'medium',
      outcome: item.outcome, date: item.date, recordedAt: item.recordedAt,
      source: item.source === 'challenge' ? 'challenge' : item.source === 'environment' || item.id.startsWith('environment:') ? 'environment' : 'mission',
    }];
  }).slice(-5000);
  // Migrate older completed-only evidence into the durable outcome ledger.
  for (const item of evidence) {
    if (!outcomes.some(outcome => outcome.id === item.id)) outcomes.push({
      id: item.id, text: item.description, attribute: item.attribute, area: item.area,
      priority: 'medium', outcome: 'did', date: item.date, recordedAt: item.recordedAt, source: item.id.startsWith('environment:') ? 'environment' : item.source,
    });
  }
  const uniqueOutcomes = [...new Map(outcomes.map(item => [item.id, item])).values()].slice(-5000);
  const dailyCommitment = rawCommitment && validDate(rawCommitment.date) && isAttributeId(rawCommitment.attribute)
    && typeof rawCommitment.action === 'string' && rawCommitment.action.trim()
    ? { date: rawCommitment.date, attribute: rawCommitment.attribute, action: rawCommitment.action.slice(0, 240) }
    : null;
  return {
    profile: {
      setupComplete: rawProfile.setupComplete === true && activeAttributes.length === 3 && CHARACTER_ATTRIBUTES.every(item => attributes[item.id].idealVision.trim().length > 0),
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
    outcomes: uniqueOutcomes,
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


export type FutureSelfObservationInput = {
  id: string; text: string; area: string; priority?: 'low' | 'medium' | 'high';
  outcome: 'pending' | 'did' | 'missed'; date: string; recordedAt?: string;
  developmentAttribute?: FutureSelfAttributeId;
};

export type FutureSelfTaskClassification = {
  attribute: FutureSelfAttributeId; confidence: 'clear' | 'likely' | 'lane-only'; explanation: string;
};

const attributeRules: Array<{ attribute: FutureSelfAttributeId; words: string[] }> = [
  { attribute: 'appearance', words: ['workout','exercise','gym','fitness','run','walk','lift','train','groom','skincare','haircut','hygiene','outfit','clothes','posture','nutrition','teeth','appearance','pushup','push-up','swim','cycling','yoga','strength'] },
  { attribute: 'intelligence', words: ['study','learn','course','lesson','read','research','skill','solve','problem solving','code','coding','programming','language','math','analyse','analyze','analysis','textbook','tutorial','concept','knowledge','logic'] },
  { attribute: 'wealth', words: ['earn','income','salary','job','career','client','sales','sell','business','revenue','portfolio','invoice','proposal','pitch','customer','budget','save','saving','debt','financial','finance','freelance','market','offer','prospect','lead','outreach','pricing','price','profit','money','investment','invest','cash flow','commission','product launch'] },
  { attribute: 'socialAbility', words: ['conversation','communicat','speak','talk','call','reach out','network','friend','family','relationship','reconnect','meet','meeting','negotiate','listen','presentation','connect','volunteer','conflict','introduce'] },
  { attribute: 'discipline', words: ['routine','habit','schedule','plan','prepare','organise','organize','clean','tidy','wake','sleep','focus','commit','consisten','finish','follow through','show up','time block','punctual','maintain','return','declutter'] },
];

const laneAttribute: Record<string, FutureSelfAttributeId> = {
  Learning: 'intelligence', Health: 'appearance', Finance: 'wealth',
  Relationships: 'socialAbility', Home: 'discipline', Creativity: 'intelligence', Work: 'wealth',
};

const genericSingleSignals = new Set(['read', 'write', 'create', 'design', 'practice', 'practise', 'call', 'plan', 'prepare', 'work', 'build']);

export function classifyFutureSelfTask(textValue: string, areaValue: string): FutureSelfTaskClassification {
  const text = typeof textValue === 'string' ? textValue.trim().toLowerCase() : '';
  const area = typeof areaValue === 'string' ? areaValue.trim() : '';
  const lane = laneAttribute[area];
  const scored = attributeRules.map(rule => ({
    attribute: rule.attribute,
    hits: rule.words.filter(word => text.includes(word)).length,
  })).filter(item => item.hits > 0).sort((a, b) => b.hits - a.hits);
  if (scored.length) {
    const bestHits = scored[0].hits;
    const best = scored.filter(item => item.hits === bestHits);
    if (best.length > 1) {
      const laneWinner = best.find(item => item.attribute === lane);
      if (laneWinner) return { attribute: laneWinner.attribute, confidence: 'likely', explanation: 'The task wording touches more than one development area; the selected ' + area + ' lane resolves the match.' };
      if (lane) return { attribute: lane, confidence: 'lane-only', explanation: 'The task wording is mixed, so the selected ' + area + ' lane provides the safer provisional match.' };
    }
    const winner = best[0];
    const matchedWords = attributeRules.find(rule => rule.attribute === winner.attribute)?.words.filter(word => text.includes(word)) || [];
    if (bestHits === 1 && lane && lane !== winner.attribute && matchedWords.some(word => genericSingleSignals.has(word))) {
      return { attribute: lane, confidence: 'lane-only', explanation: 'The task wording is broad; the selected ' + area + ' lane gives the more useful provisional match.' };
    }
    const label = CHARACTER_ATTRIBUTES.find(item => item.id === winner.attribute)?.label || 'character development';
    return {
      attribute: winner.attribute,
      confidence: bestHits >= 2 ? 'clear' : 'likely',
      explanation: 'Task wording most strongly points to ' + label + ' development; the selected life lane remains part of the reading.',
    };
  }
  const attribute = lane || 'discipline';
  return {
    attribute,
    confidence: 'lane-only',
    explanation: 'There is not enough specific wording to infer an attribute, so the selected ' + (area || 'life') + ' lane guides this provisional match.',
  };
}
const attributeFocus: Record<FutureSelfAttributeId, string> = {
  appearance: 'personal care, presentation and physical practice',
  intelligence: 'learning, problem-solving and applied skills',
  wealth: 'earning capability and deliberate financial decisions',
  socialAbility: 'communication and meaningful connection',
  discipline: 'following through on realistic commitments across life areas',
};

const currentStageDescriptions: Record<FutureSelfAttributeId, string[]> = {
  appearance: [
    'No completed personal-care or presentation practice is recorded yet.',
    'One first step toward personal care or presentation has been recorded.',
    'You are beginning to repeat practical care routines.',
    'Basic grooming, movement or presentation actions are becoming visible in the record.',
    'Several different care actions have been practised, not just planned.',
    'You are building a repeatable foundation for physical care and presentation.',
    'Your record includes deliberate practice across more than one kind of appearance-related action.',
    'You are applying what you learn about care, movement or presentation in real situations.',
    'Your practice is appearing on more separate days, not only in a single burst.',
    'A clearer routine is forming around the care and presentation you value.',
    'Your recorded habits show more reliable follow-through.',
    'You are adapting your routine when normal days become difficult.',
    'Your practice spans several relevant actions and contexts.',
    'You are returning to care practices after interruptions.',
    'Your record shows deliberate choices without needing every day to be perfect.',
    'Your routines are supported by repeated real-world practice.',
    'Your evidence shows sustained care and presentation habits over time.',
    'You are applying your chosen standards across varied situations.',
    'Your record is approaching the standard described in your ideal blueprint.',
    'Your recorded practice provides strong evidence toward the appearance standard you chose; it is not an attractiveness score.',
  ],
  intelligence: [
    'No completed learning or applied-skill practice is recorded yet.',
    'One first learning or problem-solving action has been recorded.',
    'You are beginning to return to a useful subject or skill.',
    'Early learning repetitions are appearing in the record.',
    'You are doing more than consuming information; some practice is being applied.',
    'A foundation of repeatable study or skill practice is forming.',
    'Your record shows more than one type of learning or problem-solving action.',
    'You are applying knowledge in a practical task, project or explanation.',
    'Your practice is spreading across more separate days.',
    'You are building a working rhythm for learning and application.',
    'Your recorded actions show increasingly reliable learning follow-through.',
    'You are returning to difficult material after friction or interruption.',
    'Your learning is being applied in more than one context.',
    'Your record shows resilience when a lesson or problem becomes difficult.',
    'You are increasingly directing your own learning and problem-solving.',
    'Repeated practice is supporting more independent application.',
    'Your record shows consistent practice across multiple learning periods.',
    'You are applying knowledge and skills across varied real tasks.',
    'Your evidence is approaching the learning and judgement standard in your ideal blueprint.',
    'Your recorded learning and application provide strong evidence toward your chosen standard; this is not an IQ score.',
  ],
  wealth: [
    'No completed earning-skill or financial-development action is recorded yet.',
    'One first step toward financial knowledge or earning capability has been recorded.',
    'You are beginning to repeat practical money or career-development actions.',
    'Early actions around budgeting, saving, offers or commercial skills are appearing.',
    'You are practising a financial or earning skill, not only thinking about it.',
    'A foundation of deliberate financial and commercial practice is forming.',
    'Your record includes more than one type of earning or financial-development action.',
    'You are applying a skill through a proposal, project, budget or real decision.',
    'Your practice is appearing on more separate days.',
    'A workable rhythm around earning skills and financial decisions is forming.',
    'Your recorded actions show more reliable follow-through on money-related priorities.',
    'You are returning to important financial or career actions after friction.',
    'Your practice spans several relevant financial or commercial contexts.',
    'You are adapting your approach when an earning or money task meets resistance.',
    'Your record shows more independent execution of deliberate financial actions.',
    'Repeated commercial or financial practice is becoming more established.',
    'Your record shows sustained action across different financial-development tasks.',
    'You are applying earning and financial skills in varied real situations.',
    'Your evidence is approaching the financial-capability standard in your ideal blueprint.',
    'Your record provides strong evidence toward the financial direction you chose; it does not claim a particular income or net worth.',
  ],
  socialAbility: [
    'No completed communication or connection practice is recorded yet.',
    'One first step toward communication or meaningful connection has been recorded.',
    'You are beginning to practise reaching out or having intentional conversations.',
    'Early communication repetitions are appearing in your record.',
    'You are taking real interaction steps, not only planning to connect.',
    'A foundation of deliberate communication practice is forming.',
    'Your record includes more than one kind of conversation or connection action.',
    'You are applying listening, speaking or relationship skills in real situations.',
    'Your practice is happening on more separate days.',
    'A steadier rhythm of intentional communication is forming.',
    'Your recorded interactions show more reliable follow-through.',
    'You are returning to meaningful communication after awkwardness or interruption.',
    'Your practice spans different people or social contexts.',
    'You are adapting how you communicate when a conversation becomes difficult.',
    'Your record shows more independent initiation and follow-through.',
    'Repeated communication practice is becoming more established.',
    'Your evidence shows sustained connection actions across time.',
    'You are applying communication skills in varied real situations.',
    'Your record is approaching the social-ability standard in your ideal blueprint.',
    'Your recorded communication practice provides strong evidence toward your chosen direction; it is not a popularity score.',
  ],
  discipline: [
    'No completed commitment or follow-through practice is recorded yet.',
    'One first completed commitment has been recorded.',
    'You are beginning to turn intentions into completed actions.',
    'Early follow-through repetitions are appearing in the record.',
    'You are completing more of the realistic actions you choose.',
    'A basic rhythm of keeping commitments is forming.',
    'Your record shows follow-through across more than one day or life lane.',
    'You are applying planning and follow-through in practical situations.',
    'Your practice is spreading across more separate days.',
    'A steadier pattern of realistic commitments is taking shape.',
    'Your record shows more reliable completion of chosen actions.',
    'You are returning to your priorities after interruptions.',
    'You are keeping commitments across multiple life areas on the same days.',
    'Your record shows recovery after missed or difficult commitments.',
    'You are increasingly directing your actions without relying on a perfect routine.',
    'Repeated follow-through is becoming more resilient.',
    'Your records show sustained practice across different weeks and lanes.',
    'You are applying discipline in varied real-life conditions.',
    'Your evidence is approaching the commitment standard in your ideal blueprint.',
    'Your recorded follow-through provides strong evidence toward the disciplined life you described; it is not a judgement of your worth.',
  ],
};

const stageLabels = [
  'Blueprint only','First signal','First practice','Early repetition','Practice taking shape',
  'Building a base','More deliberate reps','Applied practice','Growing capability','A working rhythm',
  'Reliable practice','Stronger follow-through','Wider application','Resilient practice','Independent execution',
  'Advanced practice','High consistency','Sustained capability','Near your chosen standard','Strong evidence toward your ideal',
];

export function recordFutureSelfOutcome(
  currentValue: FutureSelfState,
  entry: Omit<FutureSelfOutcomeRecord, 'source'> & { source?: FutureSelfOutcomeRecord['source'] },
): FutureSelfState {
  const current = normalizeFutureSelfState(currentValue);
  if (!entry.id.trim() || !entry.text.trim()) return current;
  const record: FutureSelfOutcomeRecord = { ...entry, source: entry.source || 'mission', id: entry.id.slice(0, 180), text: entry.text.slice(0, 240), area: entry.area.slice(0, 40) };
  return { ...current, outcomes: [...new Map([...current.outcomes, record].map(item => [item.id, item])).values()].sort((a,b) => a.date.localeCompare(b.date) || a.recordedAt.localeCompare(b.recordedAt)).slice(-5000) };
}

const idealTargetStageLabels = [
  'First defined standard','Simple repeatable standard','Basic foundation','Consistent starter routine','Reliable fundamentals',
  'Intentional practice standard','Growing capability','Applied standard','Independent action','Established personal standard',
  'Reliable under normal pressure','Adaptable capability','Wider application','Resilient execution','Advanced independence',
  'Consistent higher-level practice','Strong capability across contexts','Sustained personal standard','Near your full ideal','Your full chosen ideal',
] as const;

const idealTargetDescriptions: Record<FutureSelfAttributeId, string[]> = {
  appearance: [
    'A realistic first standard for regular personal care.',
    'A simple routine for basic grooming and presentation.',
    'Reliable care of your everyday appearance.',
    'A more intentional approach to clothes, grooming and personal style.',
    'A consistent baseline for care, hygiene and presentation.',
    'A deliberate standard for fitness, posture and physical confidence.',
    'A routine that supports energy, movement and appearance.',
    'A standard that adapts to busy or changing days.',
    'A polished approach across everyday settings.',
    'A strong, sustainable personal presentation standard.',
    'Care habits maintained through pressure and interruptions.',
    'A well-considered approach to physical practice and personal style.',
    'High standards applied in different environments.',
    'A resilient, self-directed care and presentation routine.',
    'Refined personal style and physical-practice choices.',
    'A highly consistent standard without relying on perfect conditions.',
    'A strong standard maintained across different seasons of life.',
    'A deliberate, well-developed personal presentation system.',
    'A near-complete version of the ideal you describe.',
    'Your full chosen standard for appearance, as defined in your blueprint.',
  ],
  intelligence: [
    'A realistic first standard for regular learning.',
    'A simple learning habit you can repeat.',
    'A basic foundation in a subject or useful skill.',
    'A consistent routine for study and deliberate practice.',
    'Reliable knowledge of the fundamentals you choose.',
    'A standard that includes solving problems, not only consuming information.',
    'Growing ability to apply what you learn.',
    'Practical use of knowledge in projects or real tasks.',
    'Increasingly independent learning and judgement.',
    'A strong, sustainable standard for useful knowledge and skill.',
    'Learning habits maintained through difficult material and pressure.',
    'An adaptable approach to new subjects and unfamiliar problems.',
    'Application of knowledge across different contexts.',
    'Resilient problem-solving when easy answers are unavailable.',
    'Advanced independent practice in the skills you choose.',
    'Consistent high-level learning and applied judgement.',
    'Strong capability demonstrated in varied real-world situations.',
    'A sustained personal standard for learning and problem-solving.',
    'A near-complete version of the ideal you describe.',
    'Your full chosen standard for intelligence development, as defined in your blueprint.',
  ],
  wealth: [
    'A realistic first standard for deliberate money decisions.',
    'A simple routine for tracking spending or planning income.',
    'A basic foundation in budgeting and financial awareness.',
    'A consistent habit for saving, planning or developing earning skills.',
    'Reliable control of the everyday financial actions you choose.',
    'A deliberate standard for building commercially useful skills.',
    'Growing ability to create and communicate valuable offers.',
    'Practical application through clients, projects or financial decisions.',
    'Increasingly independent earning and money-management choices.',
    'A strong, sustainable standard for financial capability.',
    'Financial and career habits maintained under pressure.',
    'An adaptable approach to changing work and money conditions.',
    'Earning and financial skills applied across different situations.',
    'Resilient decisions when an offer, client or plan does not work.',
    'Advanced independent execution toward your financial goals.',
    'Consistent high-level commercial and financial practice.',
    'Strong capability applied across varied real-world decisions.',
    'A sustained personal standard for earning and financial judgement.',
    'A near-complete version of the ideal you describe.',
    'Your full chosen financial-capability standard, as defined in your blueprint.',
  ],
  socialAbility: [
    'A realistic first standard for intentional communication.',
    'A simple habit of initiating a meaningful conversation.',
    'A basic foundation in listening and expressing yourself.',
    'A consistent practice of reaching out and staying connected.',
    'Reliable communication in everyday situations.',
    'A deliberate standard for listening, speaking and showing interest.',
    'Growing confidence across different conversations.',
    'Practical communication in work, family and social settings.',
    'Increasingly independent relationship-building and connection.',
    'A strong, sustainable standard for meaningful communication.',
    'Communication maintained through awkwardness or disagreement.',
    'An adaptable approach to different people and contexts.',
    'Connection skills applied across varied relationships.',
    'Resilient communication when conversations become difficult.',
    'Advanced independent relationship and communication practice.',
    'Consistent high-level listening, expression and connection.',
    'Strong social capability across varied real-world situations.',
    'A sustained personal standard for communication and connection.',
    'A near-complete version of the ideal you describe.',
    'Your full chosen social-ability standard, as defined in your blueprint.',
  ],
  discipline: [
    'A realistic first standard for keeping one deliberate commitment.',
    'A simple habit of finishing what you reasonably choose.',
    'A basic foundation for planning and follow-through.',
    'A consistent routine for protecting important actions.',
    'Reliable completion of realistic commitments.',
    'A deliberate standard for returning after a missed or difficult day.',
    'Growing follow-through across more than one life area.',
    'Practical consistency in everyday conditions.',
    'Increasingly independent action without needing perfect motivation.',
    'A strong, sustainable standard for keeping commitments.',
    'Follow-through maintained through pressure and interruptions.',
    'An adaptable routine that changes when circumstances change.',
    'Commitments kept across varied days and life areas.',
    'Resilient execution after setbacks and missed plans.',
    'Advanced self-direction and realistic planning.',
    'Consistent high-level follow-through without relying on streak pressure.',
    'Strong discipline across changing real-world conditions.',
    'A sustained personal standard for deliberate action.',
    'A near-complete version of the ideal you describe.',
    'Your full chosen discipline standard, as defined in your blueprint.',
  ],
};

export function describeFutureSelfTarget(value: number, attribute: FutureSelfAttributeId, idealVision = ''): { label: string; description: string } {
  const target = Math.max(5, Math.min(100, Math.round(value)));
  const dotIndex = Math.max(0, Math.min(19, Math.ceil(target / 5) - 1));
  const label = idealTargetStageLabels[dotIndex];
  const direction = idealVision.trim() || ('Your chosen standard for ' + attributeFocus[attribute]);
  return { label, description: 'IDEAL DOT ' + (dotIndex + 1) + '/20 · ' + label + '. At this target level, your chosen ' + attributeFocus[attribute] + ' standard means: ' + idealTargetDescriptions[attribute][dotIndex] + ' Your personal blueprint is: “' + direction.slice(0, 150) + '”. This slider sets the destination only; the separate current dot is calculated from recorded outcomes.' };
}

function calculateAttributeScore(outcomes: FutureSelfOutcomeRecord[], includeLaneBreadth = false) {
  const records = outcomes.filter(item => item.outcome === 'did' || item.outcome === 'missed');
  const wins = records.filter(item => item.outcome === 'did').length;
  const misses = records.length - wins;
  const missedPatterns = new Map<string, { text: string; count: number }>();
  records.filter(item => item.outcome === 'missed').forEach(item => {
    const key = item.text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
    if (key.length < 5) return;
    const current = missedPatterns.get(key) || { text: item.text, count: 0 };
    current.count += 1;
    missedPatterns.set(key, current);
  });
  const repeatedMiss = [...missedPatterns.values()].filter(item => item.count >= 2).sort((a,b) => b.count - a.count)[0] || null;
  const activeDays = new Set(records.map(item => item.date)).size;
  const laneCount = new Set(records.map(item => item.area)).size;
  const lanesByDay = new Map<string, Set<string>>();
  records.forEach(item => {
    const lanes = lanesByDay.get(item.date) || new Set<string>();
    lanes.add(item.area);
    lanesByDay.set(item.date, lanes);
  });
  const breadthDays = [...lanesByDay.values()].filter(lanes => lanes.size >= 2).length;
  const confidence = records.length === 0 ? 'none' as const : records.length < 3 ? 'early' as const : records.length < 8 || activeDays < 4 ? 'forming' as const : records.length >= 15 && activeDays >= 8 ? 'strong' as const : 'forming' as const;
  if (!wins) return { score: 0, wins, misses, activeDays, laneCount, breadthDays, confidence, stageIndex: 0, repeatedMissPattern: repeatedMiss?.text || null, repeatedMissCount: repeatedMiss?.count || 0 };
  const weight = (item: FutureSelfOutcomeRecord) => item.priority === 'high' ? 1.25 : item.priority === 'low' ? 0.75 : 1;
  const summarize = (items: FutureSelfOutcomeRecord[]) => {
    const perDay = new Map<string, FutureSelfOutcomeRecord[]>();
    items.forEach(item => perDay.set(item.date, [...(perDay.get(item.date) || []), item]));
    let completedUnits = 0;
    let totalUnits = 0;
    perDay.forEach(dayItems => {
      const rawTotal = dayItems.reduce((sum, item) => sum + weight(item), 0);
      const capFactor = rawTotal > 2 ? 2 / rawTotal : 1;
      totalUnits += rawTotal * capFactor;
      completedUnits += dayItems.filter(item => item.outcome === 'did').reduce((sum, item) => sum + weight(item) * capFactor, 0);
    });
    return { completedUnits, totalUnits };
  };
  const dates = [...new Set(records.map(item => item.date))].sort();
  const recentDates = new Set(dates.slice(-14));
  const recent = records.filter(item => recentDates.has(item.date));
  const overallEvidence = summarize(records);
  const recentEvidence = summarize(recent);
  const longRate = overallEvidence.totalUnits ? overallEvidence.completedUnits / overallEvidence.totalUnits : 0;
  const recentRate = recentEvidence.totalUnits ? recentEvidence.completedUnits / recentEvidence.totalUnits : longRate;
  const blendedReliability = longRate * 0.45 + recentRate * 0.55;
  // At most two weighted practice units per attribute/day count toward the rating; task spam cannot manufacture development.
  const practiceDepth = 100 * (1 - Math.exp(-overallEvidence.completedUnits / 24));
  const cadenceFactor = 0.86 + 0.14 * Math.min(1, activeDays / 16);
  // Multi-lane days are a small corroborating signal for Discipline only, never a requirement to cover all seven lanes.
  const laneFactor = includeLaneBreadth ? 0.90 + 0.10 * Math.min(1, breadthDays / 8) : 1;
  const score = Math.max(0, Math.min(100, Math.round(practiceDepth * (0.55 + 0.45 * blendedReliability) * cadenceFactor * laneFactor)));
  return { score, wins, misses, activeDays, laneCount, breadthDays, confidence, stageIndex: Math.min(19, Math.floor(score / 5)), repeatedMissPattern: repeatedMiss?.text || null, repeatedMissCount: repeatedMiss?.count || 0 };
}

export function getFutureSelfAttributeProgress(stateValue: FutureSelfState, observationValues: FutureSelfObservationInput[] = []): FutureSelfAttributeProgress[] {
  const state = normalizeFutureSelfState(stateValue);
  const outcomeMap = new Map<string, FutureSelfOutcomeRecord>();
  state.outcomes.forEach(item => outcomeMap.set(item.id, item.source === 'mission' && !item.id.startsWith('environment:')
    ? { ...item, attribute: classifyFutureSelfTask(item.text, item.area).attribute }
    : item));
  observationValues.filter(item => item.outcome !== 'pending').forEach(item => outcomeMap.set(item.id, {
    id: item.id, text: item.text, attribute: classifyFutureSelfTask(item.text, item.area).attribute,
    area: item.area, priority: item.priority || 'medium', outcome: item.outcome as 'did' | 'missed',
    date: item.date, recordedAt: item.recordedAt || (item.date + 'T12:00:00.000Z'), source: 'mission',
  }));
  const allOutcomes = [...outcomeMap.values()];
  return CHARACTER_ATTRIBUTES.map(definition => {
    const profile = state.profile.attributes[definition.id];
    const relevant = definition.id === 'discipline' ? allOutcomes : allOutcomes.filter(item => item.attribute === definition.id);
    const scored = calculateAttributeScore(relevant, definition.id === 'discipline');
    const evidence = state.evidence.filter(item => {
      const attribute = item.source === 'mission' && !item.id.startsWith('environment:')
        ? classifyFutureSelfTask(item.description, item.area).attribute
        : item.attribute;
      return attribute === definition.id;
    });
    const evidenceXp = evidence.reduce((sum, item) => sum + item.xpAwarded, 0);
    const idealVision = profile.idealVision.trim() || ('Build ' + attributeFocus[definition.id] + ' in a way that is meaningful and sustainable for you.');
    const targetDotIndex = Math.max(0, Math.min(19, Math.ceil(profile.idealTarget / 5) - 1));
    const stagesToTarget = Math.max(0, targetDotIndex - scored.stageIndex);
    let stageDescription: string;
    if (!scored.wins) {
      stageDescription = scored.misses
        ? 'CURRENT DOT 1/20 · ' + currentStageDescriptions[definition.id][0] + ' Your record contains ' + scored.misses + ' missed commitment(s) and no completed practice in this area. Your chosen destination is ideal dot ' + (targetDotIndex + 1) + '/20 (' + profile.idealTarget + '%): “' + idealVision.slice(0, 120) + '”.' + (scored.repeatedMissPattern ? ' Repeated friction detected: “' + scored.repeatedMissPattern.slice(0, 90) + '” (' + scored.repeatedMissCount + ' times).' : '')
        : 'CURRENT DOT 1/20 · ' + currentStageDescriptions[definition.id][0] + ' Your current dot is at the starting point because no completed ' + attributeFocus[definition.id] + ' practice has been recorded yet. Your chosen destination is ideal dot ' + (targetDotIndex + 1) + '/20 (' + profile.idealTarget + '%): “' + idealVision.slice(0, 120) + '”. A real outcome is needed before the current dot moves.';
    } else {
      const hasEarlyEvidence = scored.stageIndex === 0 && scored.wins > 0;
      const currentStageLabel = hasEarlyEvidence ? 'Starting stage' : stageLabels[scored.stageIndex];
      const currentStageCopy = hasEarlyEvidence
        ? 'One completed action is now recorded in this area. This is early evidence; the current dot stays at 1/20 until repeatable practice supports the next stage.'
        : currentStageDescriptions[definition.id][scored.stageIndex];
      stageDescription = 'CURRENT DOT ' + (scored.stageIndex + 1) + '/20 · ' + currentStageLabel + '. ' + currentStageCopy + ' Your chosen target is IDEAL DOT ' + (targetDotIndex + 1) + '/20 (' + profile.idealTarget + '%). ' + (stagesToTarget ? stagesToTarget + ' stage(s) remain toward that target.' : 'Your current evidence has reached the selected target stage.') + ' Recorded evidence: ' + scored.wins + ' completed and ' + scored.misses + ' missed relevant commitments across ' + scored.activeDays + ' active days, ' + scored.breadthDays + ' multi-lane days and ' + scored.laneCount + ' life lanes. Your direction: “' + idealVision.slice(0, 150) + '”.' + (scored.repeatedMissPattern ? ' Repeated friction detected: “' + scored.repeatedMissPattern.slice(0, 90) + '” (' + scored.repeatedMissCount + ' times).' : '');
    }
    const nextStep = scored.score >= 100
      ? 'Your recorded practice has reached the full scale for this model. Keep applying ' + attributeFocus[definition.id] + ' in real situations; human growth is never finished.'
      : 'Next: complete one meaningful ' + attributeFocus[definition.id] + ' action that fits your chosen direction. A saved intention alone will not move the dot.';
    return {
      ...definition, startingAssessment: profile.startingAssessment, currentAssessment: scored.score, assessed: scored.wins + scored.misses > 0,
      idealVision: profile.idealVision, idealTarget: profile.idealTarget, verifiedMissions: evidence.length, evidenceXp,
      lastEvidenceDate: evidence.reduce<string | null>((latest, item) => !latest || item.date > latest ? item.date : latest, null),
      attributeLevel: evidenceXp > 0 ? Math.floor(evidenceXp / 100) + 1 : 0, levelProgress: evidenceXp % 100,
      developmentScore: scored.score, stageIndex: scored.stageIndex, stageLabel: scored.stageIndex === 0 && scored.wins > 0 ? 'Starting stage' : stageLabels[scored.stageIndex],
      stageDescription, nextStep, confidence: scored.confidence, completedPractice: scored.wins, missedCommitments: scored.misses,
      activeDays: scored.activeDays, laneCount: scored.laneCount, breadthDays: scored.breadthDays, stagesToTarget,
      repeatedMissPattern: scored.repeatedMissPattern, repeatedMissCount: scored.repeatedMissCount,
    };
  });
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
  const nextEvidence = [...current.evidence, {
    id: entry.id, attribute: entry.attribute, source: entry.source,
    description: entry.description.slice(0, 240), area: entry.area.slice(0, 40),
    date: entry.date, recordedAt: entry.recordedAt, xpAwarded, verified: true as const,
  }].slice(-1500);
  return recordFutureSelfOutcome({ ...current, evidence: nextEvidence }, {
    id: entry.id, text: entry.description, attribute: entry.attribute, area: entry.area,
    priority: 'medium', outcome: 'did', date: entry.date, recordedAt: entry.recordedAt, source: entry.source,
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
  const outcomes = [...new Map([...remote.outcomes, ...local.outcomes].map(item => [item.id, item])).values()]
    .sort((a, b) => a.date.localeCompare(b.date) || a.recordedAt.localeCompare(b.recordedAt)).slice(-5000);
  const environment = { ...remote.environment };
  for (const area of ['digital', 'physical', 'social', 'routine'] as const) {
    const remoteTimeForItem = Date.parse(remote.environment[area].updatedAt || '') || 0;
    const localTimeForItem = Date.parse(local.environment[area].updatedAt || '') || 0;
    if (localTimeForItem >= remoteTimeForItem) environment[area] = local.environment[area];
  }
  const dailyCommitment = local.dailyCommitment && (!remote.dailyCommitment || local.dailyCommitment.date >= remote.dailyCommitment.date)
    ? local.dailyCommitment
    : remote.dailyCommitment;
  return { profile, evidence, outcomes, environment, dailyCommitment };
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
