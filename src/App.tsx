import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { api } from './lib/api';
import { retainDecisionForCheckout, restoreCheckoutDecision, clearCheckoutDecision, decisionNextMove } from './decisionContinuity';
import { formatPremiumPrice, isPremiumPriceReady, usePremiumPricing } from './premiumPricing';
import { readDecisionTimeBudget, describeDecisionTimeBudget } from './decisionTimeBudget';
import { builtInTimeEvidence } from './decisionEvidence';
import AnalyticsConsentNotice from './AnalyticsConsentNotice';
import { ANALYTICS_CONSENT_EVENT, getAnalyticsVisitorId, trackMetric } from './analytics';
import { calculateContinuity } from './continuity';
import { clearQuickResetHandoff, readQuickResetBrief, readQuickResetDraft } from './quickResetHandoff';
import DailyCheckInHub, { type DailyCheckInMode, type DailyCheckInRecord } from './DailyCheckInHub';
import SealCelebration from './SealCelebration';
import { buildLifeHistoryArchive, recordLifeHistoryDay, summarizeLifeHistory, type LifeHistoryMonth } from './lifeHistory';
import { auth, createAccount, firebaseAuthErrorCode, firebaseAuthErrorMessage, getAuthPersistenceMode, getIdToken, isFirebaseConfigured, resendVerificationEmail, sendResetEmail, signInWithEmail, subscribeAuth } from './lib/auth';
import { mergeCoreSnapshots, saveBeforeSignOut, selectLocalCoreSnapshot } from './coreSync';
import { buildWeeklyStrategy } from './weeklyStrategy';
import { calendarDayNumber, getLocalClockSnapshot, isSealedToday } from './localTime';
import { LIFE_AREAS } from './balanceEvidence';
import { calculateLifeCoverage } from './lifeCoverage';
import {
  adjustWeeklyPlanAllocation,
  createWeeklyPlanAllocations,
  createWeeklyPlanWindow,
  getWeeklyPlanDays,
  isWeeklyPlanActive,
  isWeeklyPlanWindow,
  syncWeeklyPlanAllocationOutcomes,
  type WeeklyPlanWindow,
} from './weeklyPlan';
import { DEFAULT_ROAST_MODE, hasVulnerabilitySignal, lifePulseRecordedLine, normalizeRoastMode, recordedCompletionInsight, type RoastMode } from './personality';
import { CHARACTER_ATTRIBUTES, challengeDevelopment as getChallengeDevelopment, classifyFutureSelfTask, createFutureSelfState, describeFutureSelfTarget, getFutureSelfAttributeProgress, futureSelfOpportunityCost, isFutureSelfState, normalizeFutureSelfState, recordFutureSelfEvidence, recordFutureSelfOutcome, type FutureSelfAttributeId, type FutureSelfState } from './futureSelf';
import { buildDailyPulseCoach, buildDottedTrend, buildPulseLearningProfile, calculatePulseImpact, applyPulseImpact, matchesReplayDay, matchesReplayMission, explainLifeBalance, explainLifeScore, explainStreak, explainXp, readMissionIntent } from './pulseEngine';
import {
  BarChart3,
  CalendarDays,
  Check,
  CheckCircle2,

  Clock3,
  Flame,
  RotateCcw,
  Plus,
  Rocket,
  Share2,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';

// Provider headings and emphasis are displayed as safe React text, not literal Markdown or injected HTML.
function ExpertAdvice({ content }: { content: string }) {
  return <div className="expert-answer-body">{content.split(/\n+/).filter(block => block.trim()).map((block, index) => <p key={index}>{block.split(/\*\*([^*\n]+)\*\*/g).map((part, innerIndex) => innerIndex % 2 === 1 ? <b key={innerIndex}>{part}</b> : part)}</p>)}</div>;
}

type Area = typeof LIFE_AREAS[number];

type Priority = 'low' | 'medium' | 'high';
type Mood = 'energised' | 'focused' | 'calm' | 'stuck';
type Mode =
  | 'PUSH'
  | 'FOCUS'
  | 'RECOVER'
  | 'BALANCE'
  | 'GROW'
  | 'PROTECT'
  | 'RESET'
  | 'STEADY';
type Tab = 'today' | 'journey' | 'premium';
type ReplayOutcomeFilter = 'all' | 'did' | 'missed';
type ReplayTimeFilter = 'all' | 'morning' | 'afternoon' | 'evening' | 'night';
type StrategyIntent = 'Stabilize' | 'Accelerate' | 'Rebalance' | null;
type PremiumLevel = 'free' | 'premium';
type PremiumBillingState = { billingStatus: string; pastDueEndsAt: string | null; accessUntilAt: string | null; riskReviewRequired: boolean; lastPaymentFailedAt: string | null; paymentRetryAttempt: number };
type ResetIntent = 'overloaded' | 'stuck' | 'off-track' | 'balance' | null;

const isResetIntent = (value: string | null): value is Exclude<ResetIntent, null> =>
  value === 'overloaded' || value === 'stuck' || value === 'off-track' || value === 'balance';

type UserProfile = { userId: string; email?: string; name?: string; emailVerified: boolean };
type AIUsageSummary = { daily: { used: number; limit: number; remaining: number; tokens: number; tokenLimit: number; remainingTokens: number }; premiumActive?: boolean };
type AccountFlowStatus = 'idle' | 'authenticating' | 'authenticated' | 'connecting' | 'synced' | 'sync-needed' | 'error';

const syncFailureMessage = (cause: unknown): string => {
  const error = cause as { status?: number; category?: string; message?: string };
  const code = firebaseAuthErrorCode(cause);
  if (code.startsWith('auth/')) return `Firebase could not provide an account token (${code}). ${firebaseAuthErrorMessage(cause)}`;
  if (error.category === 'd1_read_failed') return 'Cloudflare could not read your saved memory from D1. Your local records remain unchanged; retry when the database is available.';
  if (error.category === 'd1_write_failed') return 'Cloudflare could not save your memory to D1. Your local records remain unchanged; retry when the database is available.';
  if (error.category === 'firebase_token_expired') return 'Cloudflare rejected the refreshed Firebase token. Sign out only after saving is confirmed; retry sync or sign in again.';
  if (error.category?.startsWith('firebase_token') || error.category === 'firebase_project_mismatch') return 'Cloudflare rejected the Firebase account token. Your account is still signed in; retry sync or contact support if it continues.';
  if (error.status === 401) return 'Cloudflare rejected the account token (HTTP 401). Your local records remain unchanged; retry sync or sign in again.';
  if (error.status === 403) return 'Cloudflare denied access to account memory (HTTP 403). Your local records remain unchanged; contact support if this is unexpected.';
  if (typeof error.status === 'number' && error.status >= 500) return `Cloudflare could not complete cloud sync (HTTP ${error.status}). Your local records remain unchanged; retry shortly.`;
  if (cause instanceof TypeError) return 'The network could not reach Cloudflare. Your local records remain unchanged; check your connection and retry.';
  return 'Cloud sync failed for an unclassified reason. Your local records remain unchanged; retry sync before signing out.';
};

async function authTokenFor(profile: UserProfile): Promise<string> {
  const token = await getIdToken(profile.userId);
  if (!token) throw new Error('The active Firebase account changed. Please retry this action.');
  return token;
}

type PatternIntelligence = {
  confidence: 'early' | 'forming' | 'strong';
  evidence: number;
  trend: number | null;
  strongestLane: string | null;
  quietestLane: string | null;
  bestMode: string | null;
  bestWeekday: string | null;
  volatility: number | null;
  headline: string;
  nextMove: string;
};
type SharedPulseFeed = { date: string; cards: Array<{ title: string; text: string }>; source: string; generated: boolean };

type TaskOutcome = 'pending' | 'did' | 'missed';

type Task = {
  id: string;
  text: string;
  area: Area;
  priority: Priority;
  done: boolean;
  outcome: TaskOutcome;
  protected?: boolean;
  createdAt?: string;
  completedAt?: string;
  outcomeAt?: string;
  intendedTime?: string;
  timezone?: string;
  localDate?: string;
  localTime?: string;
  developmentAttribute?: FutureSelfAttributeId;
};

type MissionEvidence = {
  id: string;
  text: string;
  area: Area;
  priority: Priority;
  outcome: TaskOutcome;
  createdAt?: string;
  intendedTime?: string;
  completedAt?: string;
  outcomeAt?: string;
  localDate?: string;
  localTime?: string;
  timezone?: string;
  lifePulseDayNumber?: number;
  sealedAt?: string;
  developmentAttribute?: FutureSelfAttributeId;
};

type Day = {
  id: string;
  date: string;
  sealedAt?: string;
  localTime?: string;
  timezone?: string;
  lifePulseDayNumber?: number;
  score: number;
  balance: number;
  scoreDelta: number;
  balanceDelta: number;
  completed: number;
  total: number;
  missed?: number;
  coverage?: number;
  mood: Mood | null;
  mode: Mode;
  areas: string[];
  challengeId: string;
  challengeCompleted: boolean;
  challengeAttribute?: FutureSelfAttributeId;
  reflection: string;
  protectedCount: number;
  /** XP earned from this sealed day under the transparent reward schedule. */
  xpEarned?: number;
  missions?: MissionEvidence[];
};

type Challenge = {
  id: string;
  title: string;
  detail: string;
  area: Area | 'Balance';
  minutes: number;
  date?: string;
  developmentAttribute?: FutureSelfAttributeId;
};

type ChallengeProgress = {
  date: string;
  challengeId: string;
  joined: boolean;
  start: number | null;
  proof: string;
  completed: boolean;
};

type BadgeDefinition = {
  id: string;
  name: string;
  description: string;
  icon: string;
};

type BadgeProgress = BadgeDefinition & {
  value: number;
  target: number;
  unlocked: boolean;
};

type XpLedger = {
  total: number;
  rewardedTaskIds: string[];
  rewardedChallengeKeys: string[];
  sealedDates: string[];
};

const isXpLedger = (value: unknown): value is XpLedger => {
  if (!value || typeof value !== 'object') return false;
  const ledger = value as Partial<XpLedger>;
  return typeof ledger.total === 'number' && Number.isFinite(ledger.total) && ledger.total >= 0 &&
    Array.isArray(ledger.rewardedTaskIds) && ledger.rewardedTaskIds.every(id => typeof id === 'string') &&
    Array.isArray(ledger.rewardedChallengeKeys) && ledger.rewardedChallengeKeys.every(id => typeof id === 'string') &&
    Array.isArray(ledger.sealedDates) && ledger.sealedDates.every(id => typeof id === 'string');
};

const createInitialXpLedger = (history: Day[], tasks: Task[], currentChallengeDone: boolean, currentChallengeId: string): XpLedger => {
  const historyXp = history.reduce((sum, day) => sum + (typeof day.xpEarned === 'number'
    ? day.xpEarned
    : day.score * 2 + day.completed * XP_PER_COMPLETED_MOVE + (day.challengeCompleted ? XP_PER_CHALLENGE_COMPLETION : 0)), 0);
  const currentWins = tasks.filter(isDidTask);
  const rewardedChallengeKeys = history.filter(day => day.challengeCompleted).map(day => `${day.date}:${day.challengeId}`);
  if (currentChallengeDone) rewardedChallengeKeys.push(`${today()}:${currentChallengeId}`);
  return {
    total: historyXp + currentWins.length * XP_PER_COMPLETED_MOVE + (currentChallengeDone ? XP_PER_CHALLENGE_COMPLETION : 0),
    rewardedTaskIds: currentWins.map(task => task.id),
    rewardedChallengeKeys: [...new Set(rewardedChallengeKeys)],
    sealedDates: [...new Set(history.map(day => day.date))],
  };
};

const XP_PER_COMPLETED_MOVE = 15;
const XP_PER_CHALLENGE_COMPLETION = 50;
const XP_PER_SEALED_DAY = 25;
const XP_PER_LEVEL = 500;

const badgeDefinitions: BadgeDefinition[] = [
  { id: 'first-move', name: 'First Move', description: 'Record your first real win.', icon: '✦' },
  { id: 'three-wins', name: 'Three Wins', description: 'Complete three real moves.', icon: '⚡' },
  { id: 'first-seal', name: 'First Seal', description: 'Turn a day into useful evidence.', icon: '◈' },
  { id: 'challenge-win', name: 'Challenge Finisher', description: 'Complete a daily challenge with its required timer or self-check.', icon: '🏁' },
  { id: 'three-seals', name: 'Rhythm Builder', description: 'Seal three real days. They do not need to be consecutive.', icon: '◉' },
  { id: 'balanced-week', name: 'Wide-Life Week', description: 'Record wins across four life areas in your recent sealed days and today.', icon: '✧' },
  { id: 'seven-seals', name: 'Seven Seals', description: 'Seal seven days of your own choosing.', icon: '◆' },
  { id: 'thirty-seals', name: 'Thirty-Day Memory', description: 'Build a record of thirty sealed days.', icon: '★' },
];

const calculateBadgeProgress = (
  history: Day[],
  tasks: Task[],
  challengeDone: boolean,
  challengeArea: Challenge['area']
): BadgeProgress[] => {
  const recordedWins = history.reduce((sum, day) => sum + day.completed, 0) + tasks.filter(isDidTask).length;
  const sealedDays = history.length;
  const challengeWins = history.filter(day => day.challengeCompleted).length + (challengeDone ? 1 : 0);
  const recentLanes = new Set(history.slice(0, 7).flatMap(day => day.areas));
  tasks.filter(isDidTask).forEach(task => recentLanes.add(task.area));
  if (challengeDone && challengeArea !== 'Balance') recentLanes.add(challengeArea);
  const laneCount = recentLanes.size;
  const values: Record<string, { value: number; target: number }> = {
    'first-move': { value: recordedWins, target: 1 },
    'three-wins': { value: recordedWins, target: 3 },
    'first-seal': { value: sealedDays, target: 1 },
    'challenge-win': { value: challengeWins, target: 1 },
    'three-seals': { value: sealedDays, target: 3 },
    'balanced-week': { value: laneCount, target: 4 },
    'seven-seals': { value: sealedDays, target: 7 },
    'thirty-seals': { value: sealedDays, target: 30 },
  };
  return badgeDefinitions.map(badge => {
    const progress = values[badge.id];
    return { ...badge, ...progress, unlocked: progress.value >= progress.target };
  });
};

type SealResult = {
  scoreBefore: number;
  scoreAfter: number;
  scoreDelta: number;
  balanceAfter: number;
  completed: number;
  total: number;
  lanes: string[];
  tomorrow: string;
  xpEarned: number;
  coverage: number;
  firstSeal: boolean;
  localTime: string;
  timezone: string;
  lifePulseDayNumber: number;
};

type LifeState = {
  score: number;
  balance: number;
  totalSeals: number;
  bestScore: number;
  lastSealDate: string | null;
};

const KEY = 'life-pulse-engine-v8';
const LEGACY = 'life-pulse-engine-v7';
const accountSnapshotKey = (userId: string) => `${KEY}-accountSnapshot-${userId}`;
const emptyAccountSnapshot = () => ({
  tasks: [],
  carryoverTasks: [],
  history: [],
  pulseStartedOn: today(),
  lifeHistoryArchive: [],
  dailyCheckIns: [],
  landingProgress: { intent: null, minutes: 15, completedAt: null },
  life: { score: 50, balance: 50, totalSeals: 0, bestScore: 50, lastSealDate: null },
  mood: null,
  roastMode: DEFAULT_ROAST_MODE,
  weekPlan: [],
  weekPlanWindow: null,
  weeklyPlanHistory: [],
  strategyIntent: null,
  selectedScenario: 'Stabilize',
  xpLedger: { total: 0, rewardedTaskIds: [], rewardedChallengeKeys: [], sealedDates: [] },
  earnedBadgeIds: [],
  futureSelf: createFutureSelfState(),
});

const areas: Area[] = [...LIFE_AREAS];
const laneIcons: Record<Area, string> = {
  Learning: '📚',
  Health: '❤️',
  Work: '💼',
  Relationships: '🤝',
  Finance: '💰',
  Home: '🏠',
  Creativity: '💡',
};

const localChallenges: Challenge[] = [
  {
    id: 'focus20',
    title: '20-Minute Focus Sprint',
    detail: 'Work uninterrupted on one meaningful task.',
    area: 'Work',
    minutes: 20,
    developmentAttribute: 'intelligence',
  },
  {
    id: 'three',
    title: 'Three-Lane Check-In',
    detail: 'Create one win in three different life areas.',
    area: 'Balance',
    minutes: 0,
    developmentAttribute: 'discipline',
  },
  {
    id: 'energy',
    title: 'Protect Your Energy',
    detail: 'Take a genuine 15-minute break before another major task.',
    area: 'Health',
    minutes: 15,
    developmentAttribute: 'discipline',
  },
  {
    id: 'tomorrow',
    title: 'One Thing for Tomorrow',
    detail: 'Finish one small action that makes tomorrow easier.',
    area: 'Learning',
    minutes: 0,
    developmentAttribute: 'discipline',
  },
  {
    id: 'connection',
    title: 'Human Connection',
    detail: 'Send one thoughtful message or make one useful call.',
    area: 'Relationships',
    minutes: 0,
    developmentAttribute: 'socialAbility',
  },
];

// Same daily seed and challenge IDs as the legacy API, but no request.
const challengeForLocalDate = (date: string): Challenge =>
  localChallenges[[...date].reduce((sum, char) => sum + char.charCodeAt(0), 0) % localChallenges.length];

const weights = { low: 1, medium: 2, high: 3 };

const uid = () =>
  crypto.randomUUID?.() ?? `1791094225551-${Math.random().toString(16).slice(2)}`;

const seededPick = <T,>(items: T[], seed: number): T =>
  items[Math.abs(seed) % items.length];

const daySeed = () =>
  Number(today().replaceAll('-', '')) || new Date().getDate();

const dailyBrief = (
  history: Day[],
  tasks: Task[],
  completed: number,
  load: number,
  balance: number | null,
  score: number,
  roastMode: RoastMode,
  mood: Mood | null,
  reflection: string,
  premiumActive: boolean
) => {
  const missed = tasks.filter(isMissedTask).length;
  const pending = tasks.filter(isPendingTask).length;
  const recordedLine = lifePulseRecordedLine(roastMode, {
    completed,
    missed,
    pending,
    sealedDays: history.length,
    load,
    vulnerability: hasVulnerabilitySignal(mood, [reflection, ...tasks.map(task => task.text)].join(' ')),
  });
  const lead = tasks.find(task => isPendingTask(task) && task.priority === 'high') ||
    tasks.find(task => isPendingTask(task));
  const completedTasks = tasks.filter(isDidTask);
  const completedLanes = [...new Set(completedTasks.map(task => task.area))];
  const fingerprint = JSON.stringify({
    history: history.slice(0, 3).map(day => [day.date, day.score, day.scoreDelta, day.completed, day.total, day.areas]),
    tasks: tasks.map(task => [task.id, task.outcome, task.text, task.area]),
    balance,
    score,
    roastMode,
    mood,
    reflection,
    premiumActive,
  });
  const completionInsight = recordedCompletionInsight(history, premiumActive);
  const appendCompletionInsight = (detail: string) =>
    completionInsight ? `${detail} ${completionInsight}` : detail;

  if (missed > 0) {
    return {
      title: `${missed} recorded miss${missed === 1 ? '' : 'es'} needs a smaller recovery move.`,
      detail: appendCompletionInsight(`${recordedLine ? `${recordedLine} ` : ''}${tasks.find(isMissedTask)?.text ? `“${tasks.find(isMissedTask)?.text}” is marked missed. ` : ''}${lead ? `Restart with “${lead.text}” in ${lead.area};` : 'Choose one task you still care about;'} make the first step small enough to begin now.`),
      fingerprint,
    };
  }

  if (completed > 0) {
    return {
      title: `${completed} real win${completed === 1 ? '' : 's'}${completedLanes.length ? ` across ${completedLanes.join(' and ')}` : ''}.`,
      detail: appendCompletionInsight(`${recordedLine ? `${recordedLine} ` : ''}Life Score is ${score}. ${pending ? `${pending} move${pending === 1 ? '' : 's'} remain open; ` : ''}${lead ? `the next useful step is “${lead.text}” (${lead.area}).` : 'keep the next move tied to what you already finished.'}`),
      fingerprint,
    };
  }

  if (tasks.length && completed === 0 && load >= 18) {
    return {
      title: `Your recorded plan carries ${load} open-load points.`,
      detail: appendCompletionInsight(`${recordedLine ? `${recordedLine} ` : ''}${lead ? `Start with “${lead.text}” in ${lead.area};` : 'Keep the highest-priority move visible;'} defer adding commitments until one current task is resolved.`),
      fingerprint,
    };
  }

  if (history[0]?.scoreDelta < 0) {
    return {
      title: `Your last sealed day moved Life Score ${history[0].scoreDelta}.`,
      detail: appendCompletionInsight(`${recordedLine ? `${recordedLine} ` : ''}${history[0].completed}/${history[0].total} moves were completed. Start with one smaller action${lead ? `: “${lead.text}”` : ''}; don't turn the recorded change into a claim about why it happened.`),
      fingerprint,
    };
  }

  if (!history.length && !tasks.length) {
    return {
      title: 'Life Pulse is waiting for your first real signal.',
      detail: 'No task outcomes or sealed days are recorded yet. Add one priority that actually matters today; the insight will become more personal as you record what happened.',
      fingerprint,
    };
  }

  if (!history.length) {
    return {
      title: `Your first recorded priority is ${lead?.area || tasks[0].area}.`,
      detail: `${lead ? `“${lead.text}” is marked ${lead.priority} priority. ` : ''}There is not enough sealed history to identify a pattern yet. Record the outcome and seal the day to build a useful baseline.`,
      fingerprint,
    };
  }

  return {
    title: `${history.length} sealed day${history.length === 1 ? '' : 's'} are shaping today's read.`,
    detail: appendCompletionInsight(`${recordedLine ? `${recordedLine} ` : ''}${balance === null
      ? 'There is not enough history for a longer-range reading. Keep recording real outcomes; no quieter area is being guessed.'
      : `Life Balance is ${balance}%: the share of seven life lanes with a completed action recorded in the rolling seven-day window.`} ${lead ? `Your next open move is “${lead.text}” in ${lead.area}.` : 'Add a current priority only if something important is missing from today’s record.'}`,
    ),
    fingerprint,
  };
};

const handoffHeadline = (delta: number, lanes: string[], seed: number) => {
  if (delta >= 3) {
    return seededPick(['Protect what worked.', 'Keep the winning shape.', 'Carry the useful pattern forward.'], seed);
  }
  if (delta < 0) {
    return seededPick(['Make tomorrow lighter.', 'Turn the miss into a better setup.', 'Tomorrow gets a correction, not a punishment.'], seed);
  }
  if (lanes.length < 2) {
    return seededPick(['Widen the next move.', 'Give tomorrow a second lane.', 'Keep the core, widen the life signal.'], seed);
  }
  return seededPick(['Repeat with one deliberate adjustment.', 'Tomorrow can build from this.', 'Keep the signal, refine the shape.'], seed);
};

const localDateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const today = () => localDateKey(new Date());

const clamp = (value: number, min = 0, max = 100) =>
  Math.min(max, Math.max(min, Math.round(value)));

const read = <T,>(key: string, fallback: T): T => {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback;
  } catch {
    return fallback;
  }
};

const write = (key: string, value: unknown) => {
  localStorage.setItem(key, JSON.stringify(value));
};

const haptic = (pattern: number | number[] = 8) => {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Haptics are optional.
  }
};

const playSealHurray = () => {
  let context: AudioContext | null = null;
  try {
    if (!window.AudioContext) return;
    context = new window.AudioContext();
    if (context.state === 'suspended') void context.resume().catch(() => undefined);
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((frequency, index) => {
      const startAt = context!.currentTime + index * 0.095;
      const oscillator = context!.createOscillator();
      const gain = context!.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(frequency, startAt);
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.exponentialRampToValueAtTime(0.055, startAt + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.235);
      oscillator.connect(gain);
      gain.connect(context!.destination);
      oscillator.start(startAt);
      oscillator.stop(startAt + 0.24);
    });
    window.setTimeout(() => { void context?.close().catch(() => undefined); }, 1000);
  } catch {
    void context?.close().catch(() => undefined);
  }
};

const playMissionFlute = () => {
  let context: AudioContext | null = null;
  try {
    if (!window.AudioContext) return;
    context = new window.AudioContext();
    if (context.state === 'suspended') void context.resume().catch(() => undefined);
    const startAt = context.currentTime + 0.008;
    const master = context.createGain();
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2600, startAt);
    master.gain.setValueAtTime(0.0001, startAt);
    master.gain.exponentialRampToValueAtTime(0.035, startAt + 0.035);
    master.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.30);
    filter.connect(master);
    master.connect(context.destination);
    const fundamental = context.createOscillator();
    fundamental.type = 'sine';
    fundamental.frequency.setValueAtTime(698.46, startAt);
    fundamental.frequency.exponentialRampToValueAtTime(880, startAt + 0.14);
    fundamental.frequency.exponentialRampToValueAtTime(783.99, startAt + 0.29);
    fundamental.connect(filter);
    fundamental.start(startAt);
    fundamental.stop(startAt + 0.31);
    const breathTone = context.createOscillator();
    const breathGain = context.createGain();
    breathTone.type = 'sine';
    breathTone.frequency.setValueAtTime(1567.98, startAt);
    breathGain.gain.setValueAtTime(0.0001, startAt);
    breathGain.gain.exponentialRampToValueAtTime(0.005, startAt + 0.045);
    breathGain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.28);
    breathTone.connect(breathGain);
    breathGain.connect(filter);
    breathTone.start(startAt);
    breathTone.stop(startAt + 0.30);
    window.setTimeout(() => { void context?.close().catch(() => undefined); }, 700);
  } catch {
    void context?.close().catch(() => undefined);
  }
};

const normalizeTasks = (raw: unknown): Task[] => {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(item => item && typeof item.text === 'string')
    .map(item => {
      const legacyDone = Boolean(item.done);
      const outcome: TaskOutcome =
        item.outcome === 'did' || item.outcome === 'missed' || item.outcome === 'pending'
          ? item.outcome
          : legacyDone
            ? 'did'
            : 'pending';
      return {
        id: typeof item.id === 'string' ? item.id : uid(),
        text: item.text.trim(),
        area: areas.includes(item.area) ? item.area : 'Work',
        priority:
          item.priority === 'high' || item.priority === 'low'
            ? item.priority
            : 'medium',
        done: outcome === 'did',
        outcome,
        protected: Boolean(item.protected),
        createdAt: typeof item.createdAt === 'string' ? item.createdAt : undefined,
        completedAt:
          typeof item.completedAt === 'string' ? item.completedAt : undefined,
        outcomeAt: typeof item.outcomeAt === 'string' ? item.outcomeAt : undefined,
        intendedTime: typeof item.intendedTime === 'string' && /^\d{2}:\d{2}$/.test(item.intendedTime)
          ? item.intendedTime
          : undefined,
        timezone: typeof item.timezone === 'string' ? item.timezone : undefined,
        localDate: typeof item.localDate === 'string' ? item.localDate : undefined,
        localTime: typeof item.localTime === 'string' ? item.localTime : undefined,
        developmentAttribute: CHARACTER_ATTRIBUTES.find(attribute => attribute.id === item.developmentAttribute)?.id
          || classifyFutureSelfTask(item.text.trim(), areas.includes(item.area) ? item.area : 'Work').attribute,
      };
    });
};

const isPendingTask = (task: Task) => task.outcome === 'pending';
const isDidTask = (task: Task) => task.outcome === 'did';
const isMissedTask = (task: Task) => task.outcome === 'missed';

const getStoredTasks = () => {
  const stored = normalizeTasks(
    read(KEY + '-tasks', read(LEGACY + '-tasks', [] as Task[]))
  );
  const currentDate = today();
  const current: Task[] = [];
  const earlier: Task[] = [];

  for (const task of stored) {
    if (!task.createdAt) {
      // Preserve legacy tasks whose original date cannot be known safely.
      current.push(task);
      continue;
    }
    const created = new Date(task.createdAt);
    if (!Number.isFinite(created.getTime())) {
      current.push(task);
      continue;
    }
    const taskDate = localDateKey(created);
    // Archive only genuinely older dated tasks. A clock/time-zone change must not
    // accidentally turn a future-dated item into an abandoned task.
    if (taskDate < currentDate) earlier.push(task);
    else current.push(task);
  }

  // Dedupe by task ID and keep the saved tray bounded; do not destroy older task records on load.
  const currentIds = new Set(current.map(task => task.id));
  const previous = normalizeTasks(read(KEY + '-carryover', [] as Task[]))
    .filter(task => !currentIds.has(task.id));
  const merged = new Map<string, Task>();
  [...previous, ...earlier].forEach(task => merged.set(task.id, task));
  write(KEY + '-carryover', [...merged.values()].slice(-200));
  write(KEY + '-tasks', current);
  return current;
};

const getStoredCarryoverTasks = () =>
  normalizeTasks(read(KEY + '-carryover', [] as Task[]));

const getStoredHistory = () =>
  read<Day[]>(KEY + '-history', read(LEGACY + '-history', []));

const getStoredState = (history: Day[]): LifeState => {
  const fallbackScore = history[0]?.score ?? 50;
  const fallbackBalance = history[0]?.balance ?? 0;
  return read<LifeState>(KEY + '-state', {
    score: clamp(fallbackScore),
    balance: clamp(fallbackBalance),
    totalSeals: history.length,
    bestScore: history.reduce((best, day) => Math.max(best, day.score), fallbackScore),
    lastSealDate: history[0]?.date ?? null,
  });
};

const recentCompletionRate = (history: Day[]) => {
  const recent = history.slice(0, 7);
  if (!recent.length) return 0;
  const total = recent.reduce((sum, day) => sum + day.total, 0);
  const completed = recent.reduce((sum, day) => sum + day.completed, 0);
  return total ? completed / total : 0;
};

const weeklyLaneCounts = (history: Day[]) => {
  const counts: Record<Area, number> = {
    Learning: 0,
    Health: 0,
    Work: 0,
    Relationships: 0,
    Finance: 0,
    Home: 0,
    Creativity: 0,
  };
  history.slice(0, 7).forEach(day => {
    day.areas.forEach(area => {
      if (area in counts) counts[area as Area] += 1;
    });
  });
  return counts;
};

const currentLoad = (tasks: Task[]) =>
  tasks.reduce((sum, task) => sum + (isPendingTask(task) ? weights[task.priority] : 0), 0);

const dailyImpact = (tasks: Task[], challengeCompleted: boolean, history: Day[]): number =>
  calculatePulseImpact(tasks, challengeCompleted, history);

const reflectionSignal = (text: string) => {
  const value = text.toLowerCase();
  if (/(blocked|couldn't|could not|unable|stuck|overwhelmed|too much|too busy|exhausted|drained)/.test(value)) {
    return 'friction';
  }
  if (/(worked well|went well|easy|momentum|finished early|felt good)/.test(value)) {
    return 'momentum';
  }
  return 'neutral';
};

const modeFor = (
  mood: Mood | null,
  tasks: Task[],
  history: Day[],
  balanceScore: number | null,
  strategyIntent: StrategyIntent = null
): Mode => {
  const open = tasks.filter(isPendingTask).length;
  const done = tasks.filter(isDidTask).length;
  const load = currentLoad(tasks);
  const rate = recentCompletionRate(history);
  const avg = history.length
    ? history.slice(0, 7).reduce((sum, day) => sum + day.score, 0) /
      Math.min(7, history.length)
    : 0;

  if (mood === 'stuck' || reflectionSignal(history[0]?.reflection || '') === 'friction' || (history.length >= 3 && rate < 0.38 && open >= 3)) {
    return 'RECOVER';
  }
  if (load >= 18 || tasks.length > 9) return 'PROTECT';
  if (strategyIntent === 'Rebalance' && history.length >= 3 && balanceScore !== null && balanceScore < 70) return 'BALANCE';
  if (strategyIntent === 'Stabilize' && load >= 8) return 'PROTECT';
  if (strategyIntent === 'Accelerate' && open > 0 && load < 18 && done >= 1) return 'PUSH';
  if (balanceScore !== null && balanceScore < 45 && tasks.length >= 3) return 'BALANCE';
  if (history.length >= 7 && avg >= 74 && done >= 2 && open <= 5) {
    return 'GROW';
  }
  if (mood === 'energised' && open > 0) return 'PUSH';
  if (mood === 'focused' || (done >= 1 && open <= 4)) return 'FOCUS';
  if (history.length >= 3) {
    const last = history[0]?.score ?? 50;
    if (last < avg - 15) return 'RESET';
  }
  return 'STEADY';
};

const engineDecision = (
  mode: Mode,
  tasks: Task[],
  history: Day[],
  balanceScore: number | null
) => {
  const open = tasks.filter(isPendingTask);
  const counts = weeklyLaneCounts(history);
  const protectedTask =
    tasks.find(task => task.protected && isPendingTask(task)) ||
    [...open].sort((a, b) => weights[b.priority] - weights[a.priority])[0];

  const recentRate = Math.round(recentCompletionRate(history) * 100);
  const load = currentLoad(tasks);
  const hasLaneEvidence = history.length >= 3 && areas.some(area => counts[area] > 0);
  const quietLane = hasLaneEvidence
    ? areas.slice().sort((a, b) => counts[a] - counts[b])[0]
    : null;

  const decisions: Record<Mode, { title: string; why: string; action: string }> = {
    PUSH: {
      title: 'Use the charge.',
      why: 'You have usable energy and open work, so the best move is to convert momentum into one meaningful win.',
      action: protectedTask?.text || 'Choose one high-impact task and start.',
    },
    FOCUS: {
      title: 'Protect the tunnel.',
      why: 'You already have enough signal to narrow attention instead of spreading it across every open task.',
      action: protectedTask?.text || 'Pick one priority mission.',
    },
    RECOVER: {
      title: 'Make today smaller.',
      why: history.length >= 3
        ? `Your recent completion rate is ${recentRate}%. Protecting a small win is more useful than creating another heavy plan.`
        : 'Your current state suggests reducing friction before adding more work.',
      action: protectedTask?.text || 'Choose one 15-minute useful win.',
    },
    BALANCE: {
      title: quietLane ? `Wake up ${quietLane}.` : 'Build a wider signal.',
      why: quietLane
        ? `Your recent week has given ${quietLane} less attention than the other lanes. You do not need every lane every day; this one simply should not disappear.`
        : 'There is not enough sealed history to identify a quieter lane. Choose an area that matters to you; Life Pulse will wait for recorded evidence.',
      action: quietLane ? `Touch ${quietLane} with one meaningful action.` : 'Choose one meaningful action in an area you care about.',
    },
    GROW: {
      title: 'Raise the ceiling.',
      why: 'Your recent rhythm is strong enough for a controlled stretch instead of another generic productivity push.',
      action: protectedTask?.text || 'Add one deliberate stretch goal.',
    },
    PROTECT: {
      title: 'Protect the important three.',
      why: `Your current plan carries a load of ${load}. The goal is not to finish everything; it is to protect the moves that matter most.`,
      action: protectedTask?.text || 'Protect your top three priorities.',
    },
    RESET: {
      title: 'Reset the signal.',
      why: 'Recent execution is below your normal rhythm. Lower friction first, then rebuild momentum.',
      action: protectedTask?.text || 'Secure one clear win.',
    },
    STEADY: {
      title: 'Keep the rhythm.',
      why: hasLaneEvidence && balanceScore !== null && balanceScore < 60 && quietLane
        ? `Your execution can stay steady while you gradually wake up ${quietLane}.`
        : 'Nothing needs dramatic optimization right now. Consistency is the win.',
      action: protectedTask?.text || 'Complete one meaningful move.',
    },
  };

  return decisions[mode];
};

const evidenceStage = (history: Day[], pulseStartedOn: string, currentDate: string) => {
  const dayNumber = calendarDayNumber(pulseStartedOn, currentDate);
  const n = history.length;
  if (dayNumber < 7) {
    return {
      label: `DAY ${dayNumber}`,
      title: n ? 'Your rhythm is forming.' : 'Start with your real life.',
      detail: n
        ? `${n} sealed day${n === 1 ? '' : 's'} recorded so far. Life Pulse will only call a pattern when the records support it.`
        : 'Life Pulse is not guessing who you are. Record real outcomes and it will learn from evidence.',
    };
  }
  if (dayNumber < 30) {
    return {
      label: `DAY ${dayNumber}`,
      title: n >= 3 ? 'Your weekly record is taking shape.' : 'More recorded days will sharpen the read.',
      detail: `${n} sealed days are recorded. Calendar time alone does not count as evidence.`,
    };
  }
  if (dayNumber < 90) {
    return {
      label: `DAY ${dayNumber}`,
      title: n >= 7 ? 'Your weekly rhythm is visible.' : 'Your record still has gaps.',
      detail: `${n} actual sealed days are available for comparison; elapsed days without records are not treated as behavior.`,
    };
  }
  return {
    label: `DAY ${dayNumber}`,
    title: n >= 14 ? 'Longer-range evidence is available.' : 'Long-range patterns need more sealed days.',
    detail: `${n} sealed days are retained. Longer elapsed time does not manufacture missing history.`,
  };
};

const buildPatternIntelligence = (history: Day[]): PatternIntelligence => {
  const days = history.slice(0, 30);
  const recent = days.slice(0, 7);
  const previous = days.slice(7, 14);
  const average = (items: Day[]) =>
    items.length
      ? items.reduce((sum, day) => sum + day.score, 0) / items.length
      : null;
  const latestAverage = average(recent);
  const previousAverage = average(previous);
  const trend =
    latestAverage !== null && previousAverage !== null
      ? Math.round(latestAverage - previousAverage)
      : null;

  const counts = weeklyLaneCounts(days);
  const laneEntries = areas
    .map(area => [area, counts[area]] as const)
    .sort((a, b) => b[1] - a[1]);
  const strongestLane = days.length >= 3 && laneEntries[0]?.[1] > 0 ? laneEntries[0][0] : null;
  const quietestEntry = [...laneEntries].sort((a, b) => a[1] - b[1])[0];
  const hasRecordedLaneActivity = laneEntries.some(([, count]) => count > 0);
  const quietestLane = days.length >= 3 && hasRecordedLaneActivity && quietestEntry && quietestEntry[1] < Math.max(1, days.length / 7)
    ? quietestEntry[0]
    : null;

  const modeBuckets: Record<string, { total: number; count: number }> = {};
  days.forEach(day => {
    const bucket = modeBuckets[day.mode] || { total: 0, count: 0 };
    bucket.total += day.scoreDelta;
    bucket.count += 1;
    modeBuckets[day.mode] = bucket;
  });
  const bestModeEntry = Object.entries(modeBuckets)
    .filter(([, value]) => value.count >= 2)
    .sort((a, b) => b[1].total / b[1].count - a[1].total / a[1].count)[0];
  const bestMode = bestModeEntry?.[0] || null;

  const weekdayBuckets: Record<string, { total: number; count: number }> = {};
  days.forEach(day => {
    const weekday = new Date(day.date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long' });
    const bucket = weekdayBuckets[weekday] || { total: 0, count: 0 };
    bucket.total += day.scoreDelta;
    bucket.count += 1;
    weekdayBuckets[weekday] = bucket;
  });
  const bestWeekdayEntry = Object.entries(weekdayBuckets)
    .filter(([, value]) => value.count >= 2)
    .sort((a, b) => b[1].total / b[1].count - a[1].total / a[1].count)[0];
  const bestWeekday = bestWeekdayEntry?.[0] || null;

  const volatility = days.length >= 3
    ? Math.round(days.reduce((sum, day) => sum + Math.abs(day.scoreDelta), 0) / days.length)
    : null;
  const confidence: PatternIntelligence['confidence'] =
    days.length >= 14 ? 'strong' : days.length >= 7 ? 'forming' : 'early';

  let headline = 'Your evidence is still forming.';
  if (trend !== null && trend >= 4) headline = `Your recent signal is up ${trend} points versus the prior window.`;
  else if (trend !== null && trend <= -4) headline = `Your recent signal is down ${Math.abs(trend)} points versus the prior window.`;
  else if (strongestLane) headline = `${strongestLane} is the strongest lane in your recent evidence.`;
  else if (days.length >= 3) headline = 'The Engine sees movement, but not yet a durable pattern.';

  let nextMove = days.length < 7
    ? 'Keep sealing real days. The next useful jump is more evidence, not more settings.'
    : strongestLane && quietestLane && strongestLane !== quietestLane
      ? `Keep ${strongestLane} strong, but give ${quietestLane} one deliberate touch this week.`
      : bestMode
        ? `Repeat the behavior behind your strongest ${bestMode} days before adding more complexity.`
        : 'Repeat what worked on the strongest recent days and let the evidence accumulate.';

  if (trend !== null && trend < -4) {
    nextMove = 'Reduce friction first. Rebuild the smallest repeatable win before trying to accelerate again.';
  }

  return {
    confidence,
    evidence: days.length,
    trend,
    strongestLane,
    quietestLane,
    bestMode,
    bestWeekday,
    volatility,
    headline,
    nextMove,
  };
};

const tomorrowPlan = (
  tasks: Task[],
  history: Day[],
  scoreDelta: number,
  lanes: string[],
  dayTotal = tasks.length,
  sealedReflection = ''
) => {
  const seed = daySeed() + history.length * 29 + Math.max(0, dayTotal) * 7;
  if (!history.length) {
    return seededPick(
      [
        'Start with one clear priority. Tomorrow exists to test what today taught the Engine.',
        'Keep the first move obvious, then let the next result sharpen the recommendation.',
        'Tomorrow should begin from evidence, not another generic routine.',
      ],
      seed
    );
  }
  if (reflectionSignal(sealedReflection) === 'friction') {
    return 'Tomorrow starts smaller because your reflection flagged friction today. Keep the first win easy to reach, then rebuild from there.';
  }
  if (scoreDelta >= 3) {
    return seededPick(
      lanes.length >= 3
        ? [
            'Protect the shape that worked. Keep the priority count manageable and preserve the wider-life wins you made today.',
            'Do not over-correct a good day. Repeat the strongest structure and leave room around it.',
            'Carry the rhythm forward: focused priorities, enough breathing room, and one small stretch only.',
          ]
        : [
            'Keep the winning momentum, then add one small action in a quieter life area.',
            'Repeat the useful core and widen the signal with one different lane.',
            "Tomorrow can build on today's win without turning it into a heavier plan.",
          ],
      seed
    );
  }
  if (scoreDelta <= -2) {
    return seededPick(
      dayTotal > 7
        ? [
            'Tomorrow, start smaller: protect three meaningful moves and move flexible work out of the critical path.',
            'Tomorrow gets fewer critical commitments. Keep the rest visible, but do not make everything urgent.',
          ]
        : [
            'Tomorrow, lower friction before adding more ambition. One reliable win comes first.',
            'Tomorrow, make the first success easier to repeat before asking for more output.',
          ],
      seed
    );
  }
  return seededPick(
    lanes.length < 2
      ? [
          'Tomorrow, keep the core simple and make room for one meaningful win outside your strongest lane.',
          'Tomorrow keeps the main priority, then deliberately touches one quieter part of life.',
        ]
      : [
          'Tomorrow can stay steady. Repeat what worked and change only what clearly did not.',
          'Keep the current rhythm and make one small adjustment instead of rebuilding the whole day.',
        ],
    seed
  );
};

export default function App() {
  const initialHistory = getStoredHistory();
  const firstSealedDate = initialHistory
    .map(day => day.date)
    .filter(date => /^\d{4}-\d{2}-\d{2}$/.test(date))
    .sort()[0];
  const initialChallenge = challengeForLocalDate(today());
  const initialChallengeProgress = read<ChallengeProgress | null>(
    KEY + '-challenge',
    null
  );
  const initialChallengeIsCurrent =
    initialChallengeProgress?.date === today() &&
    initialChallengeProgress?.challengeId === initialChallenge.id;
  const [tasks, setTasks] = useState<Task[]>(getStoredTasks);
  const [carryoverTasks, setCarryoverTasks] = useState<Task[]>(getStoredCarryoverTasks);
  const [history, setHistory] = useState<Day[]>(initialHistory);
  const [clockNow, setClockNow] = useState(() => new Date());
  const [pulseStartedOn, setPulseStartedOn] = useState(() => {
    const saved = read<unknown>(KEY + '-startedOn', null);
    return typeof saved === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(saved)
      ? [saved, firstSealedDate].filter(Boolean).sort()[0] || saved
      : firstSealedDate || today();
  });
  const [lifeHistoryArchive, setLifeHistoryArchive] = useState<LifeHistoryMonth[]>(() => {
    const stored = read<unknown>(KEY + '-lifeHistoryArchive', null);
    return Array.isArray(stored) ? stored as LifeHistoryMonth[] : buildLifeHistoryArchive(initialHistory);
  });
  const [dailyCheckIns, setDailyCheckIns] = useState<DailyCheckInRecord[]>(() => {
    const stored = read<unknown>(KEY + '-daily-checkins-v1', []);
    if (!Array.isArray(stored)) return [];
    return stored.filter((item): item is DailyCheckInRecord => {
      if (!item || typeof item !== 'object') return false;
      const value = item as Partial<DailyCheckInRecord>;
      return typeof value.date === 'string' && typeof value.label === 'string' && ['notice', 'win', 'reset', 'plan'].includes(String(value.mode));
    }).slice(0, 360);
  });
  const [dailyMomentIndex, setDailyMomentIndex] = useState(-1);
  const [life, setLife] = useState<LifeState>(() => getStoredState(initialHistory));
  const [mood, setMood] = useState<Mood | null>(() =>
    read(KEY + '-mood', read(LEGACY + '-mood', null))
  );
  const [roastMode, setRoastMode] = useState<RoastMode>(() =>
    normalizeRoastMode(read<unknown>(KEY + '-roastMode', DEFAULT_ROAST_MODE))
  );
  const [sharedPulseFeed, setSharedPulseFeed] = useState<SharedPulseFeed | null>(null);
  const [tab, setTab] = useState<Tab>(() => {
    const requestedTab = new URLSearchParams(window.location.search).get('tab');
    return requestedTab === 'premium' || requestedTab === 'journey' ? requestedTab : 'today';
  });
  const premiumPricing = usePremiumPricing(tab === 'premium');
  const monthlyPricingReady = isPremiumPriceReady(premiumPricing, 'monthly');
  const annualPricingReady = isPremiumPriceReady(premiumPricing, 'annual');
  const unavailablePriceLabel = premiumPricing.status === 'loading'
    ? 'Checking regional price…'
    : 'Regional price unavailable';
  const monthlyPrice = monthlyPricingReady
    ? formatPremiumPrice(premiumPricing.monthly, premiumPricing.countryCode)
    : unavailablePriceLabel;
  const annualPrice = annualPricingReady
    ? formatPremiumPrice(premiumPricing.annual, premiumPricing.countryCode)
    : unavailablePriceLabel;
  const [replayLaneFilter, setReplayLaneFilter] = useState<Area | 'all'>('all');
  const [replayOutcomeFilter, setReplayOutcomeFilter] = useState<ReplayOutcomeFilter>('all');
  const [replayDateFilter, setReplayDateFilter] = useState('');
  const [replayTimeFilter, setReplayTimeFilter] = useState<ReplayTimeFilter>('all');
  const [replayVisibleCount, setReplayVisibleCount] = useState(7);
  const [futureSelfOpen, setFutureSelfOpen] = useState(() => new URLSearchParams(window.location.search).get('focus') === 'character');
  const [resetIntent] = useState<ResetIntent>(() => {
    const params = new URLSearchParams(window.location.search);
    const intent = params.get('intent');
    return params.get('mode') === 'reset' && isResetIntent(intent) ? intent : null;
  });
  const [resetRequested, setResetRequested] = useState(() => new URLSearchParams(window.location.search).get('mode') === 'reset');
  const [recoveryBrief, setRecoveryBrief] = useState(readQuickResetBrief);
  const [firstUseDismissed, setFirstUseDismissed] = useState(() => read(KEY + '-firstUseDismissed', false));
  const [draft, setDraft] = useState(readQuickResetDraft);
  useEffect(() => { clearQuickResetHandoff(); }, []);
  const [area, setArea] = useState<Area>('Work');
  const [intendedTime, setIntendedTime] = useState('');
  const [selectedLane, setSelectedLane] = useState<Area | null>(null);
  const [priority, setPriority] = useState<Priority>('medium');
  const [reflection, setReflection] = useState('');
  const [toast, setToast] = useState('');
  const [composerNudge, setComposerNudge] = useState('');
  const [composerNudgeStage, setComposerNudgeStage] = useState(0);
  const [lastAddedTaskId, setLastAddedTaskId] = useState<string | null>(null);
  const [addAnimationKey, setAddAnimationKey] = useState(0);
  const [missionAddGlowLevel, setMissionAddGlowLevel] = useState(0);
  const [rewardFlash, setRewardFlash] = useState<{ amount: number; label: string } | null>(null);
  const [badgeCelebration, setBadgeCelebration] = useState<BadgeDefinition[]>([]);
  const [earnedBadgeIds, setEarnedBadgeIds] = useState<string[]>(() => {
    const saved = read<unknown>(KEY + '-badges', null);
    if (Array.isArray(saved)) return saved.filter((id): id is string => typeof id === 'string');
    const initialChallengeDone = initialChallengeIsCurrent && Boolean(initialChallengeProgress?.completed);
    return calculateBadgeProgress(initialHistory, tasks, initialChallengeDone, initialChallenge.area)
      .filter(badge => badge.unlocked)
      .map(badge => badge.id);
  });
  const [expertLoading, setExpertLoading] = useState(false);
  const [expertDraft, setExpertDraft] = useState('');
  const [expertTurns, setExpertTurns] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([]);
  const [decisionReadSource, setDecisionReadSource] = useState<'ai' | 'calculated' | 'local' | null>(null);
  const [decisionRoomDraft, setDecisionRoomDraft] = useState('');
  const [decisionFailure, setDecisionFailure] = useState<{ kind: 'availability' | 'limit' | 'access' | 'quality'; text: string } | null>(null);
  const [aiUnavailable, setAiUnavailable] = useState(false);
  const [keepDecisionAfterCheckout, setKeepDecisionAfterCheckout] = useState(false);
  const [restoredDecision, setRestoredDecision] = useState(false);
  const [optimizationNote, setOptimizationNote] = useState('');
  const [challenge, setChallenge] = useState<Challenge>(initialChallenge);
  const [challengeJoined, setChallengeJoined] = useState(
    () => initialChallengeIsCurrent ? Boolean(initialChallengeProgress?.joined) : false
  );
  const [challengeDone, setChallengeDone] = useState(
    () => initialChallengeIsCurrent ? Boolean(initialChallengeProgress?.completed) : false
  );
  const [xpLedger, setXpLedger] = useState<XpLedger>(() => {
    const saved = read<unknown>(KEY + '-xpLedger', null);
    return isXpLedger(saved)
      ? saved
      : createInitialXpLedger(
          initialHistory,
          tasks,
          initialChallengeIsCurrent && Boolean(initialChallengeProgress?.completed),
          initialChallenge.id
        );
  });
  const [futureSelf, setFutureSelf] = useState<FutureSelfState>(() => normalizeFutureSelfState(read<unknown>(KEY + '-future-self', null)));
  const [selectedCharacterAttribute, setSelectedCharacterAttribute] = useState<FutureSelfAttributeId | 'none'>('none');
  const [typingSparks, setTypingSparks] = useState<Array<{ id: number; glyph: string; character: string; left: number }>>([]);
  const typingSparkCounterRef = useRef(0);
  const [dailyCommitmentDraft, setDailyCommitmentDraft] = useState(() => {
    const saved = normalizeFutureSelfState(read<unknown>(KEY + '-future-self', null));
    return saved.dailyCommitment?.date === today() ? saved.dailyCommitment.action : '';
  });
  const [dailyCommitmentAttribute, setDailyCommitmentAttribute] = useState<FutureSelfAttributeId>(() => {
    const saved = normalizeFutureSelfState(read<unknown>(KEY + '-future-self', null));
    return saved.dailyCommitment?.attribute || saved.profile.activeAttributes[0] || 'discipline';
  });
  const [challengeProof, setChallengeProof] = useState(
    () => initialChallengeIsCurrent ? initialChallengeProgress?.proof || '' : ''
  );
  const [challengeStart, setChallengeStart] = useState<number | null>(() =>
    initialChallengeIsCurrent ? initialChallengeProgress?.start ?? null : null
  );
  const [challengeRemaining, setChallengeRemaining] = useState(0);
  const [pulseShareState, setPulseShareState] = useState('');
  const [visualPulse, setVisualPulse] = useState(0);
  const coverageDonutRef = useRef<HTMLDivElement | null>(null);
  const [coverageDonutVisible, setCoverageDonutVisible] = useState(false);
  const [displayCoverageAngle, setDisplayCoverageAngle] = useState(0);
  const [sealResult, setSealResult] = useState<SealResult | null>(null);
  const [sealCelebration, setSealCelebration] = useState(false);
  const [sealBusy, setSealBusy] = useState(false);
  const [serverSealStatus, setServerSealStatus] = useState<{
    date: string;
    sealed: boolean;
    timezoneChangeBlocked: boolean;
    lastTimezone?: string | null;
    availableAt?: string | null;
  } | null>(null);
  const sealRequestInFlightRef = useRef(false);
  const [weekPlan, setWeekPlan] = useState<string[]>(() => {
    const saved = read<unknown>(KEY + '-weekPlan', []);
    return Array.isArray(saved)
      ? saved.filter((item): item is string => typeof item === 'string' && (item.startsWith('ACTION:') || item.startsWith('EVIDENCE NEEDED:')))
      : [];
  });
  const [weekPlanWindow, setWeekPlanWindow] = useState<WeeklyPlanWindow | null>(() => {
    const saved = read<unknown>(KEY + '-weekPlanWindow', null);
    return isWeeklyPlanWindow(saved) ? saved : null;
  });
  const [weeklyPlanHistory, setWeeklyPlanHistory] = useState<WeeklyPlanWindow[]>(() => {
    const saved = read<unknown>(KEY + '-weeklyPlanHistory', []);
    return Array.isArray(saved)
      ? saved.filter(isWeeklyPlanWindow).slice(0, 30)
      : [];
  });
  const [adjustingPlanDate, setAdjustingPlanDate] = useState<string | null>(null);
  const [planAdjustmentText, setPlanAdjustmentText] = useState('');
  const [strategyIntent, setStrategyIntent] = useState<StrategyIntent>(() =>
    read(KEY + '-strategyIntent', null)
  );
  const [selectedScenario, setSelectedScenario] = useState<'Stabilize' | 'Accelerate' | 'Rebalance'>(() =>
    read(KEY + '-selectedScenario', 'Stabilize')
  );
  const [authUser, setAuthUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const syncAttemptedUserRef = useRef<string | null>(null);
  const syncInFlightRef = useRef<{ userId: string; promise: Promise<boolean> } | null>(null);
  const autoSaveInFlightRef = useRef<Promise<void> | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const signOutInProgressRef = useRef(false);
  const privateStateEpochRef = useRef(0);
  const coreSnapshotRef = useRef<Record<string, unknown>>({});
  const observedAuthUserIdRef = useRef<string | null>(null);
  const [syncReadyUserId, setSyncReadyUserId] = useState<string | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountMode, setAccountMode] = useState<'signin' | 'signup' | 'reset'>('signin');
  const [accountEmail, setAccountEmail] = useState('');
  const [accountPassword, setAccountPassword] = useState('');
  const [accountBusy, setAccountBusy] = useState(false);
  const [accountFlowStatus, setAccountFlowStatus] = useState<AccountFlowStatus>('idle');
  const [accountFlowMessage, setAccountFlowMessage] = useState('');
  const [accountIntent, setAccountIntent] = useState<'sync' | 'checkout' | null>(null);
  const [pendingCheckoutPlan, setPendingCheckoutPlan] = useState<'monthly' | 'annual' | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);
  const [signOutBusy, setSignOutBusy] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [syncErrorMessage, setSyncErrorMessage] = useState('');
  const [premiumLevel, setPremiumLevel] = useState<PremiumLevel>('free');
  const [premiumBilling, setPremiumBilling] = useState<PremiumBillingState>({ billingStatus: 'none', pastDueEndsAt: null, accessUntilAt: null, riskReviewRequired: false, lastPaymentFailedAt: null, paymentRetryAttempt: 0 });
  const [premiumLoading, setPremiumLoading] = useState(true);
  const [checkoutPlan, setCheckoutPlan] = useState<'monthly' | 'annual' | null>(null);
  const checkoutRequestInFlightRef = useRef(false);
  const [portalBusy, setPortalBusy] = useState(false);
  const [aiUsage, setAiUsage] = useState<AIUsageSummary | null>(null);

  useEffect(() => write(KEY + '-tasks', tasks), [tasks]);
  useEffect(() => write(KEY + '-carryover', carryoverTasks), [carryoverTasks]);
  useEffect(() => write(KEY + '-history', history), [history]);
  useEffect(() => write(KEY + '-startedOn', pulseStartedOn), [pulseStartedOn]);
  useEffect(() => write(KEY + '-lifeHistoryArchive', lifeHistoryArchive), [lifeHistoryArchive]);
  useEffect(() => write(KEY + '-daily-checkins-v1', dailyCheckIns.slice(0, 360)), [dailyCheckIns]);
  useEffect(() => {
    write(KEY + '-state', life);
  }, [life]);
  useEffect(() => write(KEY + '-mood', mood), [mood]);
  useEffect(() => write(KEY + '-roastMode', roastMode), [roastMode]);
  useEffect(() => write(KEY + '-strategyIntent', strategyIntent), [strategyIntent]);
  useEffect(() => write(KEY + '-selectedScenario', selectedScenario), [selectedScenario]);
  useEffect(() => write(KEY + '-weekPlan', weekPlan), [weekPlan]);
  useEffect(() => write(KEY + '-weekPlanWindow', weekPlanWindow), [weekPlanWindow]);

  // Give restrained, local-only writing cues after a pause; no AI call is made while typing.
  useEffect(() => {
    const length = draft.trim().length;
    if (!length) {
      setComposerNudgeStage(0);
      return;
    }
    const nextStage = length >= 36 ? 2 : 1;
    if (nextStage <= composerNudgeStage) return;
    const timer = window.setTimeout(() => {
      setComposerNudgeStage(nextStage);
      setComposerNudge(nextStage === 1
        ? 'There it is. Turn that thought into one real move.'
        : 'Make it specific enough that future-you can actually do it.');
    }, 850);
    return () => window.clearTimeout(timer);
  }, [draft, composerNudgeStage]);

  useEffect(() => write(KEY + '-weeklyPlanHistory', weeklyPlanHistory), [weeklyPlanHistory]);
  useEffect(() => {
    setWeekPlanWindow(current => current
      ? syncWeeklyPlanAllocationOutcomes(current, [...tasks, ...carryoverTasks])
      : null);
  }, [tasks, carryoverTasks]);

  useEffect(() => {
    const timer = window.setInterval(() => setClockNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => write(KEY + '-badges', earnedBadgeIds), [earnedBadgeIds]);
  useEffect(() => write(KEY + '-xpLedger', xpLedger), [xpLedger]);
  useEffect(() => write(KEY + '-future-self', futureSelf), [futureSelf]);

  useEffect(() => {
    if (futureSelf.profile.setupComplete && selectedCharacterAttribute === 'none') {
      setSelectedCharacterAttribute(futureSelf.profile.activeAttributes[0] || 'intelligence');
    }
  }, [futureSelf.profile.setupComplete, futureSelf.profile.activeAttributes, selectedCharacterAttribute]);

  useEffect(() => {
    if (!rewardFlash) return;
    const timer = window.setTimeout(() => setRewardFlash(null), 2400);
    return () => window.clearTimeout(timer);
  }, [rewardFlash]);

  useEffect(() => {
    const unsubscribe = subscribeAuth(user => {
      const savedOwner = read<string | null>(KEY + '-accountOwner', null);
      const previousUserId = observedAuthUserIdRef.current;
      const isSigningOut = !user && Boolean(savedOwner || previousUserId);
      const isSwitchingAccounts = Boolean(user && (
        (previousUserId && previousUserId !== user.userId) ||
        (savedOwner && savedOwner !== user.userId)
      ));
      if (isSigningOut || isSwitchingAccounts) {
        privateStateEpochRef.current += 1;
        const departingOwner = previousUserId || savedOwner;
        if (departingOwner) write(accountSnapshotKey(departingOwner), coreSnapshotRef.current);
        const guestSnapshot = read<Record<string, unknown> | null>(KEY + '-guestSnapshot', null);
        const accountSnapshot = user
          ? read<Record<string, unknown> | null>(accountSnapshotKey(user.userId), null)
          : null;
        const nextSnapshot = accountSnapshot || guestSnapshot || emptyAccountSnapshot();
        applyCoreSnapshot(nextSnapshot);
        setReflection('');
        setDraft('');
        setOptimizationNote('');
        setChallengeJoined(false);
        setChallengeDone(false);
        setChallengeProof('');
        setChallengeStart(null);
        localStorage.removeItem(KEY + '-challengeStart');
        localStorage.removeItem(KEY + '-challenge');
        clearCheckoutDecision();
        setExpertTurns([]);
        setExpertLoading(false);
        setDecisionReadSource(null);
        setDecisionFailure(null);
        setAiUnavailable(false);
        setKeepDecisionAfterCheckout(false);
        setRestoredDecision(false);
        setExpertDraft('');
        setDecisionRoomDraft('');
        if (isSigningOut) localStorage.removeItem(KEY + '-accountOwner');
        setAccountEmail(user?.email || '');
        setAccountFlowStatus('idle');
        setAccountFlowMessage('');
        setSyncErrorMessage('');
      }
      observedAuthUserIdRef.current = user?.userId || null;
      setAuthUser(user ? {
        userId: user.userId,
        email: user.email,
        name: user.name,
        emailVerified: user.emailVerified,
      } : null);
      setSyncReadyUserId(current => current === user?.userId ? current : null);
      if (user?.userId !== syncAttemptedUserRef.current) syncAttemptedUserRef.current = null;
      setAuthLoading(false);
    }, error => {
      setAuthLoading(false);
      setToast(firebaseAuthErrorMessage(error));
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!authUser) {
      setServerSealStatus(null);
      return;
    }
    setServerSealStatus(null);
    let active = true;
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    let lastCheck = 0;
    let inFlight = false;
    const refresh = async () => {
      if (document.visibilityState !== 'visible' || inFlight || Date.now() - lastCheck < 5 * 60_000) return;
      lastCheck = Date.now();
      inFlight = true;
      try {
        const token = await authTokenFor(authUser);
        const response = await api.get(`/api/seal/status?timezone=${encodeURIComponent(timezone)}`, token);
        if (active && typeof response.data?.date === 'string') {
          setServerSealStatus({
            date: response.data.date,
            sealed: response.data.sealed === true,
            timezoneChangeBlocked: response.data.timezoneChangeBlocked === true,
            lastTimezone: typeof response.data.lastTimezone === 'string' ? response.data.lastTimezone : null,
            availableAt: typeof response.data.availableAt === 'string' ? response.data.availableAt : null,
          });
        }
      } catch {
        // Preserve the last confirmed status. The seal endpoint is authoritative.
      } finally { inFlight = false; }
    };
    void refresh();
    const timer = window.setInterval(() => { void refresh(); }, 10 * 60_000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [authUser, today()]);

  useEffect(() => {
    if (!authUser) {
      setPremiumLevel('free');
      setPremiumBilling({ billingStatus: 'none', pastDueEndsAt: null, accessUntilAt: null, riskReviewRequired: false, lastPaymentFailedAt: null, paymentRetryAttempt: 0 });
      setPremiumLoading(false);
      return;
    }
    let alive = true;
    void (async () => {
      try {
        const token = await authTokenFor(authUser);
        const response = await api.get('/api/premium/status', token);
        if (!alive) return;
        setPremiumLevel(response.data?.level === 'premium' ? 'premium' : 'free');
        setPremiumBilling({
          billingStatus: String(response.data?.billingStatus || 'none'),
          pastDueEndsAt: typeof response.data?.pastDueEndsAt === 'string' ? response.data.pastDueEndsAt : null,
          accessUntilAt: typeof response.data?.accessUntilAt === 'string' ? response.data.accessUntilAt : null,
          riskReviewRequired: response.data?.riskReviewRequired === true,
          lastPaymentFailedAt: typeof response.data?.lastPaymentFailedAt === 'string' ? response.data.lastPaymentFailedAt : null,
          paymentRetryAttempt: Number(response.data?.paymentRetryAttempt || 0),
        });
      } catch {
        if (alive) { setPremiumLevel('free'); setPremiumBilling({ billingStatus: 'unknown', pastDueEndsAt: null, accessUntilAt: null, riskReviewRequired: false, lastPaymentFailedAt: null, paymentRetryAttempt: 0 }); }
      } finally {
        if (alive) setPremiumLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [authUser]);

  useEffect(() => {
    if (!authUser) return;
    let alive = true;
    let lastCheck = Date.now();
    let inFlight = false;
    const refreshBillingState = async () => {
      if (document.visibilityState !== 'visible' || inFlight || Date.now() - lastCheck < 120_000) return;
      lastCheck = Date.now();
      inFlight = true;
      try {
        const token = await authTokenFor(authUser);
        const response = await api.get('/api/premium/status', token);
        if (!alive) return;
        setPremiumLevel(response.data?.level === 'premium' ? 'premium' : 'free');
        setPremiumBilling({
          billingStatus: String(response.data?.billingStatus || 'none'),
          pastDueEndsAt: typeof response.data?.pastDueEndsAt === 'string' ? response.data.pastDueEndsAt : null,
          accessUntilAt: typeof response.data?.accessUntilAt === 'string' ? response.data.accessUntilAt : null,
          riskReviewRequired: response.data?.riskReviewRequired === true,
          lastPaymentFailedAt: typeof response.data?.lastPaymentFailedAt === 'string' ? response.data.lastPaymentFailedAt : null,
          paymentRetryAttempt: Number(response.data?.paymentRetryAttempt || 0),
        });
      } catch {
        // Keep the last verified UI state; backend authorization still enforces expiry.
      } finally { inFlight = false; }
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') void refreshBillingState();
    };
    window.addEventListener('focus', refreshBillingState);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      alive = false;
      window.removeEventListener('focus', refreshBillingState);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [authUser]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('status') !== 'success' || !authUser) return;
    const restored = restoreCheckoutDecision(authUser.userId);
    if (restored) {
      setDecisionRoomDraft(current => current.trim() ? current : restored);
      setRestoredDecision(true);
      setTab('premium');
    }
    window.history.replaceState({}, document.title, window.location.pathname);
    let alive = true;
    let attempts = 0;
    const refreshEntitlement = async () => {
      attempts += 1;
      try {
        const token = await authTokenFor(authUser);
        const response = await api.get('/api/premium/status', token);
        const level = response.data?.level;
        if (!alive) return;
        setPremiumBilling({
          billingStatus: String(response.data?.billingStatus || 'none'),
          pastDueEndsAt: typeof response.data?.pastDueEndsAt === 'string' ? response.data.pastDueEndsAt : null,
          accessUntilAt: typeof response.data?.accessUntilAt === 'string' ? response.data.accessUntilAt : null,
          riskReviewRequired: response.data?.riskReviewRequired === true,
          lastPaymentFailedAt: typeof response.data?.lastPaymentFailedAt === 'string' ? response.data.lastPaymentFailedAt : null,
          paymentRetryAttempt: Number(response.data?.paymentRetryAttempt || 0),
        });
        if (level === 'premium') {
          setPremiumLevel('premium');
          setToast('Premium is active. Your intelligence layer is now unlocked.');
          return;
        }
      } catch {
        // Keep checking because webhook processing can finish after the redirect.
      }
      if (alive && attempts < 4) {
        window.setTimeout(refreshEntitlement, 2500);
      } else if (alive) {
        setToast('Payment return detected. Access unlocks as soon as the secure payment confirmation reaches Life Pulse.');
      }
    };
    void refreshEntitlement();
    return () => {
      alive = false;
    };
  }, [authUser]);

  const challengeDate = today();
  useEffect(() => {
    const currentChallenge = challengeForLocalDate(challengeDate);
    setChallenge(currentChallenge);
    const stored = read<ChallengeProgress | null>(KEY + '-challenge', null);
    const current = stored?.date === challengeDate && stored.challengeId === currentChallenge.id ? stored : null;
    setChallengeJoined(Boolean(current?.joined));
    setChallengeDone(Boolean(current?.completed));
    setChallengeProof(current?.proof || '');
    setChallengeStart(current?.start ?? null);
    localStorage.removeItem(KEY + '-challengeDone');
    localStorage.removeItem(KEY + '-challengeStart');
  }, [challengeDate]);

  useEffect(() => {
    if (!challengeStart || challengeDone || !challenge.minutes) return;
    const update = () => {
      const elapsed = Math.max(0, Date.now() - challengeStart);
      setChallengeRemaining(
        Math.max(0, challenge.minutes * 60 - Math.floor(elapsed / 1000))
      );
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [challengeStart, challengeDone, challenge.minutes]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const premiumActive = premiumLevel === 'premium';
  const latestLifeMonth = lifeHistoryArchive[0] || null;
  const previousLifeMonth = lifeHistoryArchive[1] || null;
  const latestLifeMonthLabel = latestLifeMonth
    ? new Date(`${latestLifeMonth.month}-01T00:00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
    : '';
  const previousLifeMonthLabel = previousLifeMonth
    ? new Date(`${previousLifeMonth.month}-01T00:00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
    : '';
  const showingCurrentLifeMonth = Boolean(latestLifeMonth && latestLifeMonth.month === new Date().toISOString().slice(0, 7));
  const monthlyLaneSummary = latestLifeMonth
    ? Object.entries(latestLifeMonth.laneCounts || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([lane, count]) => `${lane}: ${count}`).join(', ')
    : '';
  const monthlyModeSummary = latestLifeMonth
    ? Object.entries(latestLifeMonth.modeCounts || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([mode, count]) => `${mode}: ${count}`).join(', ')
    : '';
  const monthlyReviewPrompt = latestLifeMonth
    ? `Review my recorded Life Pulse month (${latestLifeMonth.month}): ${latestLifeMonth.sealedDays} sealed days, ${latestLifeMonth.completedMoves} completed moves from ${latestLifeMonth.plannedMoves} planned, Pulse change ${latestLifeMonth.scoreChange >= 0 ? '+' : ''}${latestLifeMonth.scoreChange}, Balance change ${latestLifeMonth.balanceChange >= 0 ? '+' : ''}${latestLifeMonth.balanceChange}. Most represented recorded lanes: ${monthlyLaneSummary || 'no lane counts recorded'}. Recorded modes: ${monthlyModeSummary || 'no mode counts recorded'}. Previous recorded month: ${previousLifeMonth ? `${previousLifeMonth.month}: ${previousLifeMonth.sealedDays} sealed days, ${previousLifeMonth.completedMoves} completed moves from ${previousLifeMonth.plannedMoves} planned, Pulse ${previousLifeMonth.scoreChange >= 0 ? '+' : ''}${previousLifeMonth.scoreChange}, Balance ${previousLifeMonth.balanceChange >= 0 ? '+' : ''}${previousLifeMonth.balanceChange}` : 'none'}. Use only these records and the history supplied. Identify what to preserve, what to adjust, one thing to protect next month, and one measurable first move. State what the record cannot establish. Do not infer causation from correlation.`
    : '';
  const bringMonthlyReviewToExpert = () => {
    if (!monthlyReviewPrompt) return;
    setDecisionRoomDraft(monthlyReviewPrompt);
    setTab('premium');
  };
  const billingNeedsAttention = premiumBilling.riskReviewRequired ||
    (premiumBilling.billingStatus === 'cancelled' && Boolean(premiumBilling.accessUntilAt && Date.parse(premiumBilling.accessUntilAt) > Date.now())) ||
    premiumBilling.billingStatus === 'past_due' || premiumBilling.billingStatus === 'on_hold' ||
    (premiumBilling.billingStatus === 'active' && Boolean(premiumBilling.lastPaymentFailedAt));

  useEffect(() => {
    const recordCurrentTab = () => {
      if (tab === 'journey') void trackMetric('journey_viewed');
      else if (tab === 'premium') void trackMetric('premium_viewed');
      else if (tab === 'today') void trackMetric('planner_viewed');
    };
    recordCurrentTab();
    window.addEventListener(ANALYTICS_CONSENT_EVENT, recordCurrentTab);
    return () => window.removeEventListener(ANALYTICS_CONSENT_EVENT, recordCurrentTab);
  }, [tab]);

  useEffect(() => {
    if (!authUser) {
      setAiUsage(null);
      return;
    }
    if (tab !== 'premium') return;
    let alive = true;
    void (async () => {
      try {
        const token = await authTokenFor(authUser);
        const response = await api.get('/api/ai/usage', token);
        if (alive) setAiUsage(response.data as AIUsageSummary);
      } catch {
        if (alive) setAiUsage(null);
      }
    })();
    return () => { alive = false; };
  }, [authUser, premiumLevel, tab]);

  // Optional inspiration is local-first. These prompts are not generated from
  // private history and never spend an AI request or a D1 read.
  useEffect(() => {
    if (history.length === 0 || tab !== 'today') return;
    const date = today();
    const dailyCards = [
      [
        { title: 'Find the next signal', text: 'Which small thing would make the next hour feel more deliberate?' },
        { title: 'Keep it human-sized', text: 'A useful reset does not need to solve the whole week. Choose one move you can actually finish.' },
        { title: 'Notice what changed', text: 'Look for one real thing that is different now, then decide what deserves your attention next.' },
      ],
      [
        { title: 'Protect a little time', text: 'Choose one thing to finish before an interruption. Give it a small, realistic time block.' },
        { title: 'Look back without judgment', text: 'Name one past move that helped. What part of it could you repeat today?' },
        { title: 'Make tomorrow lighter', text: 'Put one useful item in place now so the next step takes less effort.' },
      ],
      [
        { title: 'Shrink the starting line', text: 'If a move feels too big, identify the first two minutes of it and start there.' },
        { title: 'Choose a real trade-off', text: 'What can wait today so something important gets your full attention?' },
        { title: 'Notice an earned change', text: 'Check your recorded outcomes. Choose one completed action worth repeating.' },
      ],
      [
        { title: 'A deliberate pause', text: 'Before choosing another move, ask what you need to make the next one sustainable.' },
        { title: 'Keep a promise to yourself', text: 'Choose one specific action that can be finished and recorded today.' },
        { title: 'Make the evidence useful', text: 'Compare a planned action with what actually happened. What would you change next time?' },
      ],
    ];
    const dayNumber = Math.floor(Date.parse(date + 'T00:00:00Z') / 86400000);
    setSharedPulseFeed({ date, cards: dailyCards[dayNumber % dailyCards.length], source: 'built-in', generated: false });
  }, [tab, history.length, challengeDate]);

  const refreshAIUsage = async () => {
    if (!authUser) return;
    try {
      const token = await authTokenFor(authUser);
      const response = await api.get('/api/ai/usage', token);
      setAiUsage(response.data as AIUsageSummary);
    } catch {
      // Usage display is informative; generation limits remain enforced server-side.
    }
  };

  const localTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const clockSnapshot = getLocalClockSnapshot(clockNow, localTimezone);
  const todayTaskLanes = useMemo(
    () => [...new Set(tasks.filter(isDidTask).map(task => task.area))],
    [tasks]
  );
  const todayLanes = useMemo(() => {
    const next = new Set<Area>(todayTaskLanes);
    if (challengeDone && challenge.area !== 'Balance') next.add(challenge.area);
    return [...next];
  }, [todayTaskLanes, challengeDone, challenge.area]);
  const lifeCoverage = useMemo(
    () => calculateLifeCoverage(
      history,
      clockSnapshot.date,
      todayLanes,
      tasks.filter(task => task.protected).map(task => task.area),
    ),
    [history, clockSnapshot.date, todayLanes, tasks],
  );
  // Strategy decisions wait for a minimum history window; the visible Balance starts at 0.
  const measuredBalance = lifeCoverage.evidenceDays >= 3 ? lifeCoverage.percentage : null;
  const pattern = useMemo(() => buildPatternIntelligence(history), [history]);

  useEffect(() => {
    const currentLocalDate = getLocalClockSnapshot(clockNow, localTimezone).date;
    if (futureSelf.dailyCommitment?.date !== currentLocalDate) {
      setDailyCommitmentDraft('');
      setDailyCommitmentAttribute(futureSelf.profile.activeAttributes[0] || 'discipline');
    }
  }, [clockNow, localTimezone, futureSelf.dailyCommitment?.date, futureSelf.profile.activeAttributes]);
  const lifePulseDayNumber = calendarDayNumber(pulseStartedOn, clockSnapshot.date);
  const dailyRoutinePrompt = clockSnapshot.period === 'Morning'
    ? 'Choose your direction.'
    : clockSnapshot.period === 'Afternoon'
      ? 'Check your direction.'
      : clockSnapshot.period === 'Evening'
        ? 'Close the loop.'
        : 'Choose the next useful step.';
  const todayCompleted = tasks.filter(isDidTask).length;
  const todayMissed = tasks.filter(isMissedTask).length;
  const mode = modeFor(mood, tasks, history, measuredBalance, strategyIntent);
  const decision = engineDecision(mode, tasks, history, measuredBalance);
  const stage = evidenceStage(history, pulseStartedOn, clockSnapshot.date);
  const liveDaily = dailyBrief(
    history,
    tasks,
    tasks.filter(isDidTask).length,
    currentLoad(tasks),
    measuredBalance,
    life.score,
    roastMode,
    mood,
    reflection,
    premiumActive,
  );
  const savedDaily = read<{ fingerprint?: string; title?: string; detail?: string } | null>(KEY + '-dailyInsight', null);
  const daily = savedDaily?.fingerprint === liveDaily.fingerprint &&
    typeof savedDaily.title === 'string' && typeof savedDaily.detail === 'string'
    ? savedDaily as { fingerprint: string; title: string; detail: string }
    : liveDaily;
  useEffect(() => {
    if (savedDaily?.fingerprint !== liveDaily.fingerprint) {
      write(KEY + '-dailyInsight', liveDaily);
    }
  }, [liveDaily.fingerprint, liveDaily.title, liveDaily.detail, savedDaily?.fingerprint]);
  const sealedToday = isSealedToday(today(), Boolean(authUser), serverSealStatus, history[0]?.date);
  const sealedRecordForToday = sealedToday && history[0]?.date === clockSnapshot.date ? history[0] : null;
  const displayedTodayLanes = sealedRecordForToday?.areas || todayLanes;
  const displayedTodayCompleted = sealedRecordForToday?.completed ?? todayCompleted;
  const displayedTodayMissed = sealedRecordForToday ? Math.max(0, sealedRecordForToday.total - sealedRecordForToday.completed) : todayMissed;
  const resetRecordedLine = lifePulseRecordedLine(roastMode, {
    completed: displayedTodayCompleted,
    missed: displayedTodayMissed,
    pending: sealedToday ? 0 : tasks.filter(isPendingTask).length,
    sealedDays: history.length,
    load: currentLoad(tasks),
    vulnerability: hasVulnerabilitySignal(mood, [reflection, sealedRecordForToday?.reflection || '', ...tasks.map(task => task.text), ...carryoverTasks.map(task => task.text), ...(sealedRecordForToday?.missions || []).map(mission => mission.text)].join(' ')),
  });
  const timezoneSealBlocked = Boolean(
    authUser && serverSealStatus?.date === today() && serverSealStatus.timezoneChangeBlocked
  );
  // Keep the compact first-day view through the real reward and first seal.
  // A return after an unsealed earlier day still gets the regular planner.
  const isFirstUse = tab === 'today' && !sealedToday && (resetRequested || (!firstUseDismissed && history.length === 0) || (history.length === 0 && tasks.some(task => task.localDate === clockSnapshot.date)));
  useEffect(() => {
    if (tab !== 'today') {
      setCoverageDonutVisible(false);
      return;
    }
    setCoverageDonutVisible(false);
    const element = coverageDonutRef.current;
    if (!element) return;
    if (!('IntersectionObserver' in window)) {
      setCoverageDonutVisible(true);
      return;
    }
    const observer = new IntersectionObserver(entries => {
      setCoverageDonutVisible(Boolean(entries[0]?.isIntersecting));
    }, { threshold: 0.2 });
    observer.observe(element);
    return () => observer.disconnect();
  }, [tab, isFirstUse]);
  const lifeHistorySummary = summarizeLifeHistory(lifeHistoryArchive);
  const pendingOutcomes = tasks.filter(isPendingTask).length;
  const futureSelfObservations = useMemo(() => [
    ...history.flatMap(day => (day.missions || []).map(mission => ({
      id: 'mission:' + mission.id, text: mission.text, area: mission.area, priority: mission.priority,
      outcome: mission.outcome, date: day.date, recordedAt: mission.outcomeAt || mission.completedAt || day.sealedAt || (day.date + 'T12:00:00.000Z'),
      developmentAttribute: mission.developmentAttribute,
    }))),
    ...tasks.map(task => ({
      id: 'mission:' + task.id, text: task.text, area: task.area, priority: task.priority, outcome: task.outcome,
      date: task.localDate || clockSnapshot.date, recordedAt: task.outcomeAt || task.completedAt || task.createdAt || (clockSnapshot.date + 'T12:00:00.000Z'),
      developmentAttribute: task.developmentAttribute,
    })),
  ], [history, tasks, clockSnapshot.date]);
  const futureSelfProgress = useMemo(() => getFutureSelfAttributeProgress(futureSelf, futureSelfObservations), [futureSelf, futureSelfObservations]);
  const futureSelfBlueprintDescriptionCount = CHARACTER_ATTRIBUTES.filter(attribute => futureSelf.profile.attributes[attribute.id].idealVision.trim().length > 0).length;
  const futureSelfBlueprintComplete = futureSelfBlueprintDescriptionCount === CHARACTER_ATTRIBUTES.length;
  const futureSelfXp = futureSelf.evidence.reduce((total, entry) => total + entry.xpAwarded, 0);
  const futureSelfVerifiedMissions = futureSelf.evidence.length;
  const futureSelfOpportunity = useMemo(() => {
    const counts: Record<string, number> = Object.fromEntries(areas.map(area => [area, 0]));
    const start = new Date(`${clockSnapshot.date}T00:00:00.000Z`);
    start.setUTCDate(start.getUTCDate() - 29);
    const firstDate = start.toISOString().slice(0, 10);
    const measuredHistory = history.filter(day => day.date >= firstDate && day.date <= clockSnapshot.date);
    const evidenceDates = new Set(measuredHistory.map(day => day.date));
    measuredHistory.forEach(day => {
      day.areas.forEach(area => { if (area in counts) counts[area] += 1; });
    });
    todayLanes.forEach(area => { if (area in counts) counts[area] += 1; });
    return futureSelfOpportunityCost(counts, evidenceDates.size);
  }, [history, clockSnapshot.date, todayLanes]);
  const todayFutureSelfCommitment = futureSelf.dailyCommitment?.date === clockSnapshot.date ? futureSelf.dailyCommitment : null;
  const pulseLearning = useMemo(() => buildPulseLearningProfile(history), [history]);
  const pulseCoach = useMemo(() => buildDailyPulseCoach(tasks, pulseLearning, {
    roastMode,
    vulnerable: hasVulnerabilitySignal(mood, [reflection, ...tasks.map(task => task.text)].join(' ')),
  }), [tasks, pulseLearning, roastMode, mood, reflection]);
  const todayIntentSummary = [...new Set(tasks.flatMap(task => readMissionIntent(task.text, task.area).tags))].slice(0, 3);
  const lifeScoreReading = explainLifeScore(life.score, history[0] || null);
  const lifeBalanceReading = explainLifeBalance(lifeCoverage.count, lifeCoverage.evidenceDays);
  const scoreTrendPoints = useMemo(
    () => buildDottedTrend(history.slice(0, 14).reverse().map(day => day.score)),
    [history],
  );
  const balanceTrendPoints = useMemo(
    () => buildDottedTrend(history.slice(0, 14).reverse().flatMap(day =>
      typeof day.coverage === 'number' ? [Math.round(day.coverage / 7 * 100)] : []
    )),
    [history],
  );
  const scoreTrendPath = scoreTrendPoints.map(point => `${point.x},${point.y}`).join(' ');
  const balanceTrendPath = balanceTrendPoints.map(point => `${point.x},${point.y}`).join(' ');
  // Open with a genuine lift. Misses, repeated carryover and uncertain patterns
  // belong in the evidence read, not in the greeting.
  const dailyZinger = (displayedTodayCompleted > 0 && displayedTodayMissed === 0 ? resetRecordedLine : '') || (
    displayedTodayCompleted > 0
      ? `${displayedTodayCompleted} real win${displayedTodayCompleted === 1 ? '' : 's'}. You made something happen.`
      : (history[0]?.completed || 0) > 0
        ? `You have ${history[0].completed} completed move${history[0].completed === 1 ? '' : 's'} behind you. That progress is yours.`
        : 'You can begin again from exactly where you are.'
  );
  const dailyReceipt = history.length || todayCompleted || todayMissed
    ? `${lifeCoverage.count}/7 distinct lanes with completed actions across the last seven local dates; ${lifeCoverage.evidenceDays} sealed day${lifeCoverage.evidenceDays === 1 ? '' : 's'} in that window. Today: ${displayedTodayCompleted} completed, ${displayedTodayMissed} missed, ${sealedToday ? 0 : pendingOutcomes} still open.`
    : 'No completed mission or sealed day is recorded yet. Life Pulse will not infer a personal pattern before there is evidence.';
  const dailyOpenLoop = lifeCoverage.evidenceDays < 3
    ? `There are only ${lifeCoverage.evidenceDays} sealed day${lifeCoverage.evidenceDays === 1 ? '' : 's'} in this seven-day window. That is too early to call a pattern. As real days accumulate, one question becomes clearer: what keeps getting protected, and what keeps being pushed aside?`
    : `The lanes without a completed action are unrecorded in this window—not automatically neglected. The unanswered question is whether that gap was chosen or whether a recurring constraint kept shaping the week. Premium can compare the sealed evidence and test what it supports; this free view will not guess.`;
  useEffect(() => {
    if (coverageDonutVisible) {
      setDisplayCoverageAngle(lifeCoverage.percentage * 3.6);
    }
  }, [coverageDonutVisible, lifeCoverage.percentage]);
  const lastSeal = sealedToday ? history[0] || null : null;
  const closeWindow = new Date().getHours() >= 19;
  const todayImpact = applyPulseImpact(life.score, dailyImpact(tasks, challengeDone, history)).scoreDelta;
  const load = currentLoad(tasks);
  const weeklyAverage = history.length
    ? Math.round(
        history.slice(0, 7).reduce((sum, day) => sum + day.score, 0) /
          Math.min(7, history.length)
      )
    : life.score;
  const completionRate = recentCompletionRate(history);
  const recommendedTask =
    tasks.find(task => task.protected && isPendingTask(task)) ||
    [...tasks]
      .filter(isPendingTask)
      .sort((a, b) => weights[b.priority] - weights[a.priority])[0];

  // XP is an event ledger, not a projection from today's task list. Earned
  // rewards survive refreshes and date rollover even when a day is never sealed.
  const xp = xpLedger.total;

  const level = Math.max(1, Math.floor(xp / XP_PER_LEVEL) + 1);
  const levelProgress = ((xp % XP_PER_LEVEL) / XP_PER_LEVEL) * 100;
  const xpReading = explainXp(xp, level, XP_PER_LEVEL - (xp % XP_PER_LEVEL));
  const challengeDevelopmentRead = getChallengeDevelopment(challenge.id);
  const badgeProgress = useMemo(
    () => calculateBadgeProgress(history, tasks, challengeDone && !sealedToday, challenge.area),
    [history, tasks, challengeDone, sealedToday, challenge.area]
  );
  const earnedBadges = earnedBadgeIds
    .map(id => badgeProgress.find(badge => badge.id === id))
    .filter((badge): badge is BadgeProgress => Boolean(badge?.unlocked));
  // Surface the smallest unfinished milestone first, so the next rung feels close and concrete.
  const nextBadgeProgress = badgeProgress
    .filter(badge => !badge.unlocked && !earnedBadgeIds.includes(badge.id))
    .sort((a, b) => (a.target - a.value) - (b.target - b.value) || a.target - b.target)[0] || null;

  useEffect(() => {
    const newlyEarned = badgeProgress.filter(badge => badge.unlocked && !earnedBadgeIds.includes(badge.id));
    if (!newlyEarned.length) return;
    setEarnedBadgeIds(current => [...new Set([...current, ...newlyEarned.map(badge => badge.id)])]);
    setBadgeCelebration(current => [...current, ...newlyEarned.map(({ id, name, description, icon }) => ({ id, name, description, icon }))]);
    setToast(newlyEarned.length === 1
      ? `Badge unlocked: ${newlyEarned[0].name}. You earned this with real progress.`
      : `${newlyEarned.length} badges unlocked. Your progress has reached new milestones.`);
    haptic(20);
  }, [badgeProgress, earnedBadgeIds]);

  const streak = useMemo(() => {
    let count = 0;
    let cursor: Date | null = null;
    for (const day of history) {
      const date = new Date(day.date + 'T00:00:00');
      if (!cursor) {
        count = 1;
        cursor = date;
        continue;
      }
      const expected = new Date(cursor);
      expected.setDate(expected.getDate() - 1);
      if (date.toDateString() === expected.toDateString()) {
        count += 1;
        cursor = date;
      } else {
        break;
      }
    }
    return count;
  }, [history]);
  const streakReading = explainStreak(streak);

  const feedbackText = sealedToday && history[0]
    ? `Sealed today: ${history[0].completed}/${history[0].total} moves honored · Life Score ${history[0].scoreDelta >= 0 ? '+' : ''}${history[0].scoreDelta} · result committed`
    : todayCompleted || todayMissed
      ? `${todayCompleted} did · ${todayMissed} missed honestly · ${pendingOutcomes} still pending · projected ${todayImpact >= 0 ? '+' : ''}${todayImpact} on seal`
      : challengeDone
        ? `Verified challenge win · projected +${todayImpact} on seal · ${todayLanes.length} signal lane${todayLanes.length === 1 ? '' : 's'}`
        : tasks.length
          ? `${tasks.length} move${tasks.length === 1 ? '' : 's'} planned · outcomes are required before close`
          : 'Your Life Score stays with you. Today starts from your current rhythm — it does not reset to zero.';

  const triggerVisualPulse = () => {
    setVisualPulse(value => value + 1);
  };

  const add = () => {
    if (sealedToday) {
      setToast('Today is already sealed. Your current plan is locked; start again tomorrow.');
      return;
    }
    const text = draft.trim();
    if (!text) {
      setToast('Give your next move a name first.');
      return;
    }
    void trackMetric('move_saved');
    if (!tasks.length && !history.length) void trackMetric('first_move_saved');
    if (dailyMomentIndex >= 0) void trackMetric('pulse_to_action');
    const newTaskId = uid();
    const taskClassification = classifyFutureSelfTask(text, area);
    setTasks(current => [
      ...current,
      {
        id: newTaskId,
        text,
        area,
        priority,
        done: false,
        outcome: 'pending',
        protected: false,
        createdAt: new Date().toISOString(),
        intendedTime: intendedTime || undefined,
        timezone: localTimezone,
        localDate: clockSnapshot.date,
        developmentAttribute: taskClassification.attribute,
      },
    ]);
    setLastAddedTaskId(newTaskId);
    setAddAnimationKey(value => value + 1);
    setComposerNudge('Added to today. One real move is no longer floating around in your head.');
    haptic([32, 24, 32]);
    playMissionFlute();
    setMissionAddGlowLevel(current => Math.min(8, current + 1));
    setTypingSparks([]);
    window.setTimeout(() => {
      setLastAddedTaskId(current => current === newTaskId ? null : current);
    }, 1650);
    window.setTimeout(() => {
      setComposerNudge(current => current.startsWith('Added to today.') ? '' : current);
    }, 2600);
    saveDailyCheckIn('plan', 'Saved a move today');
    setDraft('');
    setIntendedTime('');
    setToast('Move added · the flute means the intention is saved. Complete it and record “Did it” to earn XP and give the Pulse Engine real evidence.');
  };

  const bringCarryoverForward = (id: string) => {
    if (sealedToday) {
      setToast('Today is already sealed. This saved move can be brought into tomorrow.');
      return;
    }
    const saved = carryoverTasks.find(task => task.id === id);
    if (!saved) return;
    setTasks(current => [
      ...current,
      {
        ...saved,
        id: uid(),
        createdAt: new Date().toISOString(),
        completedAt: undefined,
        outcomeAt: undefined,
        intendedTime: undefined,
        timezone: localTimezone,
        localDate: clockSnapshot.date,
        localTime: undefined,
        done: false,
        outcome: 'pending',
        protected: false,
      },
    ]);
    setCarryoverTasks(current => current.filter(task => task.id !== id));
    setToast('Saved move added as a fresh commitment. It only counts after a new, honest outcome and day seal.');
    document.getElementById('today-plan')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const removeCarryoverTask = (id: string) => {
    setCarryoverTasks(current => current.filter(task => task.id !== id));
    setToast('Removed from saved earlier moves. Your sealed history and Life Score did not change.');
  };

  const updateXpLedger = (update: (current: XpLedger) => XpLedger): number => {
    const saved = read<unknown>(KEY + '-xpLedger', null);
    const current = isXpLedger(saved) ? saved : xpLedger;
    const next = update(current);
    const earned = next.total - current.total;
    if (next !== current) {
      write(KEY + '-xpLedger', next);
      setXpLedger(next);
    }
    return earned;
  };

  const activeDailyPulseMessage = daily.detail;
  const revealDailyMoment = () => {
    void trackMetric('pulse_revealed');
    setDailyMomentIndex(0);
    haptic([10, 18, 10]);
  };

  const saveDailyCheckIn = (mode: DailyCheckInMode, label: string) => {
    void trackMetric('daily_checkin_saved', { checkInMode: mode });
    const date = today();
    setDailyCheckIns(current => [
      { date, mode, label: label.slice(0, 160) },
      ...current.filter(entry => !(entry.date === date && entry.mode === mode)),
    ].slice(0, 360));
    clearResetRoute();
    haptic(10);
  };

  const markTaskOutcome = (id: string, outcome: 'did' | 'missed') => {
    const task = tasks.find(item => item.id === id);
    if (!task || !isPendingTask(task)) return;

    haptic(outcome === 'did' ? [16, 25, 12] : [9]);
    if (!firstUseDismissed) {
      setFirstUseDismissed(true);
      write(KEY + '-firstUseDismissed', true);
    }
    void trackMetric(outcome === 'did' ? 'move_completed' : 'move_missed');
    if (outcome === 'did' && !todayCompleted && !history.some(day => day.completed > 0)) void trackMetric('first_move_completed');
    const outcomeAt = new Date();
    const outcomeClock = getLocalClockSnapshot(outcomeAt, localTimezone);
    setTasks(current =>
      current.map(item =>
        item.id === id
          ? {
              ...item,
              outcome,
              done: outcome === 'did',
              outcomeAt: outcomeAt.toISOString(),
              completedAt: outcome === 'did' ? outcomeAt.toISOString() : undefined,
              localDate: outcomeClock.date,
              localTime: outcomeClock.time,
              timezone: localTimezone,
            }
          : item
      )
    );
    const developmentAttribute = task.developmentAttribute || classifyFutureSelfTask(task.text, task.area).attribute;
    setFutureSelf(current => recordFutureSelfOutcome(current, {
      id: 'mission:' + task.id, text: task.text, attribute: developmentAttribute, area: task.area,
      priority: task.priority, outcome, date: outcomeClock.date, recordedAt: outcomeAt.toISOString(), source: 'mission',
    }));
    triggerVisualPulse();
    if (outcome === 'did') {
      setFutureSelf(current => recordFutureSelfEvidence(current, {
        id: `mission:${task.id}`,
        attribute: developmentAttribute,
        source: 'mission',
        description: task.text,
        area: task.area,
        date: outcomeClock.date,
        recordedAt: outcomeAt.toISOString(),
        baseXp: task.priority === 'high' ? 20 : task.priority === 'medium' ? 15 : 10,
      }));
      const earned = updateXpLedger(current => current.rewardedTaskIds.includes(task.id)
        ? current
        : { ...current, total: current.total + XP_PER_COMPLETED_MOVE, rewardedTaskIds: [...current.rewardedTaskIds, task.id] });
      if (earned > 0) {
        setRewardFlash({ amount: earned, label: 'REAL MOVE COMPLETE' });
        setToast(`+${earned} XP earned · ${task.text}`);
      } else {
        setToast(`Win recorded · XP for this move was already credited.`);
      }
    } else {
      setRewardFlash(null);
      setToast(`Honest update recorded · no XP deducted. Adjust the next move without carrying guilt.`);
    }
  };

  const deleteTask = (id: string) => {
    const task = tasks.find(item => item.id === id);
    if (!task || !isPendingTask(task)) return;
    if (!window.confirm(`Remove “${task.text}” from today's plan?`)) return;
    haptic(5);
    setTasks(current => current.filter(item => item.id !== id));
    setToast('Unresolved move removed. Recorded outcomes stay locked as evidence.');
  };

  const optimize = () => {
    const open = tasks.filter(isPendingTask);
    if (!open.length) {
      setOptimizationNote('Everything planned is already complete. There is nothing left for the optimizer to rearrange.');
      setToast('You have already cleared today’s open plan.');
      return;
    }

    const selected = [...open]
      .sort((a, b) => weights[b.priority] - weights[a.priority])
      .slice(0, 3)
      .map(task => task.id);

    setTasks(current => {
      const done = current.filter(isDidTask);
      const openCurrent = current.filter(isPendingTask);
      const focus = openCurrent
        .filter(task => selected.includes(task.id))
        .map(task => ({ ...task, protected: true }));
      const flexible = openCurrent
        .filter(task => !selected.includes(task.id))
        .map(task => ({ ...task, protected: false }));
      return [...done, ...focus, ...flexible];
    });

    const focusNames = open
      .filter(task => selected.includes(task.id))
      .map(task => task.text)
      .join(' · ');
    setOptimizationNote(
      open.length <= 3
        ? `Plan already focused. Protected ${open.length} open move${open.length === 1 ? '' : 's'}: ${focusNames}.`
        : `Reordered ${open.length} open tasks. Start with: ${focusNames}. The remaining ${open.length - selected.length} stay available below without becoming urgent.`
    );
    setExpertTurns([]);
    setDecisionFailure(null);
    setDecisionReadSource(null);
    setExpertDraft('');
    setDecisionRoomDraft('');
    document.getElementById('today-plan')?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
    haptic(12);
    setToast(
      open.length <= 3
        ? 'Your plan is already focused; the important moves are now protected.'
        : 'Plan optimized: the highest-value open moves are now first.'
    );
  };

  const actOnRecommendation = () => {
    if (sealedToday) {
      setToast('Today is sealed. Use the Tomorrow Handoff or start again when the next day opens.');
      document.getElementById('daily-handoff')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (!recommendedTask) {
      setDraft(decision.action || 'Choose one meaningful move for today.');
      setComposerNudge('The Engine has suggested a starting point. Edit it until it fits your real day.');
      document.getElementById('today-plan')?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
      setToast('Give the Engine one real move to work with.');
      return;
    }
    haptic(12);
    setTasks(current =>
      current.map(task =>
        task.id === recommendedTask.id ? { ...task, protected: true } : task
      )
    );
    document.getElementById('today-plan')?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
    setToast(`Protected: ${recommendedTask.text}`);
  };

  const askExpert = async (question?: string, scrollToExpert = false) => {
    if (expertLoading) return;
    const asked = ((typeof question === 'string' ? question : '').trim() || 'What should I do next?').slice(0, premiumActive ? 1000 : 500);
    const depth = premiumActive ? 'deep' : 'standard';
    const requestEpoch = privateStateEpochRef.current;
    haptic(10);
    setExpertLoading(true);
    setDecisionFailure(null);
    setRestoredDecision(false);
    setToast(premiumActive ? 'Deep Expert is comparing your decision and available evidence…' : 'Evidence Read is considering your decision…');
    if (scrollToExpert) document.querySelector('.expert-panel')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    try {
      const localEvidence = !premiumActive && expertTurns.length === 0 ? builtInTimeEvidence(asked) : null;
      const requestToken = !localEvidence && authUser ? await authTokenFor(authUser) : null;
      const response = localEvidence
        ? { data: { advice: localEvidence + ' Before committing, mark which tasks have a non-negotiable deadline. If the time does not fit, shorten or defer a flexible task rather than quietly dropping a promise. Choose one first move.', source: 'built-in' }, status: 200 }
        : await api.post(depth === 'deep' ? '/api/expert/deep' : '/api/expert/pulse', {
        question: asked,
        mode: sealedToday && history[0] ? history[0].mode : mode,
        mood: sealedToday && history[0] ? history[0].mood : mood,
        roastMode,
        score: life.score,
        balance: measuredBalance,
        load: sealedToday ? 0 : load,
        completedToday: sealedToday && history[0] ? history[0].completed : todayCompleted,
        todayLanes: sealedToday && history[0] ? history[0].areas : todayLanes,
        reflection: sealedToday && history[0] ? history[0].reflection : reflection,
        strategyIntent,
        selectedScenario,
        depth,
        conversation: expertTurns.slice(-8).map(turn => ({ role: turn.role, content: turn.content.slice(0, 900) })),
        tasks: tasks.slice(0, 14).map(task => ({
          text: task.text.slice(0, 180),
          area: task.area,
          priority: task.priority,
          outcome: task.outcome,
          done: isDidTask(task),
        })),
        recentDays: (premiumActive ? history.slice(0, 30) : []).map((day, index) => ({
          date: day.date,
          ...(index < 5 ? { missions: (day.missions || []).filter(mission => mission.outcome === 'did' || mission.outcome === 'missed').slice(0, 2).map(mission => ({ text: mission.text.slice(0, 110), outcome: mission.outcome, area: mission.area })) } : {}),
          score: day.score,
          scoreDelta: day.scoreDelta,
          completed: day.completed,
          total: day.total,
          mode: day.mode,
          mood: day.mood,
          areas: day.areas,
        })),
      }, requestToken);
      if (requestEpoch !== privateStateEpochRef.current) return;
      const providerAdvice = response.data?.advice;
      if (typeof providerAdvice !== 'string' || !providerAdvice.trim()) throw new Error('The decision service returned no answer.');
      const builtInRead = response.data?.source === 'built-in';
      setDecisionReadSource(builtInRead ? 'calculated' : 'ai');
      setDecisionFailure(null);
      setAiUnavailable(false);
      void trackMetric(premiumActive ? 'deep_expert_used' : 'decision_preview_used');
      const finalAdvice = providerAdvice.trim();
      setExpertTurns(current => [...current, { role: 'user' as const, content: asked }, { role: 'assistant' as const, content: finalAdvice }].slice(-12));
      setExpertDraft('');
      setDecisionRoomDraft('');
      if (!builtInRead) void refreshAIUsage();
      setToast(builtInRead ? 'Life Pulse resolved this using its built-in evidence check.' : premiumActive ? 'Pulse Expert found a deeper read from your evidence.' : 'Evidence Read updated from your live signal.');
    } catch (cause) {
      if (requestEpoch !== privateStateEpochRef.current) return;
      setDecisionReadSource('local');
      if (!premiumActive) void trackMetric('decision_preview_unavailable');
      const failure = cause as { status?: number; message?: string };
      const failureMessage = (failure.message || '').toLowerCase();
      const qualityFailure = failure.status === 422 || failureMessage.includes('calculation did not pass');
      const fallback = qualityFailure
        ? 'Life Pulse withheld an answer because an explicit calculation did not add up. Your original question is preserved. If possible, label each option and give the exact quantities before retrying; no unverified recommendation has been saved.'
        : !premiumActive && !asked.toLowerCase().includes('pattern') && !asked.toLowerCase().includes('score')
        ? 'AI reasoning is temporarily unavailable. Here is a simple decision worksheet you can use meanwhile: name your two options, identify the one constraint neither option can violate, compare the costs of each, and choose a small reversible step to learn more. This is a general method, not an AI recommendation about your question.'
        : asked.toLowerCase().includes('pattern')
        ? premiumActive
          ? history.length >= 3
            ? `${pattern.headline} Next: ${pattern.nextMove}`
            : 'There is not enough history for a reliable pattern yet. Build a few more sealed days and the Engine will compare what actually repeats.'
          : history.length >= 3
            ? `Your current record contains ${history.length} sealed days and ${Math.round(completionRate * 100)}% recent recorded completion. That is the visible signal; why it repeats is still an open question. Deep Expert compares the evidence when available.`
            : 'There is not enough sealed history to call a pattern yet. Keep recording real outcomes; this view will not invent a reveal.'
        : asked.toLowerCase().includes('score')
          ? sealedToday && history[0]
            ? `Life Score is ${history[0].score} after a sealed move of ${history[0].scoreDelta >= 0 ? '+' : ''}${history[0].scoreDelta}. The result carries forward into tomorrow.`
            : todayImpact === 0
              ? `Life Score is ${life.score}. There is no projected movement yet because no explicit outcome has been recorded.`
              : `Life Score is ${life.score}. Today is projected ${todayImpact >= 0 ? '+' : ''}${todayImpact} on seal. Resolve every move before closing.`
          : 'The decision service could not complete a review. While it is unavailable, list each option, its non-negotiable constraint, what you give up, and one reversible step that could clarify the choice. This is a local worksheet, not a paid AI recommendation.';
      // Do not feed a local worksheet back to the provider as a successful AI turn.
      setExpertDraft(asked);
      setDecisionRoomDraft(asked);
      const kind = qualityFailure ? 'quality' : failure.status === 429 || failureMessage.includes('daily ai limit') || failureMessage.includes('monthly ai') ? 'limit' : failure.status === 401 || failure.status === 403 ? 'access' : 'availability';
      setDecisionFailure({ kind, text: fallback });
      if (kind === 'availability') setAiUnavailable(true);
      if (kind === 'quality') {
        void refreshAIUsage();
        setToast('A calculation failed verification. Your decision is preserved, not replaced with an unverified answer.');
      } else if (kind === 'limit') {
        void refreshAIUsage();
        setToast('AI usage limit reached. Your saved plan and local evidence still work; AI access resets or resumes when the configured limit allows.');
      } else if (kind === 'access') {
        setToast('Sign in or confirm active Premium access to use Deep Expert. Your local evidence remains available.');
      } else {
        setToast(premiumActive ? 'Deep Expert is temporarily unavailable; showing your local evidence fallback.' : 'AI is temporarily unavailable; showing your local evidence read instead.');
      }
    } finally {
      if (requestEpoch === privateStateEpochRef.current) setExpertLoading(false);
    }
  };

  const localDecisionBudget = readDecisionTimeBudget(decisionRoomDraft);
  const localDecisionEvidence = localDecisionBudget ? describeDecisionTimeBudget(localDecisionBudget) : builtInTimeEvidence(decisionRoomDraft);
  const selectedExpertMove = premiumActive && (decisionReadSource === 'ai' || decisionReadSource === 'calculated') && !expertLoading && !decisionFailure ? decisionNextMove(expertTurns[expertTurns.length - 1]?.content || '') : null;
  const useExpertMove = () => {
    if (!selectedExpertMove || sealedToday) return;
    if (draft.trim()) { setToast('Your existing draft is safe. Save or clear it before bringing this recommendation into Today.'); return; }
    setDraft(selectedExpertMove);
    setTab('today');
    setToast('Recommendation copied into your editable draft. Choose its life lane, then save only if it fits.');
    requestAnimationFrame(() => document.getElementById('today-plan')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  const startNewDecision = () => {
    if (expertLoading) return;
    setExpertTurns([]); setDecisionFailure(null); setDecisionReadSource(null); setExpertDraft(''); setDecisionRoomDraft(''); setRestoredDecision(false); setKeepDecisionAfterCheckout(false);
    document.getElementById('life-pulse-decision-room-input')?.focus();
  };

  const completeChallenge = () => {
    if (sealedToday) { setToast('This day is sealed. The next challenge unlocks on your next local day.'); return; }
    if (challengeDone) return;

    if (!challengeJoined) {
      const started = challenge.minutes ? Date.now() : null;
      setChallengeJoined(true);
      setChallengeStart(started);
      write(KEY + '-challenge', {
        date: today(),
        challengeId: challenge.id,
        joined: true,
        start: started,
        proof: '',
        completed: false,
      } satisfies ChallengeProgress);
      haptic(16);
      setToast(
        challenge.minutes
          ? `Challenge joined. Your ${challenge.minutes}-minute commitment starts now.`
          : 'Challenge joined. Complete the commitment below, then claim the win.'
      );
      return;
    }

    if (challenge.id === 'three' && todayLanes.length < 3) {
      setToast(`You have ${todayLanes.length}/3 life lanes with completed wins. Finish the third lane before claiming this challenge.`);
      return;
    }

    if (challenge.minutes) {
      if (!challengeStart) {
        setToast('Start the challenge first so the Engine can record the commitment.');
        return;
      }
      if (Date.now() - challengeStart < challenge.minutes * 60 * 1000) {
        setToast('The commitment is still running. Finish the timer before claiming the win.');
        return;
      }
    }

    if (challenge.id !== 'three' && !challengeProof.trim()) {
      setToast('Tell Life Pulse what you actually did. A short self-check is required before the win is recorded.');
      return;
    }

    const completed = {
      date: today(),
      challengeId: challenge.id,
      joined: true,
      start: challengeStart,
      proof: challenge.id === 'three' ? `${todayLanes.length}/3 life lanes completed` : challengeProof.trim(),
      completed: true,
    } satisfies ChallengeProgress;
    setChallengeDone(true);
    const challengeRead = getChallengeDevelopment(challenge.id);
    setFutureSelf(current => recordFutureSelfEvidence(current, {
      id: `challenge:${today()}:${challenge.id}`,
      attribute: challengeRead.attribute,
      source: 'challenge',
      description: challengeProof.trim() || challenge.title,
      area: challenge.area,
      date: today(),
      recordedAt: new Date().toISOString(),
      baseXp: 20,
    }));
    write(KEY + '-challenge', completed);
    localStorage.removeItem(KEY + '-challengeStart');
    setChallengeStart(null);
    setChallengeRemaining(0);
    const challengeKey = `${today()}:${challenge.id}`;
    const earned = updateXpLedger(current => current.rewardedChallengeKeys.includes(challengeKey)
      ? current
      : { ...current, total: current.total + XP_PER_CHALLENGE_COMPLETION, rewardedChallengeKeys: [...current.rewardedChallengeKeys, challengeKey] });
    if (earned > 0) setRewardFlash({ amount: earned, label: 'CHALLENGE COMPLETE' });
    haptic(22);
    setToast(earned > 0
      ? `Challenge complete · +${earned} XP earned. Your verified effort is saved.`
      : 'Challenge complete · this challenge reward was already credited.');
  };

  const clearResetRoute = () => {
    setResetRequested(false);
    setRecoveryBrief(null);
    const params = new URLSearchParams(window.location.search);
    params.delete('mode');
    params.delete('intent');
    const query = params.toString();
    window.history.replaceState({}, document.title, window.location.pathname + (query ? `?${query}` : '') + window.location.hash);
  };

  useEffect(() => {
    // A reset link should not reopen next day if today's record is already sealed.
    if (resetRequested && sealedToday) clearResetRoute();
  }, [resetRequested, sealedToday]);

  const sealDay = async () => {
    if (sealRequestInFlightRef.current || sealBusy) return;
    if (sealedToday) {
      setToast('Today is sealed. You can seal again after your next local calendar day begins.');
      return;
    }
    if (timezoneSealBlocked) {
      setToast('A recent seal used another timezone. Return to that timezone or wait for the server cooldown before sealing again.');
      return;
    }
    if (pendingOutcomes > 0) {
      setToast(`HONEST CLOSE · ${pendingOutcomes} move${pendingOutcomes === 1 ? '' : 's'} still need an outcome. Choose Did it or Didn’t do it for each one.`);
      document.querySelector('.tasks')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (!tasks.length && !challengeDone) {
      setToast('Give today at least one real move or complete the daily challenge with its required self-check before sealing.');
      return;
    }

    sealRequestInFlightRef.current = true;
    setSealBusy(true);
    try {
    const sealBonus = xpLedger.sealedDates.includes(today()) ? 0 : XP_PER_SEALED_DAY;
    const dayXpEarned = todayCompleted * XP_PER_COMPLETED_MOVE + (challengeDone ? XP_PER_CHALLENGE_COMPLETION : 0) + sealBonus;
    const { nextScore, scoreDelta } = applyPulseImpact(life.score, dailyImpact(tasks, challengeDone, history));
    const lanes = [...new Set([
      ...tasks.filter(isDidTask).map(task => task.area),
      ...(challengeDone && challenge.area !== 'Balance' ? [challenge.area] : []),
    ])];
    const previousBalance = calculateLifeCoverage(history, clockSnapshot.date, []).percentage;
    const nextCoverage = calculateLifeCoverage(history, clockSnapshot.date, lanes);
    const nextBalance = nextCoverage.percentage;
    const balanceDelta = nextBalance - previousBalance;
    const sealedAt = new Date().toISOString();
    const dayNumber = calendarDayNumber(pulseStartedOn, clockSnapshot.date);
    let day: Day = {
      id: uid(),
      date: clockSnapshot.date,
      sealedAt,
      localTime: clockSnapshot.time,
      timezone: localTimezone,
      lifePulseDayNumber: dayNumber,
      score: nextScore,
      balance: nextBalance,
      scoreDelta,
      balanceDelta,
      completed: todayCompleted,
      missed: todayMissed,
      total: tasks.length,
      mood,
      mode,
      areas: lanes,
      challengeId: challenge.id,
      challengeCompleted: challengeDone,
      challengeAttribute: challengeDone ? getChallengeDevelopment(challenge.id).attribute : undefined,
      reflection,
      protectedCount: tasks.filter(task => task.protected).length,
      xpEarned: dayXpEarned,
      coverage: nextCoverage.count,
      missions: tasks.map(task => ({
        id: task.id,
        text: task.text,
        area: task.area,
        priority: task.priority,
        outcome: task.outcome,
        createdAt: task.createdAt,
        intendedTime: task.intendedTime,
        completedAt: task.completedAt,
        outcomeAt: task.outcomeAt,
        localDate: task.localDate,
        localTime: task.localTime,
        timezone: task.timezone,
        lifePulseDayNumber: dayNumber,
        sealedAt,
        developmentAttribute: task.developmentAttribute,
      })),
    };

    if (authUser) {
      const token = await authTokenFor(authUser);
      const response = await api.post('/api/seal', {
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        day,
      }, token);
      const serverSeal = response.data?.seal;
      if (!serverSeal || typeof serverSeal.date !== 'string' || typeof serverSeal.sealedAt !== 'string') {
        throw new Error('The server did not confirm the day seal. Your planner is unchanged; try again.');
      }
      day = {
        ...day,
        date: serverSeal.date,
        sealedAt: serverSeal.sealedAt,
        localTime: typeof serverSeal.localTime === 'string' ? serverSeal.localTime : undefined,
        timezone: typeof serverSeal.timezone === 'string' ? serverSeal.timezone : undefined,
        lifePulseDayNumber: typeof serverSeal.lifePulseDayNumber === 'number' ? serverSeal.lifePulseDayNumber : undefined,
        missions: Array.isArray(serverSeal.missions) ? serverSeal.missions as MissionEvidence[] : day.missions,
      };
      setServerSealStatus({ date: day.date, sealed: true, timezoneChangeBlocked: false });
    }

    updateXpLedger(current => current.sealedDates.includes(day.date)
      ? current
      : { ...current, total: current.total + XP_PER_SEALED_DAY, sealedDates: [...current.sealedDates, day.date] });
    void trackMetric('day_sealed');
    const nextHistory = [day, ...history].slice(0, 90);
    setHistory(nextHistory);
    setLifeHistoryArchive(current => recordLifeHistoryDay(current, day));
    clearResetRoute();
    setFirstUseDismissed(true);
    write(KEY + '-firstUseDismissed', true);
    setLife(current => ({
      ...current,
      score: nextScore,
      balance: nextBalance,
      totalSeals: current.totalSeals + 1,
      bestScore: Math.max(current.bestScore, nextScore),
      lastSealDate: day.date,
    }));
    setSealResult({
      scoreBefore: life.score,
      scoreAfter: nextScore,
      scoreDelta,
      balanceAfter: nextBalance,
      completed: todayCompleted,
      total: tasks.length,
      lanes,
      tomorrow: tomorrowPlan(tasks, nextHistory, scoreDelta, lanes, tasks.length, reflection),
      xpEarned: dayXpEarned,
      coverage: nextCoverage.count,
      firstSeal: history.length === 0 && life.totalSeals === 0,
      localTime: day.localTime || clockSnapshot.time,
      timezone: day.timezone || localTimezone,
      lifePulseDayNumber: day.lifePulseDayNumber || dayNumber,
    });
    setSealCelebration(true);
    window.setTimeout(() => setSealCelebration(false), 1850);
    playSealHurray();
    haptic([28, 24, 18, 36, 48]);
    setTasks([]);
    setReflection('');
    setMood(null);
    setOptimizationNote('');
    setExpertTurns([]);
    setDecisionFailure(null);
    setDecisionReadSource(null);
    setExpertDraft('');
    setDecisionRoomDraft('');
    setChallengeProof('');
    setChallengeStart(null);
    localStorage.removeItem(KEY + '-challengeStart');
    write(KEY + '-challenge', {
      date: today(),
      challengeId: challenge.id,
      joined: challengeJoined,
      start: null,
      proof: challengeProof,
      completed: challengeDone,
    } satisfies ChallengeProgress);
    triggerVisualPulse();
    } catch (error) {
      setToast((error as { message?: string })?.message || 'The seal could not be saved. Your day is still open; please retry.');
    } finally {
      sealRequestInFlightRef.current = false;
      setSealBusy(false);
    }
  };

  const weeklyPlanFromEvidence = (result: ReturnType<typeof buildWeeklyStrategy>) => {
    const plan = result.recommendations.slice();
    if (result.missingAreas.length) {
      plan.push(`EVIDENCE NEEDED: No completed move is recorded for ${result.missingAreas.join(', ')} in the latest seven sealed days. Add a real priority there if it matters this week; no task is being invented.`);
    }
    if (!plan.length) plan.push(`EVIDENCE NEEDED: ${result.reason}`);
    return plan;
  };

  const buildWeek = () => {
    const now = new Date();
    if (isWeeklyPlanActive(weekPlanWindow, now)) {
      setToast('Your seven-day strategy is active and cannot be replaced yet. It remains in place until its original expiry.');
      return;
    }
    const result = buildWeeklyStrategy(tasks, carryoverTasks, history, strategyIntent || undefined);
    if (!result.selectedTasks.length) {
      setWeekPlan(weeklyPlanFromEvidence(result));
      setToast('Add one real open commitment before starting a seven-day strategy. No plan was locked.');
      return;
    }
    if (weekPlanWindow) {
      setWeeklyPlanHistory(current => [
        weekPlanWindow,
        ...current.filter(item => item.id !== weekPlanWindow.id),
      ].slice(0, 30));
    }
    const allocations = createWeeklyPlanAllocations(
      clockSnapshot.date,
      result.selectedTasks,
      localTimezone,
    );
    setWeekPlan(weeklyPlanFromEvidence(result));
    setWeekPlanWindow(createWeeklyPlanWindow(
      uid(),
      now,
      clockSnapshot.date,
      localTimezone,
      2,
      allocations,
    ));
    setStrategyIntent(result.strategy);
    setSelectedScenario(result.strategy);
    haptic(12);
    setToast(result.recommendations.length
      ? `Week built from your recorded tasks and ${result.evidence} sealed day${result.evidence === 1 ? '' : 's'}.`
      : result.reason);
  };

  const adjustPlanAllocation = (date: string) => {
    const allocation = weekPlanWindow?.allocations?.find(item => item.date === date);
    const text = planAdjustmentText.trim();
    if (!allocation?.relatedMissionId || !text) {
      setToast('Choose a real adjusted action before saving.');
      return;
    }
    const task = tasks.find(item => item.id === allocation.relatedMissionId);
    if (!task || !isPendingTask(task)) {
      setToast('This allocation already has a recorded outcome and cannot be changed.');
      return;
    }
    setTasks(current => current.map(item =>
      item.id === allocation.relatedMissionId ? { ...item, text } : item
    ));
    setWeekPlanWindow(current => current
      ? adjustWeeklyPlanAllocation(current, date, text, new Date().toISOString())
      : current);
    setAdjustingPlanDate(null);
    setPlanAdjustmentText('');
    setToast('Plan adjusted. The original action and its linked mission outcome remain in the record.');
  };

  const shareText = (kind: 'pulse' | 'challenge' | 'week' | 'character') => {
    const plannerUrl = new URL('/app', window.location.origin).toString();
    const invitation = `Open the Life Pulse planner: ${plannerUrl}`;
    if (kind === 'pulse') {
      const latestBadge = earnedBadges[earnedBadges.length - 1];
      return `My Life Pulse is ${life.score}/100${measuredBalance === null ? '' : ` with a ${measuredBalance}/100 recorded Balance signal`}. ${latestBadge ? `Achievement: ${latestBadge.name}. ` : ''}${streak ? `${streak}-day streak. ` : ''}What is your Pulse?\n\n${invitation}`;
    }
    if (kind === 'character') {
      const attributes = futureSelfProgress.map(item => `${item.label}: ${item.assessed ? `${item.currentAssessment}% self-assessed` : 'not rated'} · ${item.attributeLevel ? `Level ${item.attributeLevel}` : 'practice not started'}`).join(' | ');
      return `My Future Self character: ${futureSelf.profile.displayName}. ${attributes}. ${futureSelfXp} verified practice XP across ${futureSelfVerifiedMissions} recorded reps. My direction is deliberate practice, not perfection.\n\n${invitation}`;
    }
    if (kind === 'challenge') {
      return `I'm taking on today's Life Pulse challenge: ${challenge.title}. Take it with me.\n\n${invitation}`;
    }
    return `My Life Pulse week: ${weeklyAverage}/100 average. I'm using the next week to ${weekPlan[0]?.toLowerCase() || 'build a better rhythm'}.\n\n${invitation}`;
  };

  const buildShareImage = async (kind: 'pulse' | 'challenge' | 'week' | 'character') => {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 630;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    const bg = ctx.createLinearGradient(0, 0, 1200, 630);
    bg.addColorStop(0, '#06111d');
    bg.addColorStop(1, '#0b1d2a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1200, 630);
    ctx.fillStyle = 'rgba(89,221,255,.10)';
    ctx.beginPath();
    ctx.arc(1040, 90, 230, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#59ddff';
    ctx.font = '700 22px Inter, Arial, sans-serif';
    ctx.fillText('LIFE PULSE', 72, 76);
    ctx.fillStyle = '#eef7ff';
    ctx.font = '800 56px Inter, Arial, sans-serif';
    ctx.fillText(kind === 'character' ? 'MY FUTURE SELF' : kind === 'challenge' ? 'TODAY’S CHALLENGE' : kind === 'week' ? 'MY PULSE WEEK' : 'MY PULSE', 72, 145);
    const wrap = (text: string, x: number, y: number, maxWidth: number, lineHeight: number, font: string) => {
      ctx.font = font;
      const words = text.split(' ');
      let line = '';
      let yy = y;
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > maxWidth && line) {
          ctx.fillText(line, x, yy);
          line = word;
          yy += lineHeight;
        } else line = test;
      }
      if (line) ctx.fillText(line, x, yy);
    };
    if (kind === 'character') {
      ctx.fillStyle = '#dff0f7';
      ctx.font = '800 36px Inter, Arial, sans-serif';
      ctx.fillText(futureSelf.profile.displayName.slice(0, 38), 72, 220);
      ctx.fillStyle = '#9fb5c5';
      ctx.font = '600 18px Inter, Arial, sans-serif';
      ctx.fillText('SELF-ASSESSMENT + VERIFIED PRACTICE · NOT A WORTH SCORE', 72, 260);
      futureSelfProgress.forEach((attribute, index) => {
        const y = 325 + index * 53;
        ctx.fillStyle = '#dff0f7';
        ctx.font = '700 20px Inter, Arial, sans-serif';
        ctx.fillText(attribute.label, 72, y);
        ctx.fillStyle = '#9fb5c5';
        ctx.font = '600 17px Inter, Arial, sans-serif';
        ctx.fillText(`${attribute.assessed ? `${attribute.currentAssessment}% self-rated` : 'not rated'} · ${attribute.attributeLevel ? `Level ${attribute.attributeLevel}` : 'practice not started'} · ${attribute.verifiedMissions} reps`, 420, y);
        ctx.fillStyle = 'rgba(255,255,255,.12)';
        ctx.fillRect(72, y + 10, 1020, 8);
        ctx.fillStyle = '#59ddff';
        ctx.fillRect(72, y + 10, Math.round(1020 * (attribute.assessed ? attribute.currentAssessment : 0) / 100), 8);
      });
      ctx.fillStyle = '#5ce6b2';
      ctx.font = '800 20px Inter, Arial, sans-serif';
      ctx.fillText(`${futureSelfXp} VERIFIED PRACTICE XP · ${futureSelfVerifiedMissions} RECORDED REPS`, 72, 600);
    } else if (kind === 'challenge') {
      ctx.fillStyle = '#dff0f7';
      wrap(challenge.title, 72, 220, 720, 52, '800 38px Inter, Arial, sans-serif');
      ctx.fillStyle = '#9fb5c5';
      wrap(challenge.detail, 72, 290, 720, 34, '500 23px Inter, Arial, sans-serif');
      ctx.fillStyle = '#5ce6b2';
      ctx.font = '800 24px Inter, Arial, sans-serif';
      ctx.fillText(challengeDone ? 'VERIFIED WIN' : challengeJoined ? 'IN PROGRESS' : 'TAKE THE CHALLENGE', 72, 390);
    } else if (kind === 'week') {
      ctx.fillStyle = '#dff0f7';
      ctx.font = '800 74px Inter, Arial, sans-serif';
      ctx.fillText(`${weeklyAverage}/100`, 72, 250);
      ctx.fillStyle = '#9fb5c5';
      wrap(weekPlan[0] || 'Building a better rhythm for the next week.', 72, 315, 800, 34, '500 23px Inter, Arial, sans-serif');
      ctx.fillStyle = '#5ce6b2';
      ctx.font = '800 24px Inter, Arial, sans-serif';
      ctx.fillText(strategyIntent ? `${strategyIntent.toUpperCase()} STRATEGY` : 'WEEKLY STRATEGY', 72, 410);
    } else {
      ctx.fillStyle = '#dff0f7';
      ctx.font = '800 86px Inter, Arial, sans-serif';
      ctx.fillText(`${life.score}`, 72, 265);
      ctx.fillStyle = '#9fb5c5';
      ctx.font = '600 23px Inter, Arial, sans-serif';
      ctx.fillText(`LIFE SCORE        ${measuredBalance === null ? 'BALANCE BUILDING' : `${measuredBalance} BALANCE`}`, 76, 310);
      ctx.fillText(`${streak ? `${streak}-DAY STREAK` : 'BUILDING THE STREAK'}        ${mode}`, 76, 352);
      const latestBadge = earnedBadges[earnedBadges.length - 1];
      if (latestBadge) {
        ctx.fillStyle = '#5ce6b2';
        ctx.font = '800 22px Inter, Arial, sans-serif';
        ctx.fillText(`ACHIEVEMENT  ·  ${latestBadge.name.toUpperCase()}`, 76, 415);
      }
    }
    ctx.fillStyle = '#617b8f';
    ctx.font = '600 16px Inter, Arial, sans-serif';
    ctx.fillText('OPEN YOUR PLANNER', 72, 555);
    ctx.fillStyle = '#9fb5c5';
    ctx.font = '700 22px Inter, Arial, sans-serif';
    ctx.fillText(new URL('/app', window.location.origin).toString(), 72, 590);
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('Image creation failed')), 'image/png', 0.94));
    return new File([blob], `life-pulse-${kind}.png`, { type: 'image/png' });
  };

  const share = async (kind: 'pulse' | 'challenge' | 'week' | 'character') => {
    const text = shareText(kind);
    try {
      const image = await buildShareImage(kind);
      const plannerUrl = new URL('/app', window.location.origin).toString();
      const shareData = {
        title: kind === 'character' ? 'My Future Self character' : kind === 'challenge' ? 'Life Pulse Challenge' : kind === 'week' ? 'My Life Pulse Week' : 'My Life Pulse',
        text,
        url: plannerUrl,
        files: [image],
      };
      const canShareImage = typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && navigator.canShare(shareData);
      if (canShareImage) {
        await navigator.share(shareData);
      } else if (navigator.share) {
        await navigator.share({ title: 'Life Pulse', text, url: plannerUrl });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
      } else {
        throw new Error('No share method available');
      }
      setPulseShareState(canShareImage ? 'Image ready to post' : 'Share text ready');
      setToast(canShareImage ? 'Your Pulse image is ready to share.' : 'Image sharing is not supported here, so the share text was prepared instead.');
      haptic(12);
    } catch {
      setToast('Share cancelled. Nothing changed.');
    }
  };

  const buildCoreSnapshot = () => ({
    tasks,
    carryoverTasks,
    history,
    pulseStartedOn,
    lifeHistoryArchive,
    dailyCheckIns,
    landingProgress: read('life-pulse-landing-progress-v1', { intent: null, minutes: 15, completedAt: null }),
    life,
    mood,
    roastMode,
    weekPlan,
    weekPlanWindow,
    weeklyPlanHistory,
    strategyIntent,
    selectedScenario,
    xpLedger,
    earnedBadgeIds,
    futureSelf,
    updatedAt: new Date().toISOString(),
  });
  coreSnapshotRef.current = buildCoreSnapshot();

  const applyCoreSnapshot = (remote: Record<string, unknown>) => {
    const remoteStartDate = remote.pulseStartedOn;
    if (typeof remoteStartDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(remoteStartDate)) {
      setPulseStartedOn(current => current < remoteStartDate ? current : remoteStartDate);
    }
    if (remote.landingProgress && typeof remote.landingProgress === 'object') {
      const saved = remote.landingProgress as { intent?: unknown; minutes?: unknown; completedAt?: unknown };
      const intent = ['overloaded', 'stuck', 'off-track', 'balance'].includes(String(saved.intent)) ? saved.intent : null;
      const minutes = saved.minutes === 5 || saved.minutes === 30 ? saved.minutes : 15;
      const completedAt = typeof saved.completedAt === 'string' && Number.isFinite(Date.parse(saved.completedAt)) ? saved.completedAt : null;
      write('life-pulse-landing-progress-v1', { intent, minutes, completedAt });
    }
    if (Array.isArray(remote.tasks)) setTasks(normalizeTasks(remote.tasks));
    if (Array.isArray(remote.carryoverTasks)) setCarryoverTasks(normalizeTasks(remote.carryoverTasks));
    if (Array.isArray(remote.history)) setHistory(remote.history as Day[]);
    if (Array.isArray(remote.lifeHistoryArchive)) {
      setLifeHistoryArchive(remote.lifeHistoryArchive as LifeHistoryMonth[]);
      write(KEY + '-lifeHistoryArchive', remote.lifeHistoryArchive);
    }
    if (Array.isArray(remote.dailyCheckIns)) {
      const restored = (remote.dailyCheckIns as DailyCheckInRecord[])
        .filter(item => item && typeof item.date === 'string' && typeof item.label === 'string' && ['notice', 'win', 'reset', 'plan'].includes(item.mode))
        .slice(0, 360);
      setDailyCheckIns(restored);
      write(KEY + '-daily-checkins-v1', restored);
    }
    if (remote.life && typeof remote.life === 'object') {
      const next = remote.life as Partial<LifeState>;
      if (
        typeof next.score === 'number' &&
        typeof next.balance === 'number' &&
        typeof next.totalSeals === 'number' &&
        typeof next.bestScore === 'number'
      ) {
        setLife({
          score: clamp(next.score),
          balance: clamp(next.balance),
          totalSeals: Math.max(0, Math.round(next.totalSeals)),
          bestScore: clamp(next.bestScore),
          lastSealDate: typeof next.lastSealDate === 'string' ? next.lastSealDate : null,
        });
      }
    }
    if (remote.mood === null || typeof remote.mood === 'string') setMood(remote.mood as Mood | null);
    if (remote.roastMode === 'off' || remote.roastMode === 'playful' || remote.roastMode === 'sharp') setRoastMode(remote.roastMode);
    if (Array.isArray(remote.weekPlan)) {
      setWeekPlan(remote.weekPlan.filter((item): item is string =>
        typeof item === 'string' && (item.startsWith('ACTION:') || item.startsWith('EVIDENCE NEEDED:'))
      ));
    }
    const restoredPlanWindow = isWeeklyPlanWindow(remote.weekPlanWindow) ? remote.weekPlanWindow : null;
    setWeekPlanWindow(restoredPlanWindow);
    write(KEY + '-weekPlanWindow', restoredPlanWindow);
    if (Array.isArray(remote.weeklyPlanHistory)) {
      const restoredHistory = remote.weeklyPlanHistory.filter(isWeeklyPlanWindow).slice(0, 30);
      setWeeklyPlanHistory(restoredHistory);
      write(KEY + '-weeklyPlanHistory', restoredHistory);
    }
    if (remote.strategyIntent === null || remote.strategyIntent === 'Stabilize' || remote.strategyIntent === 'Accelerate' || remote.strategyIntent === 'Rebalance') {
      setStrategyIntent(remote.strategyIntent as StrategyIntent);
    }
    if (remote.selectedScenario === 'Stabilize' || remote.selectedScenario === 'Accelerate' || remote.selectedScenario === 'Rebalance') {
      setSelectedScenario(remote.selectedScenario);
    }
    if (isXpLedger(remote.xpLedger)) {
      setXpLedger(remote.xpLedger);
      write(KEY + '-xpLedger', remote.xpLedger);
    }
    const restoredFutureSelf = remote.futureSelf && isFutureSelfState(remote.futureSelf)
      ? normalizeFutureSelfState(remote.futureSelf)
      : createFutureSelfState();
    setFutureSelf(restoredFutureSelf);
    write(KEY + '-future-self', restoredFutureSelf);
    setDailyCommitmentDraft(restoredFutureSelf.dailyCommitment?.date === today() ? restoredFutureSelf.dailyCommitment.action : '');
    setDailyCommitmentAttribute(restoredFutureSelf.dailyCommitment?.attribute || restoredFutureSelf.profile.activeAttributes[0] || 'discipline');
    setSelectedCharacterAttribute(restoredFutureSelf.profile.setupComplete ? restoredFutureSelf.profile.activeAttributes[0] || 'none' : 'none');
    if (Array.isArray(remote.earnedBadgeIds)) {
      const badges = remote.earnedBadgeIds.filter((id): id is string => typeof id === 'string');
      setEarnedBadgeIds(badges);
      write(KEY + '-badges', badges);
    }
  };

  const syncAccountMemory = (authenticatedProfile?: UserProfile): Promise<boolean> => {
    const profile = authenticatedProfile || authUser;
    if (!profile) {
      setToast('Sign in first so Life Pulse can connect this memory to your account.');
      return Promise.resolve(false);
    }
    const running = syncInFlightRef.current;
    if (running) {
      return running.userId === profile.userId
        ? running.promise
        : running.promise.then(() => syncAccountMemory(profile));
    }

    const promise = (async (): Promise<boolean> => {
      setSyncBusy(true);
      setSyncStatus('syncing');
      setSyncErrorMessage('');
      try {
        const token = await getIdToken(profile.userId);
        if (!token) throw new Error('The active Firebase account changed before sync could start. Try syncing again.');
        const ownerKey = KEY + '-accountOwner';
        const guestKey = KEY + '-guestSnapshot';
        const savedOwner = read<string | null>(ownerKey, null);
        const guestSnapshot = read<Record<string, unknown> | null>(guestKey, null);
        const accountSnapshot = savedOwner && savedOwner !== profile.userId
          ? read<Record<string, unknown> | null>(accountSnapshotKey(profile.userId), null)
          : null;
        const localSnapshot = selectLocalCoreSnapshot(
          profile.userId,
          savedOwner,
          accountSnapshot,
          guestSnapshot,
          buildCoreSnapshot(),
          emptyAccountSnapshot(),
        );
        if (!savedOwner) write(guestKey, localSnapshot);

        const remoteResponse = await api.get('/api/sync/core', token);
        const remote = remoteResponse.data?.state as Record<string, unknown> | null | undefined;
        let mergedSnapshot = mergeCoreSnapshots(localSnapshot, remote || {});
        const hadRemoteHistory = Boolean(remote && Array.isArray(remote.history) && remote.history.length);
        const sentSnapshot = JSON.stringify({ ...coreSnapshotRef.current, updatedAt: null });
        const writeSnapshot = async (snapshot: Record<string, unknown>) => {
          const response = await api.put('/api/sync/core', snapshot, token);
          if (response.data?.synced !== true) throw new Error('Cloudflare did not confirm the memory write.');
        };
        await writeSnapshot(mergedSnapshot);
        const currentSnapshot = coreSnapshotRef.current;
        if (JSON.stringify({ ...currentSnapshot, updatedAt: null }) !== sentSnapshot) {
          mergedSnapshot = mergeCoreSnapshots(currentSnapshot, mergedSnapshot);
          await writeSnapshot(mergedSnapshot);
          if (JSON.stringify({ ...coreSnapshotRef.current, updatedAt: null }) !== JSON.stringify({ ...currentSnapshot, updatedAt: null })) {
            throw new Error('Local records changed during sync. Retry so the newest snapshot can be confirmed.');
          }
        }
        if ((await auth.getUser())?.userId !== profile.userId) return false;
        applyCoreSnapshot(mergedSnapshot);
        write(ownerKey, profile.userId);
        write(accountSnapshotKey(profile.userId), mergedSnapshot);
        write(KEY + '-syncUpdatedAt', Date.now());
        setSyncReadyUserId(profile.userId);
        setSyncStatus('synced');
        setSyncErrorMessage('');
        setToast(hadRemoteHistory
          ? 'Account memory restored and merged. Existing cloud history was preserved.'
          : 'Account memory synced. Your current Life Pulse is backed up.');
        return true;
      } catch (error) {
        const message = syncFailureMessage(error);
        setSyncStatus('error');
        setSyncErrorMessage(message);
        setToast("You're signed in. Your cloud sync needs attention.");
        return false;
      } finally {
        setSyncBusy(false);
      }
    })();
    const tracked = { userId: profile.userId, promise };
    syncInFlightRef.current = tracked;
    void promise.finally(() => {
      if (syncInFlightRef.current === tracked) syncInFlightRef.current = null;
    });
    return promise;
  };

  useEffect(() => {
    if (!authUser) {
      syncAttemptedUserRef.current = null;
      return;
    }
    if (syncAttemptedUserRef.current === authUser.userId) return;
    syncAttemptedUserRef.current = authUser.userId;
    void syncAccountMemory(authUser);
  }, [authUser]);

  useEffect(() => {
    if (!authUser || syncReadyUserId !== authUser.userId || syncBusy || signOutInProgressRef.current) return;
    const snapshot = buildCoreSnapshot();
    setSyncStatus('syncing');
    const timer = window.setTimeout(() => {
      if (saveTimerRef.current === timer) saveTimerRef.current = null;
      const saving = (async () => {
        setSyncStatus('syncing');
        setSyncErrorMessage('');
        try {
          const token = await authTokenFor(authUser);
          const response = await api.put('/api/sync/core', snapshot, token);
          if (response.data?.synced !== true) throw new Error('Cloudflare did not confirm the memory write.');
          if ((await auth.getUser())?.userId !== authUser.userId) return;
          write(KEY + '-syncUpdatedAt', Date.now());
          write(accountSnapshotKey(authUser.userId), snapshot);
          setSyncStatus('synced');
        } catch (error) {
          const message = syncFailureMessage(error);
          setSyncStatus('error');
          setSyncErrorMessage(message);
          setToast(message);
        }
      })();
      autoSaveInFlightRef.current = saving;
      void saving.finally(() => {
        if (autoSaveInFlightRef.current === saving) autoSaveInFlightRef.current = null;
      });
    }, 3000);
    saveTimerRef.current = timer;
    return () => {
      window.clearTimeout(timer);
      if (saveTimerRef.current === timer) saveTimerRef.current = null;
    };
  }, [
    authUser,
    syncReadyUserId,
    syncBusy,
    tasks,
    carryoverTasks,
    history,
    pulseStartedOn,
    lifeHistoryArchive,
    dailyCheckIns,
    life,
    mood,
    roastMode,
    weekPlan,
    weekPlanWindow,
    strategyIntent,
    selectedScenario,
    xpLedger,
    earnedBadgeIds,
  ]);

  const signInAndSync = async () => {
    if (syncBusy) return;
    if (!authUser) {
      setAccountIntent('sync');
      setAccountMode('signin');
      setAccountOpen(true);
      return;
    }
    syncAttemptedUserRef.current = authUser.userId;
    await syncAccountMemory();
  };

  const signOut = async () => {
    if (syncBusy || signOutBusy || !authUser) return;
    if (!window.confirm(`Sign out of ${authUser.email || 'this account'} on this device? Life Pulse will save your latest memory to the cloud first.`)) return;
    signOutInProgressRef.current = true;
    setSignOutBusy(true);
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    try {
      await autoSaveInFlightRef.current;
      const signedOut = await saveBeforeSignOut(
        () => syncAccountMemory(authUser),
        () => auth.signOut(),
      );
      if (!signedOut) {
        setToast("You're still signed in. Cloud sync needs attention; retry before signing out.");
        return;
      }
      syncAttemptedUserRef.current = null;
      setPremiumLevel('free');
      setSyncStatus('idle');
      setSyncErrorMessage('');
      setToast('Signed out. This device returned to its separate guest memory; your account history remains in the cloud.');
    } catch (error) {
      setToast(`Sign-out could not finish. ${firebaseAuthErrorMessage(error)}`);
    } finally {
      signOutInProgressRef.current = false;
      setSignOutBusy(false);
    }
  };

  const retryAccountSync = async () => {
    if (!authUser || syncBusy) return;
    setAccountFlowStatus('connecting');
    setAccountFlowMessage('CONNECTING CLOUD MEMORY');
    const synced = await syncAccountMemory(authUser);
    if (!synced) {
      setAccountFlowStatus('sync-needed');
      setAccountFlowMessage("You're signed in. Your cloud sync needs attention.");
      return;
    }
    setAccountFlowStatus('synced');
    setAccountFlowMessage('CLOUD SYNCED');
    setAccountOpen(false);
    setAccountIntent(null);
    const checkout = pendingCheckoutPlan;
    setPendingCheckoutPlan(null);
    if (checkout) await executeCheckout(checkout);
  };

  const executeCheckout = async (plan: 'monthly' | 'annual', profile: UserProfile | null = authUser) => {
    if (checkoutRequestInFlightRef.current) return;
    checkoutRequestInFlightRef.current = true;
    setCheckoutPlan(plan);
    try {
      if (!profile) throw new Error('Sign in before starting Premium checkout.');
      const token = await authTokenFor(profile);
      const visitorId = getAnalyticsVisitorId();
      const response = await api.post('/api/dodo/checkout', { plan, ...(visitorId ? { visitorId } : {}) }, token);
      const checkoutUrl = response.data?.checkoutUrl;
      if (checkoutUrl) {
        // Explicit opt-in; this same-tab draft is never sent to Dodo.
        const lastQuestion = decisionRoomDraft.trim() || [...expertTurns].reverse().find(turn => turn.role === 'user')?.content || '';
        if (keepDecisionAfterCheckout && lastQuestion) retainDecisionForCheckout(profile.userId, lastQuestion);
        else clearCheckoutDecision();
        void trackMetric('checkout_started', { plan });
        window.location.assign(checkoutUrl);
        return;
      }
      void trackMetric('checkout_failed', { plan });
      setToast(response.data?.error || 'Premium checkout is not configured yet.');
    } catch (error) {
      const message = (error as { message?: string })?.message;
      void trackMetric('checkout_failed', { plan });
      setToast(message || 'Premium checkout needs Dodo configuration before it can go live.');
    } finally {
      checkoutRequestInFlightRef.current = false;
      setCheckoutPlan(null);
    }
  };

  const manageSubscription = async () => {
    if (portalBusy) return;
    if (!authUser) {
      setAccountIntent('sync');
      setAccountMode('signin');
      setAccountOpen(true);
      return;
    }
    setPortalBusy(true);
    try {
      const token = await authTokenFor(authUser);
      const response = await api.post('/api/dodo/portal', undefined, token);
      if (response.data?.portalUrl) window.location.assign(response.data.portalUrl);
      else setToast('The Dodo billing portal is not linked yet.');
    } catch (error) {
      setToast((error as { message?: string })?.message || 'Billing management is temporarily unavailable.');
    } finally {
      setPortalBusy(false);
    }
  };

  const startCheckout = async (plan: 'monthly' | 'annual') => {
    if (checkoutPlan || checkoutRequestInFlightRef.current) return;
    if (aiUnavailable || expertLoading) { setToast('Finish or retry your decision read before purchasing. We want you to experience working decision support first.'); return; }
    void trackMetric('checkout_intent', { plan });
    const planPricingReady = plan === 'monthly' ? monthlyPricingReady : annualPricingReady;
    if (!planPricingReady) {
      setToast(premiumPricing.status === 'error' || premiumPricing.status === 'ready' ? 'Dodo has not returned a matching local price for this plan. Checkout remains disabled to avoid showing you a different amount.' : 'Checking the price for your region first. Please try again in a moment.');
      return;
    }
    if (!authUser) {
      setPendingCheckoutPlan(plan);
      setAccountIntent('checkout');
      setAccountMode(accountEmail ? 'signin' : 'signup');
      setAccountOpen(true);
      return;
    }
    if (syncStatus !== 'synced') {
      setPendingCheckoutPlan(plan);
      setAccountIntent('checkout');
      setAccountFlowStatus('connecting');
      const synced = await syncAccountMemory(authUser);
      if (!synced) {
        setAccountFlowStatus('sync-needed');
        setAccountFlowMessage('Your progress is safe locally. Retry sync to continue checkout.');
        setAccountOpen(true);
        return;
      }
      setPendingCheckoutPlan(null);
      setAccountIntent(null);
      setAccountFlowStatus('synced');
    }
    await executeCheckout(plan, authUser);
  };

  const submitAccount = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (accountBusy) return;
    setAccountBusy(true);
    setAccountFlowStatus(accountMode === 'reset' ? 'idle' : 'authenticating');
    setAccountFlowMessage(accountMode === 'reset' ? '' : 'AUTHENTICATING');
    try {
      if (accountMode === 'reset') {
        await sendResetEmail(accountEmail);
        setToast('Password reset instructions sent. Check your inbox.');
        setAccountMode('signin');
        return;
      }
      const user = accountMode === 'signup'
        ? await createAccount(accountEmail, accountPassword)
        : await signInWithEmail(accountEmail, accountPassword);
      void trackMetric('account_authenticated');
      setAccountPassword('');
      setAccountFlowStatus('authenticated');
      setAccountFlowMessage('FIREBASE AUTHENTICATED');
      const sessionNotice = getAuthPersistenceMode() === 'session'
        ? ' This browser session will not survive closing the browser.'
        : '';
      const wasSignup = accountMode === 'signup';
      if (wasSignup) {
        setToast(user.verificationEmailSent === false
          ? 'Account created, but Firebase could not send the verification email. Check Firebase Authentication email templates and try resending.'
          : `Account created. Check your inbox for the verification email. Your progress is connecting now.${sessionNotice}`);
      } else {
        setToast(`Firebase authenticated. Connecting cloud memory…${sessionNotice}`);
      }
      syncAttemptedUserRef.current = user.userId;
      setAccountFlowStatus('connecting');
      setAccountFlowMessage('CONNECTING CLOUD MEMORY');
      const synced = await syncAccountMemory(user);
      const checkout = pendingCheckoutPlan;
      const intent = accountIntent;
      if (!synced) {
        setAccountFlowStatus('sync-needed');
        setAccountFlowMessage("You're signed in. Your cloud sync needs attention.");
        setToast("You're signed in. Your cloud sync needs attention.");
        return;
      }
      setAccountFlowStatus('synced');
      setAccountFlowMessage('CLOUD SYNCED');
      setAccountOpen(false);
      setPendingCheckoutPlan(null);
      setAccountIntent(null);
      if (checkout) {
        // The auth subscription may not have rendered yet; use the verified profile from this sign-in.
        await executeCheckout(checkout, user);
      } else if (intent === 'sync' && synced) {
        setToast('Signed in and your local/cloud progress is merged.');
      }
    } catch (error) {
      const code = firebaseAuthErrorCode(error);
      const message = firebaseAuthErrorMessage(error);
      setAccountFlowStatus('error');
      setAccountFlowMessage(code ? `Firebase authentication failed (${code}): ${message}` : message);
      setToast(code ? `Firebase authentication failed (${code}): ${message}` : message);
    } finally {
      setAccountBusy(false);
    }
  };

  const updateFutureSelfProfile = (patch: Partial<FutureSelfState['profile']>) => {
    setFutureSelf(current => ({
      ...current,
      profile: { ...current.profile, ...patch, updatedAt: new Date().toISOString() },
    }));
  };

  const updateFutureSelfAttribute = (
    id: FutureSelfAttributeId,
    patch: Partial<FutureSelfState['profile']['attributes'][FutureSelfAttributeId]>,
  ) => {
    setFutureSelf(current => ({
      ...current,
      profile: {
        ...current.profile,
        updatedAt: new Date().toISOString(),
        attributes: {
          ...current.profile.attributes,
          [id]: { ...current.profile.attributes[id], ...patch },
        },
      },
    }));
  };

  const setFutureSelfIdealTarget = (id: FutureSelfAttributeId, value: number) => {
    const target = Math.max(5, Math.min(100, Math.round(value)));
    updateFutureSelfAttribute(id, { idealTarget: target } as Partial<FutureSelfState['profile']['attributes'][FutureSelfAttributeId]>);
  };

  const toggleFutureSelfAttribute = (id: FutureSelfAttributeId) => {
    const active = futureSelf.profile.activeAttributes;
    if (active.includes(id)) {
      if (active.length <= 1) {
        setToast('Keep at least one attribute active. Your future self needs a direction.');
        return;
      }
      updateFutureSelfProfile({ activeAttributes: active.filter(item => item !== id) });
      if (selectedCharacterAttribute === id) setSelectedCharacterAttribute(active.find(item => item !== id) || 'none');
      return;
    }
    if (active.length >= 3) {
      setToast('Choose up to three active attributes. You can change your focus later.');
      return;
    }
    updateFutureSelfProfile({ activeAttributes: [...active, id] });
    if (selectedCharacterAttribute === 'none') setSelectedCharacterAttribute(id);
  };

  const saveFutureSelfCharacter = () => {
    const active = futureSelf.profile.activeAttributes;
    if (active.length !== 3) {
      setToast('Choose exactly three training priorities before saving your blueprint.');
      return;
    }
    const missingIdeals = CHARACTER_ATTRIBUTES.filter(attribute => !futureSelf.profile.attributes[attribute.id].idealVision.trim());
    if (missingIdeals.length) {
      setToast('Describe your ideal ' + missingIdeals.map(attribute => attribute.label).join(', ') + ' before saving. These descriptions become the direction Pulse measures against.');
      return;
    }
    const now = new Date().toISOString();
    setFutureSelf(current => ({
      ...current,
      profile: {
        ...current.profile,
        setupComplete: true,
        createdAt: current.profile.createdAt || now,
        updatedAt: now,
      },
    }));
    setSelectedCharacterAttribute(active[0]);
    setDailyCommitmentAttribute(active[0]);
    setToast('Character created. Your ideal is saved; Pulse now calculates current dots from every recorded outcome.');
    haptic([18, 26, 18]);
  };

  const updateEnvironmentAction = (
    area: keyof FutureSelfState['environment'],
    patch: Partial<FutureSelfState['environment'][typeof area]>,
  ) => {
    const now = new Date();
    const attributeByArea: Record<keyof FutureSelfState['environment'], FutureSelfAttributeId> = {
      digital: 'discipline',
      physical: 'appearance',
      social: 'socialAbility',
      routine: 'discipline',
    };
    setFutureSelf(current => {
      const previous = current.environment[area];
      const action = typeof patch.action === 'string' ? patch.action.trim() : previous.action.trim();
      const next = {
        ...current,
        environment: {
          ...current.environment,
          [area]: { ...previous, ...patch, updatedAt: now.toISOString() },
        },
        profile: { ...current.profile, updatedAt: now.toISOString() },
      };
      if (patch.completed !== true || previous.completed || !action) return next;
      return recordFutureSelfEvidence(next, {
        id: `environment:${area}:${clockSnapshot.date}`,
        attribute: attributeByArea[area],
        source: 'environment',
        description: action,
        area: area === 'physical' ? 'Health' : area === 'social' ? 'Relationships' : area === 'digital' ? 'Learning' : 'Home',
        date: clockSnapshot.date,
        recordedAt: now.toISOString(),
        baseXp: 10,
      });
    });
    if (patch.completed === true) {
      setToast('Environment change recorded as a practice you chose and confirmed—not an objective personality measurement.');
      haptic(16);
    }
  };

  const saveFutureSelfDailyCommitment = () => {
    const action = dailyCommitmentDraft.trim();
    if (!action) {
      setToast('Write one small action you can actually practise today.');
      return;
    }
    const inferred = classifyFutureSelfTask(action, '');
    const attribute = futureSelf.profile.activeAttributes.includes(inferred.attribute) ? inferred.attribute : futureSelf.profile.activeAttributes[0];
    setDailyCommitmentAttribute(attribute);
    setFutureSelf(current => ({
      ...current,
      dailyCommitment: {
        date: clockSnapshot.date,
        attribute,
        action: action.slice(0, 240),
      },
      profile: { ...current.profile, updatedAt: new Date().toISOString() },
    }));
    setSelectedCharacterAttribute(attribute);
    setToast('Future-self practice saved. Pulse read this action as ' + (CHARACTER_ATTRIBUTES.find(item => item.id === attribute)?.label || 'a development practice') + '. It is a direction for today, not a pass/fail test.');
    haptic(16);
  };

  const scenarios = {
    Stabilize: [
      'Reduce overload',
      'Protect one reliable win',
      'Rebuild consistency',
    ],
    Accelerate: [
      'Keep the strongest lane',
      'Add one controlled stretch',
      'Protect recovery',
    ],
    Rebalance: [
      'Touch the weakest lane',
      'Reduce concentration',
      'Schedule balance earlier',
    ],
  };

  const scenario = scenarios[selectedScenario];
  const accountUserSignedInNeedsSync = Boolean(authUser && accountFlowStatus === 'sync-needed');

  const applyScenario = () => {
    if (isWeeklyPlanActive(weekPlanWindow, new Date())) {
      setToast('Your current seven-day plan is locked until its original expiry. You can keep today flexible without resetting the strategy.');
      return;
    }
    const now = new Date();
    const result = buildWeeklyStrategy(tasks, carryoverTasks, history, selectedScenario);
    setStrategyIntent(selectedScenario);
    setWeekPlan(weeklyPlanFromEvidence(result));
    haptic(16);
    if (!result.selectedTasks.length) {
      setToast(`${selectedScenario} direction saved. Add a real open commitment to start the seven-day experiment; nothing has been locked.`);
      return;
    }
    if (weekPlanWindow) {
      setWeeklyPlanHistory(current => [weekPlanWindow, ...current.filter(item => item.id !== weekPlanWindow.id)].slice(0, 30));
    }
    const allocations = createWeeklyPlanAllocations(clockSnapshot.date, result.selectedTasks, localTimezone);
    setWeekPlanWindow(createWeeklyPlanWindow(uid(), now, clockSnapshot.date, localTimezone, 2, allocations));
    setToast(`${selectedScenario} is active for seven days. Review your linked commitments in Weekly Strategy.`);
  };

  const continuity = calculateContinuity(history);
  const replayFilters = useMemo(() => ({ lane: replayLaneFilter, outcome: replayOutcomeFilter, date: replayDateFilter, time: replayTimeFilter }), [replayLaneFilter, replayOutcomeFilter, replayDateFilter, replayTimeFilter]);
  const replayHistory = useMemo(() => history.filter(day => matchesReplayDay(day, replayFilters)), [history, replayFilters]);
  const hasReplayFilters = replayLaneFilter !== 'all' || replayOutcomeFilter !== 'all' || Boolean(replayDateFilter) || replayTimeFilter !== 'all';
  useEffect(() => setReplayVisibleCount(7), [replayFilters]);
  useEffect(() => {
    if (tab === 'journey' && new URLSearchParams(window.location.search).get('focus') === 'character') {
      document.getElementById('future-self-module')?.scrollIntoView({ block: 'start' });
    }
  }, [tab]);
  const activeWeeklyPlan = isWeeklyPlanActive(weekPlanWindow, clockNow);
  const weeklyPlanRemainingMs = activeWeeklyPlan && weekPlanWindow
    ? Math.max(0, Date.parse(weekPlanWindow.expiresAt) - clockNow.getTime())
    : 0;
  const weeklyPlanRemainingText = weeklyPlanRemainingMs >= 24 * 60 * 60 * 1000
    ? `${Math.floor(weeklyPlanRemainingMs / (24 * 60 * 60 * 1000))}d ${Math.floor((weeklyPlanRemainingMs % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000))}h remaining`
    : weeklyPlanRemainingMs >= 60 * 60 * 1000
      ? `${Math.floor(weeklyPlanRemainingMs / (60 * 60 * 1000))}h ${Math.floor((weeklyPlanRemainingMs % (60 * 60 * 1000)) / (60 * 1000))}m remaining`
      : `${Math.max(1, Math.ceil(weeklyPlanRemainingMs / (60 * 1000)))}m remaining`;
  const weeklyPlanDays = weekPlanWindow ? getWeeklyPlanDays(weekPlanWindow, clockSnapshot.date) : [];

  const closeSeal = () => {
    setSealResult(null);
    setBadgeCelebration([]);
    setTab('today');
  };

  return (
    <div className="app">
      <div className="container">
        <header className="top glass">
          <div className="brand">
            <div className="eyebrow">LIFE PULSE</div>
            <h1>{isFirstUse ? 'Start from where you are.' : tab === 'today' ? 'Your progress, in motion.' : tab === 'premium' ? 'Life Pulse Premium' : 'Your Replay'}</h1>
          </div>
          <>
              <nav className="top-actions" aria-label="Primary navigation">
                <button
                  className={tab === 'today' ? 'nav-active' : ''}
                  onClick={() => setTab('today')}
                >
                  Today
                </button>
                <button
                  className={tab === 'journey' ? 'nav-active' : ''}
                  onClick={() => setTab('journey')}
                >
                  Replay
                </button>
                <button
                  className={tab === 'premium' ? 'nav-active' : ''}
                  onClick={() => setTab('premium')}
                >
                  Premium
                </button>
              </nav>
            {isFirstUse ? (
              <span className="first-use-top-note">{authUser ? <button className="account-button" onClick={() => setTab('premium')}>Account & billing</button> : <>ONE REAL MOVE · NO ACCOUNT NEEDED <button className="account-button" onClick={() => void signInAndSync()} disabled={authLoading}>Sign in & sync</button></>}</span>
            ) : (
              <div className="account-actions" aria-label="Account and memory">
                {authUser ? (
                  <>
                    <div className="account-identity" aria-live="polite">
                      <span className="account-identity-label">FIREBASE AUTHENTICATED</span>
                      <strong>{authUser.email || 'Signed-in account'}</strong>
                      <small>{authUser.emailVerified ? 'EMAIL VERIFIED' : 'EMAIL NOT VERIFIED'}</small>
                      <span className={`account-status ${syncStatus === 'synced' ? 'status-synced' : syncStatus === 'error' ? 'status-error' : ''}`}>
                        {syncStatus === 'syncing' ? 'SYNCING' : syncStatus === 'synced' ? 'CLOUD SYNCED' : syncStatus === 'error' ? 'SYNC NEEDS ATTENTION' : 'CHECKING CLOUD SYNC'}
                      </span>
                    </div>
                    <button className="account-button account-sync" onClick={() => void syncAccountMemory()} disabled={syncBusy || signOutBusy} aria-label={syncStatus === 'error' ? 'Retry cloud sync' : 'Sync cloud memory now'}>
                      {syncBusy ? 'Syncing…' : syncStatus === 'error' ? 'Retry Sync' : 'Sync now'}
                    </button>
                    <button className="account-button account-signout" onClick={() => void signOut()} disabled={syncBusy || signOutBusy}>
                      {signOutBusy ? 'Saving before sign out…' : 'Sign out of this device'}
                    </button>
                  </>
                ) : (
                  <>
                    <span className="account-status" aria-live="polite">{authLoading ? 'CHECKING ACCOUNT' : 'GUEST · NOT SYNCED'}</span>
                    <button className="account-button account-sync" onClick={() => void signInAndSync()} disabled={syncBusy || authLoading}>
                      {authLoading ? 'Checking account…' : 'Sign in & Sync'}
                    </button>
                  </>
                )}
              </div>
            )}
          </>
        </header>

        {toast && <div className="toast" role="status">{toast}</div>}
        {rewardFlash && (
          <div className="reward-flash" role="status" aria-live="polite">
            <span className="reward-flash-spark"><Sparkles size={17} /></span>
            <strong>+{rewardFlash.amount} XP</strong>
            <small>{rewardFlash.label}</small>
          </div>
        )}
        <SealCelebration active={sealCelebration} />

          {tab === 'today' && (
          <main className={`stack today-stack ${isFirstUse ? 'today-first-use' : 'today-returning'}`}>
            <DailyCheckInHub
              pulseMessage={activeDailyPulseMessage || 'You can pause here. Today does not have to become a project.'}
              pulseRevealed={dailyMomentIndex >= 0}
              isFirstUse={isFirstUse && !tasks.length && !recoveryBrief}
              currentDate={clockSnapshot.date}
              dayNumber={lifePulseDayNumber}
              onLift={revealDailyMoment}
              onChooseMove={(move, lane) => {
                if (!draft.trim()) { setDraft(move); setArea(lane); }
                document.getElementById('mission-first-input')?.focus();
              }}
            />
            {!isFirstUse && (
            <section className="hero glass daily-return-hero" aria-label="Your daily progress and next move">
              <div className="hero-copy daily-pleasure">
                <div className="stage-line">
                  <span className="pill">{stage.label}</span>
                  <span className="mode-chip">{mode}</span>
                  
                  <span className="local-clock" title={localTimezone}>
                    {clockNow.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', timeZone: localTimezone })}
                    {' · '}
                    {clockSnapshot.time}
                    {' · '}
                    {clockSnapshot.period}
                  </span>
                </div>
                <div className="daily-intelligence-heading">
                  <span className="micro daily-intelligence-kicker">YOUR LIFE PULSE</span>
                  <label className="daily-voice-control">
                    <span>VOICE</span>
                    <select aria-label="Life Pulse personality" value={roastMode} onChange={event => setRoastMode(normalizeRoastMode(event.target.value))}>
                      <option value="off">Calm</option>
                      <option value="playful">Playful</option>
                      <option value="sharp">Sharp</option>
                    </select>
                  </label>
                </div>
                <h2>{dailyZinger}</h2>
                <p className="return-brief" aria-label="Continue from your real progress">{sealedToday ? (sealedRecordForToday ? `${sealedRecordForToday.completed}/${sealedRecordForToday.total} moves completed · ${displayedTodayLanes.length}/7 lanes recorded. Your day is saved.` : 'Your day is saved.') : history.length > 0 ? 'Your record comes with you. Choose one useful move for today.' : 'One honest action gives your next day something to build on.'}</p>
              </div>

              <div ref={coverageDonutRef} className={`score-stack ${coverageDonutVisible ? 'metric-rings-visible' : ''}`}>
                <div
                  key={`score-donut-${visualPulse}`}
                  className={`donut donut-score ${coverageDonutVisible ? 'donut-in-view' : ''}`}
                  style={
                    {
                      '--progress': `${life.score}%`,
                      '--progress-angle': `${life.score * 3.6}deg`,
                      '--cap-opacity': life.score > 0 ? 1 : 0,
                    } as CSSProperties
                  }
                >
                  <span className="donut-fluid" aria-hidden="true" />
                  <div className="donut-core">
                    <b>{life.score}</b>
                    <span>Life Score</span>
                    <small>
                      {lastSeal
                        ? `Last seal ${lastSeal.scoreDelta >= 0 ? '+' : ''}${lastSeal.scoreDelta}`
                        : todayCompleted || todayMissed || challengeDone
                          ? todayImpact === 0
                            ? 'No projected movement'
                            : `${todayImpact >= 0 ? '+' : ''}${todayImpact} projected on seal`
                          : 'No score movement yet'}
                    </small>
                    <small className="score-meaning">Follow-through, not a grade of you</small>
                  </div>
                </div>
                <div
                  className={`donut coverage-donut balance-donut ${coverageDonutVisible ? 'donut-in-view' : ''}`}
                  style={
                    {
                      '--coverage-angle': `${displayCoverageAngle}deg`,
                      '--cap-opacity': lifeCoverage.count > 0 ? 1 : 0,
                    } as CSSProperties
                  }
                >
                  <span className="donut-fluid" aria-hidden="true" />
                  <div className="donut-core">
                    <b>{lifeCoverage.percentage}%</b>
                    <span>Life Balance</span>
                    <small>{lifeCoverage.count}/7 lanes</small>
                    <small className="donut-evidence-days">{lifeCoverage.evidenceDays} sealed day{lifeCoverage.evidenceDays === 1 ? '' : 's'} in window</small>
                  </div>
                </div>
              </div>
              <div className="return-status-line" aria-label="Your earned progress">
                <span><Trophy size={16} aria-hidden="true" /><b>{xp.toLocaleString()} XP</b><small>Level {level}</small></span>
                <span><Flame size={16} aria-hidden="true" /><b>{streak} day{streak === 1 ? '' : 's'}</b><small>Sealed streak</small></span>
              </div>
                <div className="hero-decision">
                  <div>
                    <span className="micro">THE MOVE</span>
                    <strong>{sealedToday ? 'Carry your progress forward.' : decision.title}</strong>
                    <p>{sealedToday ? 'Your next local day starts with this record.' : decision.why}</p>
                  </div>
                  <button className="primary pulse-cta" onClick={() => sealedToday ? setTab('journey') : actOnRecommendation()}>
                    <Rocket size={18} />
                    {sealedToday ? 'Review my progress' : 'Do this next'}
                  </button>
                </div>
            </section>
            )}

            {isFirstUse && recoveryBrief && !tasks.length && (
              <details className="first-use-recovery glass panel compact-reset-receipt" aria-label="Your three-part recovery decision">
                <summary><span className="eyebrow"><Sparkles size={16} /> YOUR RESET IS READY · {recoveryBrief.remainingMinutes} MIN</span><strong>{recoveryBrief.protect}</strong><small>View your Park / Protect / Do Next decision</small></summary>
                <div className="first-use-recovery-grid">
                  <article className="park">
                    <span className="first-use-recovery-icon"><RotateCcw size={28} /></span>
                    <span>PARK</span>
                    <strong>{recoveryBrief.park}</strong>
                  </article>
                  <article className="protect">
                    <span className="first-use-recovery-icon"><ShieldCheck size={28} /></span>
                    <span>PROTECT</span>
                    <strong>{recoveryBrief.protect}</strong>
                  </article>
                  <article className="move">
                    <span className="first-use-recovery-icon"><Target size={28} /></span>
                    <span>DO NEXT · {recoveryBrief.remainingMinutes} MIN</span>
                    <strong>{recoveryBrief.nextMove}</strong>
                  </article>
                </div>
                <p>Your move is ready below. Save it if it fits, then go try it.</p>
              </details>
            )}

            {!isFirstUse && closeWindow && !sealedToday && (
              <section className={`day-close-strip glass ${sealedToday ? 'sealed' : pendingOutcomes ? 'needs-outcome' : ''}`}>
                <div>
                  <span className="micro">{sealedToday ? 'DAY SEALED' : 'DAY CLOSE'}</span>
                  <strong>
                    {sealedToday
                      ? 'Your result is locked in.'
                      : pendingOutcomes
                        ? `${pendingOutcomes} move${pendingOutcomes === 1 ? '' : 's'} still need an outcome.`
                        : 'Your day is ready to be closed.'}
                  </strong>
                  <p>
                    {sealedToday
                      ? `Life Score carries forward. This local day cannot be sealed again until the next local day begins.${history[0]?.localTime ? ` Sealed at ${history[0].localTime}${history[0].timezone ? ` (${history[0].timezone})` : ''}.` : ''}`
                      : pendingOutcomes
                        ? 'Did it or didn’t do it. Honest outcomes make the next recommendation sharper.'
                        : 'Seal when today is genuinely done so the result can become evidence.'}
                  </p>
                </div>
                {!sealedToday && (
                  <button
                    className="secondary"
                    onClick={() => document.getElementById('today-plan')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                  >
                    {pendingOutcomes ? 'Finish the check-in' : 'Seal my day'}
                  </button>
                )}
              </section>
            )}

            {!sealedToday && <section id="today-plan" className={`glass panel plan-panel ${isFirstUse ? 'first-use-plan-panel' : ''}`}>
              <div className="section-head">
                <div>
                  <div className="eyebrow">TODAY'S PLAN</div>
                  <h3>{isFirstUse ? (tasks.length > 0 ? (todayCompleted > 0 ? 'Your progress is real.' : 'Your first move is saved.') : (resetRequested && resetIntent ? (recoveryBrief ? 'Your recovery move is ready.' : 'Your reset is ready.') : 'Start with one real move.')) : 'What matters today?'}</h3>
                  <p className={isFirstUse ? 'first-use-plan-copy' : undefined}>
                    {isFirstUse
                      ? tasks.length > 0
                        ? 'Record what really happens when you return.'
                        : resetRequested && resetIntent
                          ? recoveryBrief ? 'Your next action is ready. Save it if it fits, then try it.' : 'Make the suggested move yours, then try it.'
                          : 'Complete one real move to earn +15 XP.'
                      : 'Keep the important few visible.'}
                  </p>
                </div>
                {sealedToday && (
                  <p className="sealed-day-note">Saved for your next day. Review it in Replay.</p>
                )}
                {timezoneSealBlocked && (
                  <p className="seal-timezone-note" role="status">
                            A recent seal used {serverSealStatus?.lastTimezone || 'another timezone'}.
                            {serverSealStatus?.availableAt
                              ? ` You can change zones again after ${new Date(serverSealStatus.availableAt).toLocaleString(undefined, { timeZone: localTimezone })}.`
                              : ' Keep that timezone until its next local day or wait for the server cooldown.'}
                  </p>
                )}
              </div>

              {isFirstUse && todayCompleted > 0 && (
                <section className="first-win-receipt" aria-label="Your first progress receipt" aria-live="polite">
                  <div className="first-win-icon"><Trophy size={27} /></div>
                  <div><span className="micro">PROOF, NOT A PROMISE</span><h3>{todayCompleted === 1 ? 'You showed up for yourself.' : `${todayCompleted} real wins today.`}</h3>
                    <p><b>Recorded:</b> {tasks.filter(isDidTask)[todayCompleted - 1]?.text}</p>
                    <p><b>+{tasks.filter(task => isDidTask(task) && xpLedger.rewardedTaskIds.includes(task.id)).length * XP_PER_COMPLETED_MOVE} XP</b> · {todayLanes.join(', ') || 'your chosen lane'} practice.</p>
                    {resetRecordedLine && <p className="first-win-voice">{resetRecordedLine}</p>}
                    <strong>{pendingOutcomes ? 'Resolve the remaining moves honestly when you are ready.' : 'Seal when you’re done. Tomorrow builds on this win.'}</strong>
                    <label className="first-win-voice-control"><span>Life Pulse voice</span><select aria-label="Life Pulse personality" value={roastMode} onChange={event => setRoastMode(normalizeRoastMode(event.target.value))}><option value="off">Calm</option><option value="playful">Playful</option><option value="sharp">Sharp</option></select></label>
                  </div>
                </section>
              )}
              {isFirstUse && todayMissed > 0 && !todayCompleted && <p className="first-win-neutral" role="status">You recorded what actually happened. That is useful evidence. Make the next move smaller if it helps; no XP was removed.</p>}
                {(!isFirstUse || ((tasks.length > 0 || challengeDone) && pendingOutcomes === 0)) && (
                  <button className="primary seal-action" onClick={() => void sealDay()} disabled={sealedToday || timezoneSealBlocked || sealBusy || (!tasks.length && !challengeDone)}>
                    <CheckCircle2 size={18} />
                    {sealBusy
                      ? 'Saving seal…'
                      : sealedToday
                      ? 'Day Already Sealed'
                      : timezoneSealBlocked
                        ? 'Seal Temporarily Locked'
                      : pendingOutcomes > 0
                        ? 'Finish the check-in'
                        : challengeDone && !tasks.length
                          ? 'Seal Verified Day'
                          : tasks.length
                            ? 'Seal My Day'
                            : 'Add a Move to Seal'}
                  </button>
                )}


              {!isFirstUse && pendingOutcomes > 0 && !sealedToday && (
                <div className="honest-close-reminder">
                  <div>
                    <span className="micro">HONEST CLOSE</span>
                    <strong>{pendingOutcomes} move{pendingOutcomes === 1 ? '' : 's'} still need an outcome.</strong>
                    <p>Did it or didn’t do it. Both answers improve the Engine; only pretending leaves the picture blurry.</p>
                  </div>
                  <button className="secondary" onClick={() => document.querySelector('.tasks')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}>
                    Resolve outcomes
                  </button>
                </div>
              )}

              {composerNudge && !sealedToday && <div className="composer-nudge" role="status">{composerNudge}</div>}

              {!sealedToday && <div className={`add-row ${futureSelf.profile.setupComplete ? "future-self-add-row" : ""}`}>
                <div className="mission-input-shell">
                  <input
                    value={draft}
                    onChange={event => {
                      const next = event.currentTarget.value;
                      setDraft(next);
                      if (next.length >= draft.length && next.length > 0) {
                        const id = ++typingSparkCounterRef.current;
                        const caret = event.currentTarget.selectionStart ?? next.length;
                        const glyphs = ['✨', '⚡', '💎', '🌱', '✦'];
                        const left = Math.max(4, Math.min(92, 4 + (caret / Math.max(1, next.length)) * 88));
                        setTypingSparks(current => [...current.slice(-5), { id, glyph: glyphs[id % glyphs.length], character: [...next][Math.max(0, caret - 1)] || '✦', left }]);
                        window.setTimeout(() => setTypingSparks(current => current.filter(item => item.id !== id)), 820);
                      }
                    }}
                    onKeyDown={event => {
                      if (event.key === 'Enter') add();
                    }}
                    id="mission-first-input"
                    disabled={sealedToday}
                    aria-label="Your next real move"
                    className="mission-draft-input"
                    placeholder="My next real move…"
                  />
                  <span className="typing-spark-layer" aria-hidden="true">
                    {typingSparks.map(spark => <span className="typing-spark" key={spark.id} style={{ left: `${spark.left}%` }}><b>{spark.character}</b><i>{spark.glyph}</i></span>)}
                  </span>
                </div>
                <select
                  value={area}
                  onChange={event => setArea(event.target.value as Area)}
                  aria-label="Life area"
                >
                  {areas.map(item => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
                {futureSelf.profile.setupComplete && draft.trim() && (() => {
                  const reading = classifyFutureSelfTask(draft, area);
                  const label = CHARACTER_ATTRIBUTES.find(item => item.id === reading.attribute)?.label || 'Discipline';
                  return <div className="future-self-auto-read" aria-live="polite"><span>AUTO-READ</span><strong>{label}</strong><small>{reading.confidence === 'lane-only' ? 'Based on selected life lane' : 'Based on task wording'}</small></div>;
                })()}
                {!isFirstUse && (
                  <select
                    value={priority}
                    onChange={event => setPriority(event.target.value as Priority)}
                    aria-label="Priority"
                  >
                    <option value="low">Flexible</option>
                    <option value="medium">Important</option>
                    <option value="high">Critical</option>
                  </select>
                )}
                <button key={addAnimationKey} disabled={sealedToday} className={`primary mission-add-button ${missionAddGlowLevel ? 'mission-add-button-lit' : ''}`} style={{ boxShadow: `0 0 ${18 + missionAddGlowLevel * 4}px rgba(89, 221, 255, ${0.12 + missionAddGlowLevel * 0.055}), 0 0 ${12 + missionAddGlowLevel * 2}px rgba(92, 230, 178, ${0.12 + missionAddGlowLevel * 0.025})` }} onClick={add}>
                  <Plus size={18} />
                  {isFirstUse ? 'Save my move' : 'Add Mission'}
                </button>
              </div>}
              <div className="xp-onramp" aria-label="Your XP and level progress">
                <div className="xp-onramp-top">
                  <span>LEVEL {level}</span>
                  <strong>{(xp % XP_PER_LEVEL).toLocaleString()} / {XP_PER_LEVEL} XP</strong>
                </div>
                <div className="xp-onramp-track"><i style={{ width: `${levelProgress}%` }} /></div>
                <div className="xp-onramp-bottom">
                  <span>{xp === 0 ? 'Your first completed mission earns +15 XP and the First Move milestone.' : 'Every completed mission adds +15 XP.'}</span>
                  <details>
                    <summary>How XP grows</summary>
                    <p>Completed mission: +{XP_PER_COMPLETED_MOVE} XP. Verified challenge: +{XP_PER_CHALLENGE_COMPLETION} XP. Sealing a real day: +{XP_PER_SEALED_DAY} XP. Every {XP_PER_LEVEL} XP unlocks another level. Honest misses never remove XP.</p>
                  </details>
                </div>
              </div>

              {!sealedToday && <details className="mission-time-option">
                <summary>{intendedTime ? `Intended time set · ${intendedTime}` : 'Add an intended time (optional)'}</summary>
                <label htmlFor="mission-intended-time">A time you choose, not a calendar booking</label>
                <input id="mission-intended-time" type="time" value={intendedTime} onChange={event => setIntendedTime(event.target.value)} />
              </details>}

              {!isFirstUse && !sealedToday && <details className="daily-plan-guidance"><summary>Ideas for today &amp; Future Self</summary>
                <span className="micro">
                  {clockSnapshot.period === 'Morning'
                    ? 'MORNING DIRECTION'
                    : clockSnapshot.period === 'Afternoon'
                      ? 'PROTECT THE REST OF TODAY'
                      : clockSnapshot.period === 'Evening'
                        ? 'CLOSE THE IMPORTANT LOOPS'
                        : 'MAKE TOMORROW EASIER'}
                </span>
                <strong>
                  {clockSnapshot.period === 'Morning'
                    ? 'Give today a direction before distractions choose one for you.'
                    : clockSnapshot.period === 'Afternoon'
                      ? 'Your day is already moving. Make the remaining time count.'
                      : clockSnapshot.period === 'Evening'
                        ? 'Before today disappears, decide what still deserves your attention.'
                        : 'Keep tonight light. Leave one clear starting point for tomorrow.'}
                </strong>
                <p>
                  {clockSnapshot.period === 'Morning'
                    ? 'Choose one to three real outcomes, give them a realistic time, and leave room for life to happen.'
                    : clockSnapshot.period === 'Afternoon'
                      ? 'Protect the next useful block of time. You can still adjust the plan without pretending the morning went differently.'
                      : clockSnapshot.period === 'Evening'
                        ? 'Record what matters, resolve what happened, and avoid filling the evening with a fantasy schedule.'
                        : 'Capture only what must not slip. You do not owe the planner a full catch-up session tonight.'}
                </p>
                <small>Plan the important parts of your day—not every minute. Your time belongs to you.</small>
                {futureSelf.profile.setupComplete && (
                  <div className="future-self-today-focus">
                    <span className="micro">ONE DELIBERATE STEP TOWARD FUTURE YOU</span>
                    <strong>{todayFutureSelfCommitment ? CHARACTER_ATTRIBUTES.find(item => item.id === todayFutureSelfCommitment.attribute)?.label : futureSelf.profile.activeAttributes.map(id => CHARACTER_ATTRIBUTES.find(item => item.id === id)?.label).filter(Boolean).join(' · ')}</strong>
                    <p>{todayFutureSelfCommitment ? todayFutureSelfCommitment.action : 'Choose one action that gives one of your three active attributes a real practice rep today. This is a direction, not a literal percentage score.'}</p>
                    {todayFutureSelfCommitment && !sealedToday && (
                      <button type="button" className="secondary future-self-use-commitment" onClick={() => {
                        setDraft(todayFutureSelfCommitment.action);
                        setSelectedCharacterAttribute(todayFutureSelfCommitment.attribute);
                        const laneForAttribute: Record<FutureSelfAttributeId, Area> = {
                          appearance: 'Health', intelligence: 'Learning', wealth: 'Finance',
                          socialAbility: 'Relationships', discipline: 'Work',
                        };
                        setArea(laneForAttribute[todayFutureSelfCommitment.attribute]);
                        document.getElementById('today-plan')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        setToast('Your Future Self practice is ready to become a real mission. Review it and add it when it fits.');
                        haptic(12);
                      }}>Use as today's mission</button>
                    )}
                  </div>
                )}
              </details>}


              {optimizationNote && (
                  <div className="optimization-note ai-reveal">
                    <span className="micro">OPTIMIZATION APPLIED</span>
                    <strong>{optimizationNote}</strong>
                  </div>
                )}

                {tasks.length > 9 && (
                  <div className="load-warning">
                  <ShieldCheck size={17} />
                  <span>
                    Your plan is heavy. That is exactly when <b>Optimize My Day</b>
                    becomes useful — it protects three moves without deleting the rest.
                  </span>
                </div>
              )}

              <div className="tasks">
                {tasks.map(task => (
                  <div
                    key={task.id}
                    className={`task ${isDidTask(task) ? 'done' : ''} ${isMissedTask(task) ? 'missed' : ''} ${task.protected ? 'protected' : ''} ${task.id === lastAddedTaskId ? 'task-just-added' : ''}`}
                  >
                    <button
                      className={`outcome-button outcome-missed ${isMissedTask(task) ? 'selected' : ''}`}
                      disabled={!isPendingTask(task)}
                      aria-label={`Mark ${task.text} as didn’t do it`}
                      onClick={() => markTaskOutcome(task.id, 'missed')}
                    >
                      <X size={16} />
                      <span>Didn't do it</span>
                    </button>

                    <div className="task-copy">
                      <strong>{task.text}</strong>
                      <span>
                        {task.area} · {task.priority}
                        {task.developmentAttribute ? ' · Builds ' + (CHARACTER_ATTRIBUTES.find(item => item.id === task.developmentAttribute)?.label || 'character development') : ''}
                        {task.protected ? ' · Protected' : ''}
                      </span>
                      <small className="task-time-evidence">
                        {task.intendedTime ? `Planned for ${task.intendedTime}` : 'No intended time'}
                        {task.localDate ? ` · recorded ${task.localDate}` : ''}
                        {task.localTime ? ` at ${task.localTime}${task.timezone ? ` (${task.timezone})` : ''}` : task.outcome !== 'pending' ? ' · Time not recorded' : ''}
                      </small>
                      <div className="task-copy-footer">
                        <span className={isPendingTask(task) ? 'task-pending' : isDidTask(task) ? 'task-did' : 'task-missed'}>
                          {isPendingTask(task)
                            ? 'Outcome required before close'
                            : isDidTask(task)
                              ? 'Did it · recorded'
                              : 'Missed · recorded honestly'}
                        </span>
                        {isPendingTask(task) && (
                          <button
                            className="delete-button"
                            aria-label={`Remove ${task.text}`}
                            onClick={() => deleteTask(task.id)}
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                    </div>

                    <button
                      className={`outcome-button outcome-did ${isDidTask(task) ? 'selected' : ''}`}
                      disabled={!isPendingTask(task)}
                      aria-label={`Mark ${task.text} as did it`}
                      onClick={() => markTaskOutcome(task.id, 'did')}
                    >
                      <Check size={16} />
                      <span>Did it</span>
                    </button>
                  </div>
                ))}
                {!tasks.length && !isFirstUse && !sealedToday && (
                  <div className="empty-state">
                    <Target size={24} />
                    <strong>{sealedToday ? 'Today is sealed.' : isFirstUse ? 'Your first win begins here.' : 'Nothing is scheduled yet.'}</strong>
                    <span>{sealedToday ? 'Your result is already part of Life Pulse memory.' : isFirstUse ? 'A complete schedule is not required. Add only what matters now.' : 'Add the moves you actually plan to make today.'}</span>
                  </div>
                )}
              </div>

              {!isFirstUse && carryoverTasks.length > 0 && (
                <section className="carryover-shelf" aria-label="Saved moves from earlier plans">
                  <details>
                    <summary>
                      <span>Saved from an earlier plan</span>
                      <b>{carryoverTasks.length}</b>
                    </summary>
                    <p className="carryover-intro">This is not a catch-up list. Nothing here is required today. Bring a move back only if it still matters; old outcomes never count as today's win.</p>
                    <div className="carryover-list">
                      {carryoverTasks.slice(-30).reverse().map(task => (
                        <article className="carryover-item" key={task.id}>
                          <div className="carryover-copy">
                            <strong>{task.text}</strong>
                            <small>{task.area} · {task.outcome === 'did' ? 'marked did before the earlier plan was closed' : task.outcome === 'missed' ? 'previously marked missed' : 'left unresolved'}</small>
                          </div>
                          <div className="carryover-actions">
                            {sealedToday ? (
                              <span className="carryover-available">Available tomorrow</span>
                            ) : (
                              <button className="secondary" onClick={() => bringCarryoverForward(task.id)}>Bring into today</button>
                            )}
                            <button className="quiet-remove" aria-label={`Remove ${task.text} from saved earlier moves`} onClick={() => removeCarryoverTask(task.id)}>Remove</button>
                          </div>
                        </article>
                      ))}
                      {carryoverTasks.length > 30 && <p className="carryover-intro">Showing the 30 most recently saved moves. Older records remain saved.</p>}
                    </div>
                  </details>
                </section>
              )}

              {!isFirstUse && (
                <>
                  <div className="plan-footer">
                    <div>
                      <span className="micro">TODAY'S SIGNAL</span>
                      <strong>{displayedTodayLanes.length}/7 life areas registered a verified signal{sealedToday ? ' in the sealed record' : ''}</strong>
                    </div>
                    <div className="coverage-dots" aria-label="Today's life area coverage">
                      {areas.map(item => (
                        <span key={item} className={displayedTodayLanes.includes(item) ? 'covered' : ''} title={item} />
                      ))}
                    </div>
                    <p>You do <b>not</b> need all seven every day. Life Pulse watches the week so important parts of life do not quietly disappear.</p>
                  </div>
                  {!sealedToday && <textarea
                    disabled={sealedToday}
                    value={reflection}
                    onChange={event => setReflection(event.target.value)}
                    placeholder="End-of-day reflection (optional): what worked, what changed, what should tomorrow learn?"
                  />}
                </>
              )}
            </section>}
            {!isFirstUse && (
              <details className="glass panel daily-deep-details" aria-label="Evidence and patterns">
                <summary><span>Read my evidence &amp; patterns</span><small>{lifeCoverage.evidenceDays} sealed days</small></summary>
                <div className="daily-deep-content">
                  {resetRecordedLine && (displayedTodayCompleted === 0 || displayedTodayMissed > 0) && <p className="daily-protection-voice">{resetRecordedLine}</p>}
                  <p>{daily.detail}</p>
                  <p>{dailyRoutinePrompt}</p>
                <details className="daily-evidence-disclosure">
                  <summary><span>See the evidence</span><small>{lifeCoverage.count}/7 lanes · {lifeCoverage.evidenceDays} sealed days</small></summary>
                  <p>{dailyReceipt}</p>
                </details>
              <div className="metric-meaning-grid">
                <article className="metric-meaning-card score-meaning-card">
                  <div className="metric-meaning-kicker"><span>WHAT LIFE SCORE MEANS</span><b>{lifeScoreReading.label}</b></div>
                  <strong>{lifeScoreReading.headline}</strong>
                  <p>{lifeScoreReading.meaning}</p>
                  <div className="metric-trend-row"><span>SEALED SCORE TRACE · LAST 14 DAYS</span><span>{scoreTrendPoints.length ? `${scoreTrendPoints.length} points` : 'Awaiting first seal'}</span></div>
                  {scoreTrendPoints.length >= 2 ? (
                    <svg className="metric-trend-chart" viewBox="0 0 240 42" role="img" aria-label="Dotted line chart of Life Score across recent sealed days">
                      <polyline points={scoreTrendPath} fill="none" stroke="#59ddff" strokeWidth="2.5" strokeDasharray="4 5" strokeLinecap="round" strokeLinejoin="round" />
                      {scoreTrendPoints.map((point, index) => <circle key={`score-point-${index}`} cx={point.x} cy={point.y} r="2.3" fill="#9beeff" />)}
                    </svg>
                  ) : <small className="metric-trend-empty">The trend line appears after at least two sealed days.</small>}
                </article>
                <article className="metric-meaning-card balance-meaning-card">
                  <div className="metric-meaning-kicker"><span>WHAT LIFE BALANCE MEANS</span><b>{lifeBalanceReading.label}</b></div>
                  <strong>{lifeBalanceReading.headline}</strong>
                  <p>{lifeBalanceReading.meaning}</p>
                  <div className="metric-trend-row"><span>7-DAY LANE TRACE · LAST 14 SEALS</span><span>{balanceTrendPoints.length ? `${balanceTrendPoints.length} points` : 'Starting at zero'}</span></div>
                  {balanceTrendPoints.length >= 2 ? (
                    <svg className="metric-trend-chart" viewBox="0 0 240 42" role="img" aria-label="Dotted line chart of seven-day Life Balance coverage">
                      <polyline points={balanceTrendPath} fill="none" stroke="#5ce6b2" strokeWidth="2.5" strokeDasharray="3 5" strokeLinecap="round" strokeLinejoin="round" />
                      {balanceTrendPoints.map((point, index) => <circle key={`balance-point-${index}`} cx={point.x} cy={point.y} r="2.3" fill="#a5f2d8" />)}
                    </svg>
                  ) : <small className="metric-trend-empty">The first Balance point appears when a day is sealed.</small>}
                </article>
              </div>
              <div className="metric-ledger-row">
                <article><div><span>XP · VERIFIED PRACTICE</span><strong>{xp.toLocaleString()}</strong></div><b>{xpReading.label}</b><p>{xpReading.meaning}</p></article>
                <article><div><span>STREAK · SEALED DAYS</span><strong>{streak}</strong></div><b>{streakReading.headline}</b><p>{streakReading.meaning}</p></article>
              </div>
              <div className={`pulse-engine-coach pulse-engine-${pulseCoach.tone}`}>
                <div className="pulse-engine-coach-top"><span>LOCAL PULSE ENGINE · {pulseLearning.confidence.toUpperCase()} CONFIDENCE</span><b>LEARNING FROM REAL OUTCOMES</b></div>
                <strong>{pulseCoach.headline}</strong>
                <p>{pulseCoach.detail}</p>
                {todayIntentSummary.length > 0 && <small>Task wording signals: {todayIntentSummary.join(' · ')}. The life lane you selected remains authoritative.</small>}
                {pulseLearning.trendPoints !== null && <small>Recent completion rate is {Math.abs(pulseLearning.trendPoints)} points {pulseLearning.trendPoints >= 0 ? 'above' : 'below'} the previous sealed window.</small>}
              </div>
                <details className="daily-question-disclosure">
                  <summary>What is still uncertain?</summary>
                  <p>{dailyOpenLoop}</p>
                  {!premiumActive && (
                    <div className="premium-open-loop">
                      <strong>PREMIUM · THE DEEPER READ</strong>
                      <p>Deep Expert compares real options and opportunity costs. Pattern Replay tests what keeps repeating as your record grows.</p>
                      <button className="secondary" onClick={() => setTab('premium')}>See Premium</button>
                    </div>
                  )}
                </details>
                <div className="signal-line">{feedbackText}</div>
                </div>
              </details>
            )}
            {!isFirstUse && history.length > 0 && sharedPulseFeed && (
              <details className="glass panel shared-pulse-feed" aria-label="Shared Life Pulse feed">
                <summary>Optional inspiration for today</summary>
                <div className="section-head compact">
                  <div>
                    <div className="eyebrow">SHARED PULSE FEED</div>
                    <h3>A fresh signal for today</h3>
                    <p>Three optional reflection prompts from Life Pulse’s built-in daily engine.</p>
                  </div>
                  <small>Built-in · no AI allowance used</small>
                </div>
                <div className="shared-pulse-feed-grid">
                  {sharedPulseFeed.cards.map(card => (
                    <article key={card.title}>
                      <strong>{card.title}</strong>
                      <p>{card.text}</p>
                    </article>
                  ))}
                </div>
              </details>
            )}
            {isFirstUse && (
              <section className="glass panel first-use-pulse-panel" aria-labelledby="first-use-pulse-title">
                <div className="section-head compact">
                  <div>
                    <span className="eyebrow">YOUR PULSE · DAY ONE</span>
                    <h3 id="first-use-pulse-title">Your progress, made visible.</h3>
                    <p>These meters move with real outcomes, not app opens.</p>
                  </div>
                </div>
                <div ref={coverageDonutRef} className={`score-stack first-use-score-stack ${coverageDonutVisible ? 'metric-rings-visible' : ''}`}>
                  <div
                    key={`first-use-score-donut-${visualPulse}`}
                    className={`donut donut-score ${coverageDonutVisible ? 'donut-in-view' : ''}`}
                    style={
                      {
                        '--progress': `${life.score}%`,
                        '--progress-angle': `${life.score * 3.6}deg`,
                        '--cap-opacity': life.score > 0 ? 1 : 0,
                      } as CSSProperties
                    }
                  >
                    <span className="donut-fluid" aria-hidden="true" />
                    <div className="donut-core">
                      <b>{life.score}</b>
                      <span>Life Score</span>
                      <small>{lastSeal ? `Last seal ${lastSeal.scoreDelta >= 0 ? '+' : ''}${lastSeal.scoreDelta}` : 'Starting baseline'}</small>
                      <small className="score-meaning">Follow-through, not a grade of you</small>
                    </div>
                  </div>
                  <div
                    className={`donut coverage-donut balance-donut ${coverageDonutVisible ? 'donut-in-view' : ''}`}
                    style={
                      {
                        '--coverage-angle': `${displayCoverageAngle}deg`,
                        '--cap-opacity': lifeCoverage.count > 0 ? 1 : 0,
                      } as CSSProperties
                    }
                  >
                    <span className="donut-fluid" aria-hidden="true" />
                    <div className="donut-core">
                      <b>{lifeCoverage.percentage}%</b>
                      <span>Life Balance</span>
                      <small>{lifeCoverage.count}/7 lanes</small>
                      <small className="donut-evidence-days">{lifeCoverage.evidenceDays} sealed day{lifeCoverage.evidenceDays === 1 ? '' : 's'} in window</small>
                    </div>
                  </div>
                </div>
                <details className="first-use-meter-detail"><summary>What these rings measure</summary><div className="first-use-meter-explainers">
                  <div><b>LIFE SCORE</b><span>A starting measure of recorded follow-through. It moves when you complete or honestly resolve real actions and seal your day.</span></div>
                  <div><b>LIFE BALANCE</b><span>Weekly coverage across seven life areas. It grows when completed actions touch different areas; you do not need all seven every day.</span></div>
                </div></details>
              </section>
            )}


            {!isFirstUse && (
            <>
            <section className={history.length ? "grid2" : "grid2 grid2-single"}>
              <div className="glass panel challenge-panel">
                <div className="eyebrow">GLOBAL DAILY CHALLENGE</div>
                <div className="challenge-title-row">
                  <div>
                    <h3>{challenge.title}</h3>
                    <p>{challenge.detail}</p>
                  </div>
                  <span className="challenge-badge">{challenge.area}</span>
                </div>
                <div className="why">
                  <span className="micro">WHY IT FITS TODAY</span>
                  <strong>
                    It supports your current {mode.toLowerCase()} strategy and
                    gives the Engine another real signal.
                  </strong>
                </div>
                <div className="challenge-development-read">
                  <div><span>{CHARACTER_ATTRIBUTES.find(item => item.id === challengeDevelopmentRead.attribute)?.icon}</span><div><b>WHAT THIS TRAINS · {CHARACTER_ATTRIBUTES.find(item => item.id === challengeDevelopmentRead.attribute)?.label}</b><p>{challengeDevelopmentRead.purpose}</p></div></div>
                  <p>{challengeDone ? challengeDevelopmentRead.completionMeaning : 'Completing this challenge gives you one verified practice rep. It does not claim you have mastered the attribute.'}</p>
                </div>
                {challengeStart && !challengeDone && challenge.minutes > 0 && (
                  <div className="challenge-timer">
                    <Clock3 size={18} />
                    <strong>
                      {Math.floor(challengeRemaining / 60)
                        .toString()
                        .padStart(2, '0')}
                      :
                      {Math.floor(challengeRemaining % 60)
                        .toString()
                        .padStart(2, '0')}
                    </strong>
                    <span>
                      {challengeRemaining > 0 ? 'Commitment in progress' : 'Ready to finish'}
                    </span>
                  </div>
                )}
                <div className="button-row">
                  {challengeJoined && !challengeDone && challenge.id !== 'three' && (
                    <div className="challenge-check">
                      {(!challenge.minutes || challengeRemaining <= 0) && (
                        <input
                          value={challengeProof}
                          maxLength={160}
                          onChange={event => {
                            const value = event.target.value;
                            setChallengeProof(value);
                            write(KEY + '-challenge', {
                              date: today(),
                              challengeId: challenge.id,
                              joined: challengeJoined,
                              start: challengeStart,
                              proof: value,
                              completed: false,
                            } satisfies ChallengeProgress);
                          }}
                          placeholder={
                            challenge.id === 'tomorrow'
                              ? 'What did you do to make tomorrow easier?'
                              : challenge.id === 'connection'
                                ? 'Who did you reach out to, and how?'
                                : 'What did you actually complete?'
                          }
                          aria-label="Challenge self-check"
                        />
                      )}
                      <span className="micro">SELF-CHECK</span>
                      <p>
                        {challenge.minutes
                          ? challengeRemaining > 0
                            ? 'When the timer finishes, write one honest line about what you did.'
                            : 'Timer complete. One honest line turns the commitment into a recorded win.'
                          : 'A challenge claim is only recorded after you describe the action you actually took.'}
                      </p>
                    </div>
                  )}

                  {challengeJoined && !challengeDone && challenge.id === 'three' && (
                    <div className="challenge-check">
                      <span className="micro">REQUIREMENT</span>
                      <strong>{todayLanes.length}/3 life lanes completed</strong>
                      <p>Complete wins in three different areas before claiming this challenge.</p>
                    </div>
                  )}

                  <button
                    className="secondary"
                    disabled={sealedToday || challengeDone || (challengeJoined && challenge.minutes > 0 && challengeRemaining > 0)}
                    onClick={completeChallenge}
                  >
                    {sealedToday ? 'Day sealed · challenge closed' : challengeDone
                      ? 'Completed today'
                      : !challengeJoined
                        ? challenge.minutes
                          ? `Join & start ${challenge.minutes}-minute challenge`
                          : 'Join today’s challenge'
                        : challenge.id === 'three'
                          ? `Claim challenge win · ${todayLanes.length}/3 lanes`
                          : challenge.minutes && challengeRemaining > 0
                            ? 'Keep going'
                            : 'Claim challenge win'}
                  </button>
                  <button className="secondary" onClick={() => share('challenge')}>
                    <Share2 size={16} />
                    Challenge a friend
                  </button>
                </div>
              </div>

              {history.length > 0 && (
              <div id="daily-handoff" className="glass panel handoff-panel">
                <div className="eyebrow">THE DAILY HANDOFF</div>
                {history.length ? (
                  <>
                    <h3>{handoffHeadline(
                      history[0].scoreDelta,
                      history[0].areas,
                      daySeed() + history[0].score
                    )}</h3>
                    <p>
                      Last seal: <b>{history[0].completed}/{history[0].total}</b> completed,
                      Life Score moved {history[0].scoreDelta >= 0 ? '+' : ''}
                      {history[0].scoreDelta}, and {history[0].areas.length}/7 life lanes
                      registered a win. The Engine is carrying those results into the next plan.
                    </p>
                    <div className="handoff-action">
                      <span className="micro">NEXT-DAY STRATEGY</span>
                      <strong>
                        {tomorrowPlan(
                          [],
                          history,
                          history[0].scoreDelta,
                          history[0].areas,
                          history[0].total,
                          history[0].reflection
                        )}
                      </strong>
                    </div>
                    <div className="handoff-row">
                      <div>
                        <span className="micro">LAST SIGNAL</span>
                        <strong>{history[0].mode}</strong>
                      </div>
                      <div>
                        <span className="micro">NEXT STAGE</span>
                        <strong>{evidenceStage(history, pulseStartedOn, clockSnapshot.date).label}</strong>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <h3>Your first day starts the loop.</h3>
                    <p>
                      Pick one real move, record what happened, and seal the day when it is useful. Tomorrow's handoff will use that actual outcome; after more sealed days, Life Pulse can compare what repeats. Nothing is inferred from days you missed.
                    </p>
                  </>
                )}
              </div>
              )}
            </section>

            <details className="expert-disclosure">
              <summary>Ask Life Pulse · Optional second opinion</summary>
              <div className="expert-panel-content">
                <section className="glass panel expert-panel">
                  <div className="eyebrow">PULSE EXPERT</div>
                  <h3>Reason from the evidence, not the headline.</h3>
                  <p>
                    Pulse Expert looks at your live workload, outcomes, lanes and
                    history instead of repeating the hero recommendation.
                  </p>
                  <div className="expert-observations">
                    <div>
                      <span className="micro">WHAT I SEE</span>
                      <strong>
                        {sealedToday && history[0]
                          ? `Last seal: ${history[0].completed}/${history[0].total} moves honored · ${history[0].areas.length} lanes touched · Life Score ${history[0].scoreDelta >= 0 ? '+' : ''}${history[0].scoreDelta}.`
                          : `${todayCompleted} did · ${todayMissed} missed honestly · ${pendingOutcomes} pending · ${todayLanes.length} active lane${todayLanes.length === 1 ? '' : 's'}.`}
                      </strong>
                    </div>
                    <div>
                      <span className="micro">WHY IT MATTERS</span>
                      <strong>
                        {sealedToday && history[0]
                          ? 'The sealed result is the source of truth now. The blank task canvas is expected because today is closed.'
                          : history.length < 3
                            ? 'Baseline only. Life Pulse is using today’s evidence without claiming a long-term pattern.'
                            : `Recent completion is ${Math.round(completionRate * 100)}% and the latest sealed move was ${history[0]?.scoreDelta ?? 0}.`}
                      </strong>
                    </div>
                  </div>
                  <div className="expert-decision">
                    <div>
                      <span className="micro">CURRENT ENGINE</span>
                      <strong>{sealedToday && history[0] ? `${history[0].mode} · SEALED` : `${mode}${strategyIntent ? ` · ${strategyIntent}` : ''}`}</strong>
                    </div>
                    <div>
                      <span className="micro">MY NEXT READ</span>
                      <strong>
                        {sealedToday && history[0]
                          ? tomorrowPlan([], history, history[0].scoreDelta, history[0].areas, history[0].total, history[0].reflection)
                          : decision.action}
                      </strong>
                    </div>
                  </div>
                  <form className="expert-chat-compose" onSubmit={event => { event.preventDefault(); void askExpert(expertDraft, true); }}>
                    <label htmlFor="life-pulse-expert-question">Continue the conversation</label>
                    <textarea id="life-pulse-expert-question" rows={2} maxLength={premiumActive ? 1000 : 500} value={expertDraft} onChange={event => setExpertDraft(event.target.value)} placeholder="Add a constraint, challenge the recommendation, or ask a follow-up…" />
                    <button className="primary" type="submit" disabled={!expertDraft.trim() || expertLoading}>{expertLoading ? 'Thinking through it…' : expertTurns.length ? 'Send follow-up' : 'Ask Pulse Expert'}</button>
                  </form>
                  <div className="button-row">
                    <button className="secondary" onClick={optimize}>
                      Optimize My Day
                    </button>
                  </div>
                  {decisionFailure && <div className="decision-local-fallback" role="status"><strong>{decisionFailure.kind === 'limit' ? 'AI usage limit reached' : 'AI review not completed'}</strong><p>{decisionFailure.text}</p><small>Local worksheet · your question is still editable.</small></div>}
                  <div className="expert-lockline">
                    <span className={premiumActive ? 'status-dot active' : 'status-dot'} />
                    {premiumActive
                      ? 'Premium active · Deep Expert is fully unlocked.'
                      : 'Free stays strong · Premium adds deeper history reasoning.'}
                  </div>
                  {expertTurns.length > 0 && (
                    <div className="expert-chat-thread" aria-live="polite">
                      {expertTurns.slice(-2).map((turn, index) => (
                        <article className={turn.role === 'user' ? 'expert-chat-message user' : 'expert-chat-message assistant'} key={`${turn.role}-${index}`}>
                          <span>{turn.role === 'user' ? 'YOU' : 'LIFE PULSE'}</span>
                          {turn.role === 'assistant' ? <ExpertAdvice content={turn.content} /> : <p>{turn.content}</p>}
                        </article>
                      ))}
                      {expertLoading && <article className="expert-chat-message assistant"><span>LIFE PULSE</span><p>Thinking through your follow-up and the context you already shared…</p></article>}
                    </div>
                  )}
                </section>
              </div>
            </details>

            {(history.length > 0 || todayCompleted > 0) && (
            <section className="glass panel lane-panel">
              <div className="section-head compact">
                <div>
                  <div className="eyebrow">LIFE COVERAGE · LAST SEVEN LOCAL DAYS</div>
                  <h3>Your life is bigger than your task list.</h3>
                  <p>Coverage counts distinct lanes with completed actions across today and the previous six local dates. It is not a score for your wellbeing, and one quiet lane is not a failure.</p>
                </div>
                <div className="mini-score">
                  <b>{lifeCoverage.count}/7</b>
                  <span>Covered</span>
                </div>
              </div>
              <div className="lane-grid">
                {areas.map(item => {
                  const lane = lifeCoverage.lanes.find(entry => entry.area === item);
                  const active = lane?.active || false;
                  return (
                    <button
                      type="button"
                      key={item}
                      className={`lane-card ${active ? 'touched' : ''} ${selectedLane === item ? 'lane-selected' : ''}`}
                      aria-pressed={selectedLane === item}
                      onClick={() => setSelectedLane(current => current === item ? null : item)}
                    >
                      <div className="lane-top">
                        <strong><i aria-hidden="true">{laneIcons[item]}</i>{item}</strong>
                        <span>{lane?.priority ? 'PRIORITY' : active ? 'ACTIVE' : lane?.quiet ? 'QUIET' : 'UNOBSERVED'}</span>
                      </div>
                      <small>{active ? `Last active ${lane?.lastActiveDate === clockSnapshot.date ? 'today' : lane?.lastActiveDate}` : lane?.quiet ? 'No completed action in this measured window' : 'Not enough sealed evidence to call this quiet'}</small>
                    </button>
                  );
                })}
              </div>
              {selectedLane && (() => {
                const lane = lifeCoverage.lanes.find(entry => entry.area === selectedLane);
                const laneTasks = tasks.filter(task => task.area === selectedLane);
                const lastRecordedDay = history.find(day => day.areas.includes(selectedLane));
                const lastMission = history.flatMap(day => (day.missions || []).slice().reverse()).find(mission => mission.area === selectedLane && mission.outcome !== 'pending');
                const nextTask = laneTasks.find(isPendingTask);
                const priorityTask = laneTasks.find(task => task.protected);
                const completedCount = history.reduce((total, day) => total + (day.missions || []).filter(mission => mission.area === selectedLane && mission.outcome === 'did').length, 0) +
                  laneTasks.filter(isDidTask).length;
                const missedCount = history.reduce((total, day) => total + (day.missions || []).filter(mission => mission.area === selectedLane && mission.outcome === 'missed').length, 0) +
                  laneTasks.filter(isMissedTask).length;
                return (
                  <div className="coverage-lane-detail" aria-live="polite">
                    <div><span className="micro">LAST RECORDED ACTIVITY</span><strong>{lastMission?.text || (lastRecordedDay ? 'A completed lane signal is recorded; older mission text was not retained.' : lane?.active ? 'Completed activity is recorded today.' : 'No activity recorded in this window.')}</strong><small>{lastMission?.localDate || lastRecordedDay?.date || (lane?.active ? clockSnapshot.date : 'Date not recorded')}{lastMission?.localTime ? ` · ${lastMission.localTime}${lastMission.timezone ? ` · ${lastMission.timezone}` : ''}` : lane?.active ? ' · Time not recorded' : ''}</small></div>
                    <div><span className="micro">RECORDED MISSION OUTCOMES</span><strong>{completedCount} completed · {missedCount} missed</strong><small>{history.some(day => day.areas.includes(selectedLane) && !day.missions) ? 'Older seals preserve lane totals but not mission-level detail.' : 'Counts use saved mission outcomes only.'}</small></div>
                    <div><span className="micro">CURRENT PRIORITY</span><strong>{priorityTask ? priorityTask.text : 'No protected action marked in this lane.'}</strong><small>{priorityTask ? 'This move is marked protected in today’s plan.' : 'A priority is your choice; Life Pulse will not invent one.'}</small></div>
                    <div><span className="micro">NEXT USEFUL ACTION</span><strong>{nextTask?.text || (lane?.quiet ? `Choose one small ${selectedLane} action only if it matters to you.` : 'Add a real action only if this lane deserves attention now.')}</strong></div>
                  </div>
                );
              })()}
              <p className="coverage-note">The previous Balance values remain in old seals and are not rewritten. This ring is the separate, transparent seven-day coverage measure.</p>
            </section>
            )}

            {xp > 0 && (
            <section className="glass progress-strip">
              <div className="progress-main">
                <div className="progress-icon">
                  <Trophy size={22} />
                </div>
                <div>
                  <span className="micro">PROGRESS THAT MEANS SOMETHING</span>
                  <h3>Level {level}</h3>
                  <p><b>{xp.toLocaleString()} points of follow-through</b> · {xp.toLocaleString()} XP from completed moves, verified challenges and sealed days.<span className="xp-level-note"> {XP_PER_LEVEL - (xp % XP_PER_LEVEL)} XP to Level {level + 1}</span></p>
                </div>
              </div>
              <div className="xp-track" aria-label={`${xp % XP_PER_LEVEL} of ${XP_PER_LEVEL} XP toward Level ${level + 1}`}><i style={{ width: `${levelProgress}%` }} /></div>
              {nextBadgeProgress && (
                <div className="next-badge-rung">
                  <div className="next-badge-copy"><span className="micro">CLOSEST NEXT RUNG</span><strong>{nextBadgeProgress.icon} {nextBadgeProgress.name}</strong><small>{nextBadgeProgress.description}</small></div>
                  <div className="next-badge-count"><b>{Math.min(nextBadgeProgress.value, nextBadgeProgress.target)}/{nextBadgeProgress.target}</b><span>{nextBadgeProgress.target - nextBadgeProgress.value === 1 ? 'ONE STEP AWAY' : `${nextBadgeProgress.target - nextBadgeProgress.value} TO GO`}</span></div>
                  <div className="badge-track"><i style={{ width: `${Math.min(100, (nextBadgeProgress.value / nextBadgeProgress.target) * 100)}%` }} /></div>
                </div>
              )}
              <div className="earned-badge-shelf">
                <div className="earned-badge-head"><span className="micro">EARNED BADGES</span><span>{earnedBadges.length}/{badgeDefinitions.length}</span></div>
                {earnedBadges.length ? <div className="earned-badge-list">{earnedBadges.map(badge => <span className="earned-badge" key={badge.id} title={badge.description}><b>{badge.icon}</b>{badge.name}</span>)}</div> : <p className="empty-badge-note">Your first badge is close. Complete one real move to earn First Move.</p>}
              </div>
              <div className="progress-meta">
                <span>
                  <Flame size={15} /> {streak}-day streak
                </span>
                <span>
                  <BarChart3 size={15} /> Best score {life.bestScore}
                </span>
                <span>
                  <CalendarDays size={15} /> {life.totalSeals} sealed day
                  {life.totalSeals === 1 ? '' : 's'}
                </span>
              </div>
              <p className="progress-meaning">XP is recorded proof of follow-through, not a measure of human worth. A completed move earns +{XP_PER_COMPLETED_MOVE} XP; a verified challenge earns +{XP_PER_CHALLENGE_COMPLETION}; sealing a real day adds +{XP_PER_SEALED_DAY}. Honest misses never subtract progress.</p>
            </section>
            )}

            {earnedBadges.length > 0 && (
            <div className="share-strip glass">
              <div>
                <span className="micro">SOCIAL PULSE</span>
                <strong>Make the progress portable.</strong>
                <span>
                  Share a Pulse or invite someone into today's challenge without
                  exposing private task details.
                </span>
              </div>
              <div className="button-row">
                <button className="secondary" onClick={() => share('pulse')}>
                  <Share2 size={16} /> Share My Pulse
                </button>
              </div>
              {pulseShareState && <span className="share-status">{pulseShareState}</span>}
            </div>
            )}
            </>
            )}
          </main>
        )}

        {tab === 'journey' && (
          <main className="stack">
            {history.length > 0 && <section className="journey-hero glass replay-lead">
              <div>
                <h2>{history[0].completed > 0 ? `${history[0].completed} real move${history[0].completed === 1 ? '' : 's'}. Proof you're moving.` : history[0].challengeCompleted ? 'One challenge completed.' : 'You recorded what really happened.'}</h2>
              </div>
              <div className="journey-stats">
                <div><b>{history[0].score}</b><span>Life Score</span></div>
                <div><b>{xp.toLocaleString()}</b><span>earned XP</span></div>
                <div><b>{life.totalSeals}</b><span>sealed days</span></div>
              </div>
            </section>}

            <section className="glass panel" id="replay-history">
              <div className="section-head">
                <div><h3>{history.length ? 'Your recorded days' : 'Your Replay starts here'}</h3></div>
              </div>
              {history.length > 0 && (
                <details className="replay-filter-disclosure">
                  <summary>Filter records {hasReplayFilters ? '· active' : ''}</summary>
                  <div className="replay-filters" aria-label="Filter Replay">
                    <label>Life lane
                      <select value={replayLaneFilter} onChange={event => setReplayLaneFilter(event.target.value as Area | 'all')}>
                        <option value="all">All lanes</option>{areas.map(item => <option key={item} value={item}>{item}</option>)}
                      </select>
                    </label>
                    <label>Outcome
                      <select value={replayOutcomeFilter} onChange={event => setReplayOutcomeFilter(event.target.value as ReplayOutcomeFilter)}>
                        <option value="all">All outcomes</option><option value="did">Completed</option><option value="missed">Missed</option>
                      </select>
                    </label>
                    <label>Sealed date<input type="date" value={replayDateFilter} onChange={event => setReplayDateFilter(event.target.value)} /></label>
                    <label>Seal time
                      <select value={replayTimeFilter} onChange={event => setReplayTimeFilter(event.target.value as ReplayTimeFilter)}>
                        <option value="all">Any time</option><option value="morning">Morning · 5 AM–noon</option><option value="afternoon">Afternoon · noon–5 PM</option><option value="evening">Evening · 5–9 PM</option><option value="night">Night · 9 PM–5 AM</option>
                      </select>
                    </label>
                  </div>
                  {hasReplayFilters && <button type="button" className="secondary" onClick={() => { setReplayLaneFilter('all'); setReplayOutcomeFilter('all'); setReplayDateFilter(''); setReplayTimeFilter('all'); }}>Clear filters</button>}
                  <small>{replayHistory.length} matching record{replayHistory.length === 1 ? '' : 's'}. Older seals with no mission detail cannot match a combined lane and outcome.</small>
                </details>
              )}

              {replayHistory.length ? (
                <div className="replay-list">
                  {replayHistory.slice(0, replayVisibleCount).map(day => (
                    <article key={day.id} className="replay-card">
                      <div className="replay-date"><b>{day.date}</b><span>{day.mode}</span>{typeof day.lifePulseDayNumber === 'number' && <small>Life Pulse day {day.lifePulseDayNumber}</small>}</div>
                      <div className="replay-score"><strong>{day.score}</strong><span className={day.scoreDelta > 0 ? 'up' : day.scoreDelta < 0 ? 'down' : 'muted'}>{day.scoreDelta > 0 ? '+' : ''}{day.scoreDelta}</span></div>
                      <div className="replay-detail">
                        <span>{day.completed}/{day.total} completed</span>
                        {typeof day.coverage === 'number' && <span>{day.coverage}/7 seven-day coverage</span>}
                        {day.challengeCompleted && <span>Challenge completed</span>}
                      </div>
                      <details className="replay-record-disclosure" key={`${day.id}-${replayLaneFilter}-${replayOutcomeFilter}`}>
                        <summary>View recorded outcomes</summary>
                        {day.localTime && <small title={day.timezone || undefined}>Sealed at {day.localTime}{day.timezone ? ` · ${day.timezone}` : ''}</small>}
                        {day.missions?.length ? (
                          <ul className="replay-missions">
                            {day.missions.filter(mission => matchesReplayMission(mission, replayFilters)).map(mission => (
                              <li key={mission.id} className={`replay-mission replay-mission-${mission.outcome}`}>
                                <span className="replay-mission-lane"><i aria-hidden="true">{laneIcons[mission.area]}</i>{mission.area}</span>
                                <strong>{mission.text}</strong>
                                <small>{mission.outcome === 'did' ? 'Completed' : mission.outcome === 'missed' ? 'Missed' : 'Outcome pending'} · {mission.localTime ? `${mission.localTime}${mission.timezone ? ` · ${mission.timezone}` : ''}` : 'Time not recorded'}</small>
                                {mission.intendedTime && <small>Intended {mission.intendedTime}</small>}
                              </li>
                            ))}
                          </ul>
                        ) : <p className="replay-history-limit">Mission-level details were not retained for this older seal; no timestamps have been reconstructed.</p>}
                        {day.missions?.length && !day.missions.some(mission => matchesReplayMission(mission, replayFilters)) && <p>Coverage recorded for this lane; no matching mission detail.</p>}
                        {day.reflection && <p className="replay-reflection">{day.reflection}</p>}
                      </details>
                    </article>
                  ))}
                  {replayHistory.length > replayVisibleCount && <button className="secondary replay-more" onClick={() => setReplayVisibleCount(count => count + 7)}>Show older days · {replayHistory.length - replayVisibleCount} remaining</button>}
                </div>
              ) : history.length ? (
                <div className="replay-empty">No sealed days match these filters. Try clearing one of them.</div>
              ) : (
                <div className="replay-empty">
                  <div className="replay-preview-hero"><BarChart3 size={30} /><strong>Your first day creates your first story.</strong><p>Complete one meaningful move, then seal your day. Replay will show what you did and how the evidence changed.</p><button className="primary" onClick={() => setTab('today')}>Make my first move</button></div>
                </div>
              )}
              {history.length > 0 && <div className="replay-next-action"><button className="primary" onClick={() => setTab('today')}>Choose my next move</button><button className="secondary" onClick={() => share('pulse')}><Share2 size={16} /> Share progress</button></div>}
            </section>

            <details className="glass replay-module" id="future-self-module" open={futureSelfOpen} onToggle={event => setFutureSelfOpen(event.currentTarget.open)}>
              <summary><span><strong>Future Self</strong><small>{futureSelf.profile.setupComplete ? 'Your character, practice and environment' : 'Choose the person you want to become'}</small></span></summary>
            <section className="glass panel future-self-panel" aria-labelledby="future-self-title">
              {!futureSelf.profile.setupComplete ? (
                <>
                  <div className="future-self-heading">
                    <div>
                      <span className="eyebrow">FUTURE SELF · CHARACTER BLUEPRINT</span>
                      <h3 id="future-self-title">Design the person you're deliberately becoming.</h3>
                      <p>Picture the person you want to become in everyday life—not a perfect version, just a direction that matters to you. Start with one of the five areas below. Your words set the destination; the current progress only changes when you record what actually happened.</p>
                    </div>
                    <div className="future-self-avatar" aria-hidden="true"><span className="future-self-avatar-head" /><span className="future-self-avatar-body" /></div>
                  </div>
                  <div className="future-self-setup-grid">
                    <label className="future-self-field">
                      <span>CHARACTER NAME</span>
                      <input value={futureSelf.profile.displayName} maxLength={60} onChange={event => updateFutureSelfProfile({ displayName: event.target.value })} placeholder="My Future Self" />
                    </label>
                    <div className="future-self-setup-note">
                      <strong>Pick your first three training priorities.</strong>
                      <span>Three starting priorities are suggested, not a verdict about you. Keep or change them—choose exactly three areas to focus on first.</span>
                      <div className="future-self-human-example">
                        <span>ONE EXAMPLE · DISCIPLINE</span>
                        <strong>"I keep the important promises I make to myself, even when the day gets inconvenient."</strong>
                        <p>A real practice could be putting your phone away and studying for 25 minutes. Mark what happened honestly. A saved plan alone does not move your current dot.</p>
                      </div>
                      <details className="future-self-how-it-works">
                        <summary>How this character sheet works</summary>
                        <ol>
                          <li><b>Choose three.</b> Pick the areas you want to practise first. These are priorities, not a ranking of your worth.</li>
                          <li><b>Describe your ideal.</b> Use your own words. The target is where you want to go, not where you are today.</li>
                          <li><b>Take a real action.</b> Add it in Today. Pulse reads the wording and life lane to suggest the most relevant area.</li>
                          <li><b>Record the outcome.</b> Completed and explicitly missed actions inform the current dot. Pending plans do not count; the rating can move either way.</li>
                        </ol>
                      </details>
                    </div>
                  </div>
                  <div className="future-self-quick-create">
                    <div>
                      <span className="eyebrow">YOUR FIRST THREE PRIORITIES</span>
                      <strong>{futureSelf.profile.activeAttributes.map(id => CHARACTER_ATTRIBUTES.find(attribute => attribute.id === id)?.label).filter(Boolean).join(' · ') || 'Choose three below'}</strong>
                      <small>{futureSelfBlueprintDescriptionCount}/5 ideals described. Describe all five before saving your blueprint. Your draft saves as you go, so you can finish later. Nothing here is a current score.</small>
                    </div>
                    <button className="primary" type="button" onClick={saveFutureSelfCharacter} disabled={!futureSelfBlueprintComplete || futureSelf.profile.activeAttributes.length !== 3}>Save my character blueprint <Sparkles size={17}/></button>
                  </div>
                  <div className="future-self-attribute-editor">
                    {CHARACTER_ATTRIBUTES.map(attribute => {
                      const row = futureSelf.profile.attributes[attribute.id];
                      const active = futureSelf.profile.activeAttributes.includes(attribute.id);
                      return (
                        <article className={`future-self-editor-card ${active ? 'selected' : ''}`} key={attribute.id}>
                          <div className="future-self-editor-title">
                            <span className="future-self-attribute-icon">{attribute.icon}</span>
                            <div><strong>{attribute.label}</strong><p>{attribute.description}</p></div>
                            <button type="button" className={`future-self-select ${active ? 'active' : ''}`} aria-pressed={active} onClick={() => toggleFutureSelfAttribute(attribute.id)}>
                              {active ? 'Selected' : 'Choose'}
                            </button>
                          </div>
                          <details className="future-self-personalize" open={attribute.id === futureSelf.profile.activeAttributes[0]}>
                            <summary>{row.idealVision ? 'Edit your ideal direction' : 'Describe your ideal ' + attribute.label.toLowerCase() + ' · required'}</summary>
                            <label>
                              <span>DEFINE YOUR IDEAL {attribute.label.toUpperCase()} *</span>
                              <textarea rows={2} maxLength={500} value={row.idealVision} onChange={event => updateFutureSelfAttribute(attribute.id, { idealVision: event.target.value })} placeholder={`For example: the everyday habits, skills or choices that would make you proud of your ${attribute.label.toLowerCase()}…`} />
                            </label>
                            {row.idealVision.trim() ? (
                              <label className="future-self-range">
                                <span><b>YOUR IDEAL TARGET · SET YOUR DESTINATION</b><strong>{row.idealTarget}%</strong></span>
                                <input type="range" min="5" max="100" step="5" value={row.idealTarget} style={{ '--range-progress': String(row.idealTarget) + '%' } as CSSProperties} onChange={event => setFutureSelfIdealTarget(attribute.id, Number(event.target.value))} />
                                {(() => {
                                  const stage = describeFutureSelfTarget(row.idealTarget, attribute.id, row.idealVision);
                                  return <div className="future-self-assessment-cue" role="status" aria-live="polite"><strong>{stage.label} · {row.idealTarget}%</strong><span>{stage.description}</span></div>;
                                })()}
                                <small>This is your chosen destination—not a rating. Your separate current dot is calculated from recorded outcomes.</small>
                              </label>
                            ) : (
                              <p className="future-self-target-prompt">Write your ideal in your own words first. Your target scale will appear here afterwards.</p>
                            )}
                          </details>
                        </article>
                      );
                    })}
                  </div>
                  <details className="future-self-optional-settings">
                    <summary>Optional character settings</summary>
                    <div className="future-self-personality-settings">
                      <div><span className="eyebrow">SELF-VIEW SETTINGS</span><p>These describe how you currently see yourself. They are personal reflections, not app scores, and do not generate XP.</p></div>
                      {([
                        ['personality', 'Personality'],
                        ['confidence', 'Confidence'],
                        ['selfBelief', 'Belief in yourself'],
                      ] as const).map(([key, label]) => (
                        <label className="future-self-range" key={key}>
                          <span><b>{label}</b><strong>{futureSelf.profile[key]}%</strong></span>
                          <input type="range" min="0" max="100" value={futureSelf.profile[key]} onChange={event => updateFutureSelfProfile({ [key]: Number(event.target.value) })} />
                        </label>
                      ))}
                      <div className="future-self-random-toggle">
                        <span><b>Automatic mission interpretation</b><small>New missions are mapped from task wording and the selected life lane. You do not choose or edit the current rating.</small></span>
                      </div>
                    </div>
                  </details>
                </>
              ) : (
                <>
                  <div className="future-self-heading">
                    <div>
                      <span className="eyebrow">YOUR CHARACTER · EVIDENCE OVER TIME</span>
                      <h3 id="future-self-title">{futureSelf.profile.displayName || 'My Future Self'}</h3>
                      <p>Your ideal is the destination. Your current dots are calculated from the outcomes you record. Wins build evidence; missed commitments can reduce the reading. The history stays visible, so one difficult day does not erase what you built.</p>
                    </div>
                    <div className="future-self-avatar" aria-hidden="true"><span className="future-self-avatar-head" /><span className="future-self-avatar-body" /></div>
                  </div>
                  <div className="future-self-stats">
                    <article><strong>{futureSelfXp.toLocaleString()}</strong><span>character practice XP</span></article>
                    <article><strong>{futureSelfVerifiedMissions.toLocaleString()}</strong><span>completed practice reps</span></article>
                    <article><strong>{futureSelf.profile.activeAttributes.length}/3</strong><span>active attributes</span></article>
                  </div>
                  <div className="future-self-attribute-grid">
                    {futureSelfProgress.map(attribute => {
                      const active = futureSelf.profile.activeAttributes.includes(attribute.id);
                      return (
                        <article className={`future-self-attribute-card ${active ? 'active' : ''}`} key={attribute.id}>
                          <div className="future-self-attribute-title">
                            <span className="future-self-attribute-icon">{attribute.icon}</span>
                            <div><strong>{attribute.label}</strong><small>{active ? 'ACTIVE DEVELOPMENT' : 'OBSERVATION'}</small></div>
                          </div>
                          <div className="future-self-self-rating">
                            <span>Pulse Engine development index</span><strong>{attribute.developmentScore}/100</strong>
                          </div>
                          <div className="future-self-dot-track" role="img" aria-label={'Life Pulse calculates ' + attribute.label + ' development at ' + attribute.developmentScore + ' out of 100'}>
                            {Array.from({ length: 20 }, (_, index) => <i key={index} className={index < attribute.stageIndex ? 'reached' : index === attribute.stageIndex ? 'current' : ''} />)}
                          </div>
                          <div className="future-self-stage-read">
                            <strong>DOT {attribute.stageIndex + 1}/20 · {attribute.stageLabel} · {attribute.confidence.toUpperCase()} EVIDENCE</strong>
                            <p>{attribute.stageDescription}</p>
                            <p>{attribute.nextStep}</p>
                            {attribute.repeatedMissPattern && <p>REPEATED FRICTION · “{attribute.repeatedMissPattern}” appeared as a missed commitment {attribute.repeatedMissCount} times.</p>}
                            <small>{attribute.completedPractice} completed · {attribute.missedCommitments} missed · {attribute.activeDays} active days · {attribute.breadthDays} multi-lane days · {attribute.laneCount} lanes</small>
                          </div>
                          <div className="future-self-practice-level">
                            <div><span>Recorded practice level</span><strong>{attribute.attributeLevel ? `Level ${attribute.attributeLevel}` : 'Not started'}</strong></div>
                            <div className="future-self-practice-track"><i style={{ width: `${attribute.levelProgress}%` }} /></div>
                            <small>{attribute.evidenceXp} practice XP · {attribute.verifiedMissions} recorded reps</small>
                          </div>
                          <p className="future-self-vision">{attribute.idealVision || 'Add a description of the version you want to build.'}</p>
                          <details className="future-self-evidence-log">
                            <summary>{attribute.completedPractice} completed · {attribute.missedCommitments} missed · view outcome ledger</summary>
                            {(() => {
                              const outcomes = futureSelf.outcomes.filter(entry => attribute.id === 'discipline' || entry.attribute === attribute.id).slice(-8).reverse();
                              return outcomes.length ? <div>{outcomes.map(entry => {
                                const xp = futureSelf.evidence.find(item => item.id === entry.id)?.xpAwarded || 0;
                                return <article key={entry.id}>
                                  <strong>{entry.text}</strong>
                                  <span>{entry.area} · {entry.date} · {entry.outcome === 'did' ? 'COMPLETED' : 'MISSED'}</span>
                                  <b>{entry.outcome === 'did' ? '+' + xp + ' practice XP' : 'Follow-through signal recorded'}</b>
                                </article>;
                              })}</div> : <p>No recorded outcomes yet. A saved intention alone does not count as completed evidence.</p>;
                            })()}
                          </details>
                          <div className="future-self-range">
                            <span><b>IDEAL TARGET · YOU CHOOSE</b><strong>{attribute.idealTarget}%</strong></span>
                            <p>{describeFutureSelfTarget(attribute.idealTarget, attribute.id, attribute.idealVision).description}</p>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                  <div className="future-self-action-row">
                    <button type="button" className="secondary" onClick={() => share('character')}><Share2 size={16}/> Share character sheet</button>
                    <button type="button" className="secondary" onClick={() => setFutureSelf(current => ({ ...current, profile: { ...current.profile, setupComplete: false, updatedAt: new Date().toISOString() } }))}>Edit character design</button>
                  </div>
                </>
              )}
            </section>

            {futureSelf.profile.setupComplete && (
              <>
                <section className="glass panel future-self-daily" aria-labelledby="future-self-daily-title">
                  <div className="section-head">
                    <div>
                      <span className="eyebrow">THE 1% BETTER PRACTICE</span>
                      <h3 id="future-self-daily-title">One small move toward your future self.</h3>
                      <p>This is a daily direction, not a literal calculation that you improved by exactly 1%. Choose a practical rep you can complete today.</p>
                    </div>
                  </div>
                  <div className="future-self-commitment-form">
                    <div className="future-self-auto-read">
                      <span>AUTO-READ · PRACTICE FOCUS</span>
                      <strong>{CHARACTER_ATTRIBUTES.find(item => item.id === (futureSelf.profile.activeAttributes.includes(classifyFutureSelfTask(dailyCommitmentDraft, '').attribute) ? classifyFutureSelfTask(dailyCommitmentDraft, '').attribute : futureSelf.profile.activeAttributes[0]))?.label || 'Discipline'}</strong>
                      <small>Inferred from the practice you describe.</small>
                    </div>
                    <label>
                      <span>TODAY'S SMALL PRACTICE</span>
                      <input value={dailyCommitmentDraft} maxLength={240} onChange={event => setDailyCommitmentDraft(event.target.value)} placeholder={CHARACTER_ATTRIBUTES.find(item => item.id === dailyCommitmentAttribute)?.mission} />
                    </label>
                    <button className="primary" type="button" onClick={saveFutureSelfDailyCommitment}>Save today's practice</button>
                  </div>
                  {todayFutureSelfCommitment && <p className="future-self-saved-commitment"><span>✓ TODAY'S DIRECTION SAVED</span> {todayFutureSelfCommitment.action}</p>}
                </section>

                <section className="glass panel environment-reset-panel" aria-labelledby="environment-reset-title">
                  <div className="section-head">
                    <div>
                      <span className="eyebrow">ENVIRONMENT RESET · THE OLD SYSTEM</span>
                      <h3 id="environment-reset-title">Make the next version easier to practise.</h3>
                      <p>Identify one environmental cue you can change. You decide what is healthy and realistic for your circumstances; this is not a demand to abandon your home, city or relationships.</p>
                    </div>
                  </div>
                  <div className="environment-reset-grid">
                    {([
                      ['digital', '📱', 'Digital environment', 'Reduce one distraction or change an app/notification setting.'],
                      ['physical', '🪴', 'Physical environment', 'Prepare your room, desk or tools for the person you want to become.'],
                      ['social', '🤝', 'Social environment', 'Choose one constructive boundary or connection to support your direction.'],
                      ['routine', '⏱️', 'Daily routine', 'Change one repeated cue that makes an old habit automatic.'],
                    ] as const).map(([id, icon, label, hint]) => (
                      <article key={id} className={futureSelf.environment[id].completed ? 'completed' : ''}>
                        <div><span>{icon}</span><strong>{label}</strong></div>
                        <p>{hint}</p>
                        <input value={futureSelf.environment[id].action} maxLength={240} onChange={event => updateEnvironmentAction(id, { action: event.target.value, completed: false })} placeholder="My environment reset action…" />
                        <label><input type="checkbox" checked={futureSelf.environment[id].completed} disabled={!futureSelf.environment[id].action.trim()} onChange={event => updateEnvironmentAction(id, { completed: event.target.checked })}/> <span>I've made this change</span></label>
                      </article>
                    ))}
                  </div>
                </section>

                {lifeCoverage.evidenceDays >= 3 && (
                <section className="glass panel future-self-opportunity" aria-labelledby="future-self-opportunity-title">
                  <div className="eyebrow">RECORDED LIFE ACTIVITY · LAST 30 LOCAL DAYS</div>
                  <h3 id="future-self-opportunity-title">{futureSelfOpportunity.headline}</h3>
                  <p>{futureSelfOpportunity.detail}</p>
                  <div className="future-self-confidence"><span>Evidence confidence</span><strong>{futureSelfOpportunity.confidence}</strong><span>{lifeCoverage.evidenceDays} sealed day{lifeCoverage.evidenceDays === 1 ? '' : 's'} in the measured window</span></div>
                  <div className="future-self-measurement-guide">
                    <article><b>LIFE SCORE</b><p>A 0–100 signal derived from recorded follow-through and day outcomes. It is not a measure of your worth, health or happiness.</p></article>
                    <article><b>LIFE COVERAGE</b><p>The number of seven life lanes with at least one completed action in the last seven local days. You do not need all seven every day.</p></article>
                    <article><b>HISTORICAL BALANCE</b><p>An older stored signal from previous seals. It is not the same as the current seven-day Life Coverage ring; old values are not rewritten.</p></article>
                  </div>
                  <div className="future-self-stage-read">
                    <span className="eyebrow">{stage.label} · EVIDENCE STAGE</span>
                    <strong>{stage.title}</strong>
                    <p>{stage.detail}</p>
                  </div>
                  <p className="future-self-evidence-disclaimer">These readings describe only the records Life Pulse has. A quiet lane may still be active outside the app. Missing records are not proof of neglect.</p>
                </section>
                )}
              </>
            )}

            </details>

            {continuity.recordedDays > 0 && (
            <details className="glass replay-module"><summary><span><strong>Continuity</strong><small>{continuity.recordedDays} recorded days in the last 30</small></span></summary>
            <section className="glass panel continuity-panel" aria-labelledby="continuity-title">
              <div className="continuity-heading">
                <div>
                  <div className="eyebrow">CONTINUITY · LAST 30 DAYS</div>
                  <h3 id="continuity-title">Progress that survives a pause.</h3>
                  <p>Your rhythm is measured from sealed days and real wins — not daily app opens or an unbroken streak.</p>
                </div>
                <div className="continuity-score" aria-label={continuity.ready ? `Continuity score ${continuity.score} out of 100` : 'Continuity baseline building'}>
                  <strong>{continuity.ready ? continuity.score : '—'}</strong>
                  <span>{continuity.ready ? 'CONTINUITY / 100' : 'BUILDING BASELINE'}</span>
                </div>
              </div>
              <div className="continuity-metrics">
                <article><strong>{Math.min(continuity.recordedDays, 12)}/12</strong><span>days credited</span><small>{continuity.recordedDays} recorded in 30 days</small></article>
                <article><strong>{Math.min(continuity.activeWeeks, 4)}/4</strong><span>weeks credited</span><small>{continuity.activeWeeks} active weeks in 30 days</small></article>
                <article><strong>{continuity.recoveryReturns}</strong><span>return wins</span><small>Wins after a 2+ day gap</small></article>
              </div>
              <div className="continuity-progress" role="img" aria-label={continuity.ready ? `Continuity score ${continuity.score} percent` : 'Continuity score is not available until three days are recorded'}>
                <span style={{ width: (continuity.ready ? continuity.score : 0) + '%' }} />
              </div>
              <p className="continuity-note">
                {continuity.ready
                  ? `${continuity.recentWins} completed move${continuity.recentWins === 1 ? '' : 's'} recorded in this window. ${continuity.recoveryOpportunities === 0 ? 'No recovery gap was needed; steady activity receives full recovery credit.' : `${continuity.recoveryReturns} of ${continuity.recoveryOpportunities} returns after a gap included a completed move.`}`
                  : `Record ${3 - continuity.recordedDays} more sealed day${3 - continuity.recordedDays === 1 ? '' : 's'} to establish a useful baseline. There is no streak to protect.`}
                {' '}A missed day never removes earned XP or past milestones.
              </p>
              <div className="life-history-summary">
                <div><span className="micro">LIFETIME RECORD</span><strong>{life.totalSeals.toLocaleString()} sealed days</strong></div>
                <div><span className="micro">EARNED PROGRESS</span><strong>{xp.toLocaleString()} XP</strong></div>
                <div><span className="micro">RECENT BALANCE CHANGE</span><strong>{continuity.recordedDays ? (continuity.balanceChange > 0 ? '+' : '') + continuity.balanceChange : '—'}</strong></div>
              </div>
              <p className="continuity-footnote">Your detailed Replay currently retains up to 90 sealed-day records. Lifetime sealed-day and XP totals are kept separately, so older milestones remain part of your record.</p>
            </section>

            </details>
            )}

            {life.totalSeals > 0 && (
            <details className="glass replay-module"><summary><span><strong>Life History</strong><small>Monthly summaries · {life.totalSeals.toLocaleString()} lifetime sealed days</small></span></summary>
            <section className="glass panel life-history-archive" aria-labelledby="life-history-title">
              <div className="eyebrow">YOUR LIFE HISTORY · BUILT OVER TIME</div>
              <div className="section-head">
                <div><h3 id="life-history-title">Your progress keeps its history.</h3><p>Detailed Replay keeps the most recent 90 sealed days. Monthly summaries preserve the long view as your record grows.</p></div>
                <div className="life-history-total"><strong>{life.totalSeals.toLocaleString()}</strong><span>lifetime sealed days</span></div>
              </div>
              <div className="life-history-archive-stats">
                <article><strong>{lifeHistorySummary.sealedDays.toLocaleString()}</strong><span>days in monthly history</span></article>
                <article><strong>{lifeHistorySummary.completedMoves.toLocaleString()}</strong><span>completed moves recorded</span></article>
                <article><strong>{lifeHistorySummary.months.toLocaleString()}</strong><span>months represented</span></article>
              </div>
              {lifeHistoryArchive.length ? <div className="life-history-months">
                {lifeHistoryArchive.slice(0, 12).map(month => {
                  const lanes = Object.entries(month.laneCounts).sort((a, b) => b[1] - a[1]).slice(0, 3);
                  return <article key={month.month}><div><strong>{new Date(`${month.month}-15T12:00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</strong><small>{month.sealedDays} sealed day{month.sealedDays === 1 ? '' : 's'} · {month.completedMoves} completed moves</small></div><span className={month.scoreChange >= 0 ? 'up' : 'down'}>Life Score {month.scoreChange >= 0 ? '+' : ''}{month.scoreChange}</span><small>{lanes.length ? `Most active: ${lanes.map(([name]) => name).join(' · ')}` : 'No lane detail available'}</small></article>;
                })}
              </div> : <p className="muted">Your month-by-month record will begin when you seal your first day.</p>}
              <p className="continuity-footnote">Monthly summaries are stored separately from the recent detailed Replay and included in account sync. Earlier lifetime totals remain counted even when older detail was not available to reconstruct.</p>
            </section>

            </details>
            )}

            {weeklyPlanHistory.length > 0 && (
            <details className="glass replay-module"><summary><span><strong>Past weekly plans</strong><small>{weeklyPlanHistory.length} saved plan{weeklyPlanHistory.length === 1 ? '' : 's'}</small></span></summary>
            <section className="glass panel weekly-plan-history" aria-labelledby="weekly-plan-history-title">
              <div className="eyebrow">WEEKLY PLAN HISTORY</div>
              <div className="section-head">
                <div>
                  <h3 id="weekly-plan-history-title">What was planned, adjusted and actually recorded.</h3>
                  <p>Expired plans stay in Replay with their original actions and outcomes. A new plan never erases the previous week.</p>
                </div>
              </div>
              {weeklyPlanHistory.length ? (
                <div className="weekly-plan-history-list">
                  {weeklyPlanHistory.slice(0, 10).map(plan => {
                    const allocations = plan.allocations || [];
                    const completed = allocations.filter(item => item.outcome === 'did').length;
                    const missed = allocations.filter(item => item.outcome === 'missed').length;
                    const adjusted = allocations.filter(item => item.outcome === 'adjusted' || item.adjustedAt).length;
                    return (
                      <details key={plan.id}>
                        <summary>
                          <strong>{plan.startDate} · {completed} completed · {missed} missed · {adjusted} adjusted</strong>
                          <span>{new Date(plan.createdAt).toLocaleDateString(undefined, { timeZone: plan.timezone })}–{new Date(plan.expiresAt).toLocaleDateString(undefined, { timeZone: plan.timezone })}</span>
                        </summary>
                        <div className="weekly-plan-history-days">
                          {allocations.map(allocation => (
                            <article key={allocation.date}>
                              <span>{allocation.date}</span>
                              <strong>{allocation.adjustedMissionDescription || allocation.missionDescription}</strong>
                              {allocation.originalMissionDescription && allocation.adjustedMissionDescription &&
                                <small>Originally planned: {allocation.originalMissionDescription}</small>}
                              <em>{allocation.outcome === 'did' ? 'Completed' : allocation.outcome === 'missed' ? 'Missed' : allocation.outcome === 'adjusted' ? 'Adjusted; outcome pending' : 'Not resolved'}</em>
                            </article>
                          ))}
                        </div>
                      </details>
                    );
                  })}
                </div>
              ) : (
                <p className="muted">Your first expired weekly plan will appear here with its recorded outcomes.</p>
              )}
            </section>

            </details>
            )}



            {history.length >= 3 && (
            <section className="glass panel intelligence-panel">
              <div className="section-head">
                <div>
                  <div className="eyebrow">DEEP REPLAY</div>
                  <h3>{premiumActive ? 'Your history is starting to explain itself.' : 'Replay is useful. Premium makes it interpretive.'}</h3>
                  <p>
                    {premiumActive
                      ? `${pattern.evidence} sealed day${pattern.evidence === 1 ? '' : 's'} · ${pattern.confidence} confidence · no invented patterns.`
                      : 'Basic Replay stays free. Premium adds the “what changed / what repeats / what next” layer.'}
                  </p>
                </div>
                {!premiumActive && (
                  <button className="primary" onClick={() => setTab('premium')}>
                    Unlock Deep Replay
                  </button>
                )}
              </div>
              {premiumActive && <div className="intelligence-grid">
                <div>
                  <span className="micro">WHAT CHANGED</span>
                  <strong>{premiumActive ? pattern.headline : 'Compare recent and previous windows'}</strong>
                  <small>{premiumActive && pattern.trend !== null ? `${pattern.trend >= 0 ? '+' : ''}${pattern.trend} score points` : 'Premium uses repeated sealed evidence.'}</small>
                </div>
                <div>
                  <span className="micro">WHAT REPEATS</span>
                  <strong>{premiumActive ? pattern.bestMode || pattern.strongestLane || 'Still forming' : 'Modes, lanes and strong days'}</strong>
                  <small>{premiumActive ? `${pattern.bestWeekday ? `${pattern.bestWeekday} is strongest` : 'Weekday pattern needs more repeats'}.` : 'The engine waits for enough evidence.'}</small>
                </div>
                <div>
                  <span className="micro">WHAT NEXT</span>
                  <strong>{premiumActive ? pattern.nextMove : 'A clearer next move'}</strong>
                  <small>{premiumActive && pattern.volatility !== null ? `Average daily score movement: ${pattern.volatility}.` : 'Unlock the full reasoning layer.'}</small>
                </div>
              </div>}
            </section>

            )}

            {(history.length >= 3 || activeWeeklyPlan || weekPlan.length > 0) && (
            <details id="weekly-strategy-module" className="glass replay-module"><summary><span><strong>Weekly Strategy</strong><small>{activeWeeklyPlan ? weeklyPlanRemainingText : 'Choose priorities for seven days'}</small></span></summary>
            <section className="glass panel">
              <div className="eyebrow">WEEKLY STRATEGY</div>
              <div className="section-head">
                <div>
                  <h3>Seven days. A few priorities. Less noise.</h3>
                  <p>
                    {history.length >= 7
                      ? `The Engine uses recorded lane coverage, completed and missed moves, current carryovers and workload.`
                      : `You have ${history.length} sealed day${history.length === 1 ? '' : 's'} so far. This is a useful starting direction, not a proven long-term pattern.`}
                  </p>
                </div>
                <button className="primary" onClick={buildWeek} disabled={activeWeeklyPlan}>
                  <CalendarDays size={18} /> {activeWeeklyPlan ? `Your week is active · ${weeklyPlanRemainingText}` : 'Build My Week'}
                </button>
              </div>
              {weekPlanWindow && (
                <div className="weekly-plan-window" role="status">
                  <strong>{activeWeeklyPlan ? 'This strategy is locked for seven days.' : 'The previous seven-day strategy has expired.'}</strong>
                  <span>Created {new Date(weekPlanWindow.createdAt).toLocaleString(undefined, { timeZone: weekPlanWindow.timezone })} · expires {new Date(weekPlanWindow.expiresAt).toLocaleString(undefined, { timeZone: weekPlanWindow.timezone })} ({weekPlanWindow.timezone})</span>
                  <small>Each day stays flexible. Life Pulse does not know your calendar; choose a genuinely available time for any priority you decide to act on.</small>
                </div>
              )}
              {weeklyPlanDays.length > 0 && (
                <div className="weekly-plan-days" aria-label="Seven-day strategy timeline">
                  {weeklyPlanDays.map(day => {
                    const record = history.find(item => item.date === day.date);
                    const allocation = weekPlanWindow?.allocations?.find(item => item.date === day.date);
                    const missionText = allocation?.adjustedMissionDescription || allocation?.missionDescription;
                    const outcomeLabel = allocation?.outcome === 'did'
                      ? 'Completed through the linked mission'
                      : allocation?.outcome === 'missed'
                        ? 'Missed and recorded honestly'
                        : allocation?.outcome === 'adjusted'
                          ? 'Adjusted; actual mission outcome still pending'
                          : allocation?.relatedMissionId
                            ? 'Awaiting the linked mission outcome'
                            : 'No additional mission selected';
                    return (
                      <article key={day.date} className={`weekly-plan-day weekly-plan-day-${day.status}`}>
                        <span>DAY {day.dayNumber} · {day.status === 'current' ? 'TODAY' : day.status.toUpperCase()}</span>
                        <strong>{new Date(`${day.date}T12:00:00Z`).toLocaleDateString(undefined, { timeZone: weekPlanWindow?.timezone, weekday: 'short', month: 'short', day: 'numeric' })}</strong>
                        <b>{missionText || weekPlan[day.dayNumber - 1] || 'No extra mission was selected.'}</b>
                        {allocation?.relatedMissionId && (
                          <small>{allocation.lifeLane} · {allocation.priority} priority{allocation.suggestedTime ? ` · planned for ${allocation.suggestedTime}` : ''}</small>
                        )}
                        <small>{allocation?.completionDefinition || 'Choose a genuinely available time; Life Pulse does not know your calendar.'}</small>
                        <em>{outcomeLabel}</em>
                        {record && <small>Sealed · {record.completed}/{record.total} completed · {record.areas.length} lanes</small>}
                        {activeWeeklyPlan && allocation?.relatedMissionId && allocation.outcome === 'pending' && (
                          adjustingPlanDate === day.date ? (
                            <div className="weekly-plan-adjust-form">
                              <label htmlFor={`plan-adjust-${day.date}`}>Adjusted action</label>
                              <input
                                id={`plan-adjust-${day.date}`}
                                value={planAdjustmentText}
                                onChange={event => setPlanAdjustmentText(event.target.value.slice(0, 180))}
                              />
                              <div>
                                <button type="button" className="secondary" onClick={() => adjustPlanAllocation(day.date)}>Save adjustment</button>
                                <button type="button" className="text-button" onClick={() => {
                                  setAdjustingPlanDate(null);
                                  setPlanAdjustmentText('');
                                }}>Cancel</button>
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              className="text-button weekly-plan-adjust"
                              onClick={() => {
                                setAdjustingPlanDate(day.date);
                                setPlanAdjustmentText(missionText || '');
                              }}
                            >
                              Adjust this action
                            </button>
                          )
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
              <div className="weekly-grid">
                <div>
                  <span className="micro">WORKING</span>
                  <strong>{weeklyAverage >= 70 ? 'Recent execution' : 'Simple wins'}</strong>
                  <p>
                    {weeklyAverage >= 70
                      ? 'Your recent score supports protecting the rhythm.'
                      : 'Your recent score says simplicity is currently the better strategy.'}
                  </p>
                </div>
                <div>
                  <span className="micro">WATCHING</span>
                  <strong>
                    {lifeCoverage.evidenceDays < 3 ? 'Evidence' : lifeCoverage.count <= 2 ? 'Coverage' : load > 18 ? 'Overload' : 'Consistency'}
                  </strong>
                  <p>
                    {lifeCoverage.evidenceDays < 3
                      ? `Only ${lifeCoverage.evidenceDays} sealed day${lifeCoverage.evidenceDays === 1 ? '' : 's'} appear in this seven-day window. The record is too thin to call any lane a pattern.`
                      : lifeCoverage.count <= 2
                      ? `${lifeCoverage.count}/7 lanes have completed recorded activity in the current window. This is coverage evidence, not proof of neglect; choose whether another lane matters to you.`
                      : load > 18
                        ? 'Your current plan is carrying too much critical work.'
                        : 'No low-coverage or heavy-load signal needs a stronger intervention right now.'}
                  </p>
                </div>
                <div>
                  <span className="micro">NEXT RULE</span>
                  <strong>
                    {weeklyAverage >= 75
                      ? 'Protect + stretch'
                      : 'Reduce + stabilize'}
                  </strong>
                  <p>
                    {weeklyAverage >= 75
                      ? 'Keep the strongest shape and add one controlled challenge.'
                      : 'Reduce major commitments and protect one repeatable win.'}
                  </p>
                </div>
              </div>
              {weekPlan.length > 0 && (
                <div className="week-plan">
                  {weekPlan.map((item, index) => (
                    <div key={item}>
                      <span>{item.startsWith('ACTION:') ? `WEEK FOCUS ${index + 1}` : 'INPUT NEEDED'}</span>
                      <strong>{item}</strong>
                    </div>
                  ))}
                </div>
              )}
              <div className="button-row">
                <button className="secondary" onClick={() => share('week')}>
                  <Share2 size={16} /> Share my week
                </button>
              </div>
            </section>

            </details>
            )}

            {(premiumActive || history.length >= 3) && (
            <details className="glass replay-module"><summary><span><strong>Strategy Lab</strong><small>{premiumActive ? 'Choose a direction to test' : 'Preview Premium strategy'}</small></span></summary>
            <section className="glass panel strategy-lab-panel">
              <div className="section-head">
                <div>
                  <div className="eyebrow">STRATEGY LAB</div>
                  <h3>{premiumActive ? 'Choose the direction the Engine should optimize around.' : 'Preview your long-range direction.'}</h3>
                  <p>
                    {premiumActive
                      ? 'Premium turns the direction you choose into a live thread the Engine can keep using.'
                      : 'You can see the direction now. Applying it is part of the recurring Premium engine.'}
                  </p>
                </div>
                {!premiumActive && (
                  <button className="secondary" onClick={() => setTab('premium')}>
                    Unlock Strategy Lab
                  </button>
                )}
              </div>
              <div className="scenario-grid">
                {(Object.keys(scenarios) as Array<keyof typeof scenarios>).map(item => (
                  <button
                    key={item}
                    className={selectedScenario === item ? 'scenario-selected' : ''}
                    onClick={() => {
                      setSelectedScenario(item);
                      setToast(`${item} preview selected.`);
                      haptic(10);
                    }}
                  >
                    <strong>{item}</strong>
                    <span>{scenarios[item][0]}</span>
                  </button>
                ))}
              </div>
              <div className="scenario-output">
                {scenario.map(item => (
                  <span key={item}>✓ {item}</span>
                ))}
              </div>
              <div className="strategy-apply-row">
                <div>
                  <span className="micro">STRATEGY STATUS</span>
                  <strong>{strategyIntent === selectedScenario ? `${selectedScenario} is active` : `${selectedScenario} is previewed`}</strong>
                  <p>
                    {premiumActive
                      ? strategyIntent === selectedScenario
                        ? activeWeeklyPlan ? 'Your seven-day experiment is active. Deep Expert can use this direction.' : 'Direction saved. Add a real open commitment before starting a seven-day experiment.'
                        : 'Apply it when this is the direction you actually want the Engine to use.'
                      : 'Preview only in Free. Premium can apply the strategy.'}
                  </p>
                </div>
                <button className="primary" onClick={() => (premiumActive ? applyScenario() : setTab('premium'))}>
                  <Target size={17} /> {premiumActive ? 'Apply this strategy' : 'Unlock & apply'}
                </button>
              </div>
              {premiumActive && strategyIntent === selectedScenario && (activeWeeklyPlan ? (
                <button className="secondary" onClick={() => {
                  const weekly = document.getElementById('weekly-strategy-module') as HTMLDetailsElement | null;
                  if (weekly) { weekly.open = true; weekly.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
                }}>Review seven-day experiment</button>
              ) : (
                <button className="secondary" onClick={() => setTab('today')}>Add a real commitment</button>
              ))}
            </section>
            </details>
            )}

          </main>
        )}

        {tab === 'premium' && (
          <main className={`stack premium-page ${premiumActive ? 'is-active' : 'is-free'}`}>
            <section className="premium-hero premium-hero-modern glass">
              <div>
                <div className="stage-line">
                  <span className="pill">LIFE PULSE PREMIUM</span>
                  {premiumActive && <span className="mode-chip">PREMIUM ACTIVE</span>}
                </div>
                <h2>
                  {premiumActive
                    ? 'You are no longer looking at each day in isolation.'
                    : 'A second mind for the choices that matter.'}
                </h2>
                <p className="premium-hero-copy">
                  {premiumActive
                    ? 'Keep using the history to make the next decision more specific. Premium is valuable when it helps you understand a recurring pattern and choose a clear experiment.'
                    : 'Deep Expert weighs your real options today. As your record grows, the guidance becomes more personal.'}
                </p>
                {!premiumActive && (
                  <div className="premium-hero-entry">
                    <button
                      className="primary premium-hero-cta"
                      onClick={() => document.getElementById('life-pulse-decision-room-input')?.focus()}
                    >
                      Try my decision free
                    </button>
                    <a className="premium-price-jump" href="#premium-plans">See plans &amp; pricing{monthlyPricingReady ? ` · ${monthlyPrice}/mo` : ''}</a>
                  </div>
                )}
                {history.length > 0 ? (
                  <div className="premium-metrics">
                    <div><strong>{history.length}</strong><span>sealed days</span></div>
                    <div><strong>{pattern.confidence.toUpperCase()}</strong><span>pattern confidence</span></div>
                    <div><strong>{life.score}</strong><span>recorded Pulse</span></div>
                  </div>
                ) : (
                  <div className="premium-first-step">
                    <span>NO HISTORY REQUIRED TO START</span>
                    <strong>Bring one real decision. Get a useful first review today.</strong>
                    <small>Your personal patterns become more specific as you record real days. No history is invented to fill the gap.</small>
                  </div>
                )}
              </div>
              <div className={`premium-status-card ${premiumActive ? 'active' : ''}`}>
                <span className="micro">ACCESS</span>
                <strong>{premiumLoading ? 'Checking…' : premiumActive ? 'PREMIUM · FULL ACCESS' : 'FREE · CORE ACCESS'}</strong>
                <p>
                  {premiumActive
                    ? 'Full paid engine active while your subscription is active.'
                    : 'Core planner, score, challenges and evidence reads stay yours.'}
                </p>
              </div>
            </section>

            {authUser && billingNeedsAttention && (
              <section className="glass panel premium-billing-notice" role="status" aria-live="polite">
                <div>
                  <div className="eyebrow">BILLING ATTENTION</div>
                  <h3>{premiumBilling.riskReviewRequired ? 'Billing is under review.' : premiumBilling.billingStatus === 'cancelled' ? 'Your subscription is scheduled to end.' : premiumBilling.billingStatus === 'past_due' ? 'Your renewal needs attention.' : premiumBilling.billingStatus === 'on_hold' ? 'Your subscription is on hold.' : 'We could not confirm a recent payment.'}</h3>
                  <p>
                    {premiumBilling.riskReviewRequired
                      ? 'A refund or dispute event requires review, so Premium access is paused. Contact Life Pulse support if you believe this is incorrect.'
                      : premiumBilling.billingStatus === 'cancelled' && premiumBilling.accessUntilAt && premiumActive
                        ? `Your cancellation is scheduled. Premium remains active through ${new Date(premiumBilling.accessUntilAt).toLocaleString()}.`
                      : premiumBilling.billingStatus === 'past_due' && premiumBilling.pastDueEndsAt && premiumActive
                      ? `Your Premium access remains available during the payment grace period ending ${new Date(premiumBilling.pastDueEndsAt).toLocaleString()}. Update your payment method before then to avoid interruption.`
                      : premiumBilling.billingStatus === 'past_due'
                        ? 'The provider grace period has ended or no valid grace deadline was supplied, so Premium access is paused. Update your payment method in the secure billing portal to recover the subscription.'
                        : premiumBilling.billingStatus === 'on_hold'
                        ? 'Dodo has placed this subscription on hold. Open the secure billing portal to review the payment method and available recovery options.'
                        : 'Your Premium access is unchanged while this payment attempt is reviewed. Check your payment method in the secure billing portal if the charge does not recover.'}
                  </p>
                  {premiumBilling.paymentRetryAttempt > 0 && <small>Payment retry attempt recorded: {premiumBilling.paymentRetryAttempt}.</small>}
                </div>
                <button className="primary" onClick={() => void manageSubscription()} disabled={portalBusy}>{portalBusy ? 'Opening billing…' : premiumBilling.billingStatus === 'cancelled' ? 'Manage subscription' : 'Update payment method'}</button>
              </section>
            )}

            {authUser && aiUsage && (
              <section className="glass panel ai-usage-card" aria-label="AI usage allowance">
                <div>
                  <div className="eyebrow">TRANSPARENT AI ALLOWANCE</div>
                  <h3>Your daily reasoning allowance</h3>
                  <p>AI-assisted requests are limited to protect reliability. Built-in evidence checks do not use this allowance.</p>
                </div>
                <div className="ai-usage-numbers">
                  <strong>{aiUsage.daily.used}<span> / {aiUsage.daily.limit}</span></strong>
                  <small>{aiUsage.daily.remaining} reasoning request{aiUsage.daily.remaining === 1 ? '' : 's'} remaining today</small>
                  <small>{aiUsage.daily.tokens.toLocaleString()} / {aiUsage.daily.tokenLimit.toLocaleString()} tokens used today</small>
                </div>
              </section>
            )}

            <section id="decision-room" className="glass panel premium-decision-room" aria-label="Life Pulse Decision Room">
              <div className="section-head">
                <div>
                  <div className="eyebrow">DECISION ROOM · TRY IT BEFORE YOU PAY</div>
                  <h3>{premiumActive ? 'Bring the decision you want Deep Expert to challenge.' : 'Try a real decision before choosing Premium.'}</h3>
                  <p>{premiumActive ? 'Deep Expert continues from the earlier conversation and can compare your current trade-off with up to 30 recent sealed days.' : 'Get a useful read from today’s workload and priorities, without inventing a personal history.'}</p>
                </div>
              </div>

              {restoredDecision && <p className="decision-resume-note" role="status">Your saved decision is ready. Review or edit it, then ask Deep Expert when Premium is active. Nothing is sent automatically.</p>}
              <form className="premium-decision-form" onSubmit={event => { event.preventDefault(); void askExpert(decisionRoomDraft); }}>
                <label htmlFor="life-pulse-decision-room-input">What decision are you trying to make?</label>
                <textarea id="life-pulse-decision-room-input" rows={3} maxLength={premiumActive ? 1000 : 500} value={decisionRoomDraft} onChange={event => setDecisionRoomDraft(event.target.value)} placeholder={expertTurns.length ? 'Ask a follow-up or add a new constraint…' : 'Example: I have 90 minutes, a deadline tomorrow and another priority. What should I protect first?'} />
                {localDecisionEvidence && <p className="decision-resume-note" role="status"><b>Built-in time check:</b> {localDecisionEvidence} {localDecisionEvidence.includes('shortfall') ? 'All full tasks cannot fit without changing the plan.' : 'You can ask for a deeper trade-off review if you need it.'}</p>}
                <div className="premium-decision-actions">
                  <button className="primary" type="submit" disabled={!decisionRoomDraft.trim() || expertLoading}>{expertLoading ? 'Thinking through the decision…' : decisionReadSource === 'local' ? 'Retry decision read' : expertTurns.length ? 'Ask a follow-up' : premiumActive ? 'Ask Deep Expert' : 'Get my free decision read'}</button>
                  {!premiumActive && <span>Free · no account required for this current-decision read</span>}
                  {premiumActive && <span>Deep Expert · compares your options and uses recorded evidence where available</span>}
                  {(expertTurns.length > 0 || decisionFailure) && <button type="button" className="secondary decision-new" disabled={expertLoading} onClick={startNewDecision}>Start a new decision</button>}
                </div>
              </form>
              <details className="premium-decision-disclosure">
                <summary>Privacy and AI use</summary>
                <p>Submitting sends your decision and selected task context to the configured AI provider for this read. Avoid sensitive information. Life Score, Life Balance, XP, streaks and character practice are calculated locally from your recorded history; the planner remains usable when AI is unavailable.</p>
              </details>
              {expertTurns.length > 0 && (
                <div className="premium-chat-thread" aria-live="polite">
                  {expertTurns.slice(-2).map((turn, index) => (
                    <article className={turn.role === 'user' ? 'premium-chat-turn user' : 'premium-chat-turn assistant'} key={index}>
                      <strong>{turn.role === 'user' ? 'YOU' : 'LIFE PULSE'}</strong>
                      {turn.role === 'assistant' ? <ExpertAdvice content={turn.content} /> : <p>{turn.content}</p>}
                    </article>
                  ))}
                  {expertLoading && <article className="premium-chat-turn assistant"><strong>LIFE PULSE</strong><p>Thinking through your follow-up and the context you already shared…</p></article>}
                </div>
              )}
              {decisionFailure && <div className="decision-local-fallback" role="status"><strong>{decisionFailure.kind === 'limit' ? 'AI usage limit reached' : decisionFailure.kind === 'access' ? 'Account access needs attention' : decisionFailure.kind === 'quality' ? 'The answer did not pass an accuracy check' : 'The AI response is temporarily unavailable'}</strong><p>{decisionFailure.text}</p><small>Your question is kept above. This is a local worksheet, not an AI answer.</small></div>}
              {selectedExpertMove && !sealedToday && <div className="decision-next-step"><strong>Put the recommendation to work.</strong><p>{selectedExpertMove}</p><button className="primary" type="button" onClick={useExpertMove}>Use as my next move</button><small>Editable draft only. No XP is awarded until you complete and record the move.</small></div>}
              {expertTurns.length > 0 && !premiumActive && !decisionFailure && (
                <>
                  <p className="premium-first-read-note">{decisionReadSource === 'local' ? 'AI reasoning is temporarily unavailable; this is your local evidence read, not a Deep Expert review. Your planner remains available.' : 'This is a first-pass read of the decision you shared and today’s available signal—not a proven personal pattern.'}</p>
                  {decisionReadSource === 'ai' && <div className="decision-next-step"><strong>Want a fuller decision review?</strong><p>Compare the alternatives, identify their costs and build a concrete next step with a measurable checkpoint.</p><a className="primary" href="#premium-plans">Compare Premium plans</a></div>}
                </>
              )}
            </section>

            {!premiumActive && (
              <details className="glass panel premium-example-preview" aria-labelledby="premium-example-title">
                <summary>See an example decision review</summary>
                <div className="premium-example-content">
                <div className="eyebrow">ILLUSTRATIVE DECISION · NOT A CUSTOMER RESULT</div>
                <h3 id="premium-example-title">Two job offers. One choice with real trade-offs.</h3>
                <div className="premium-example-options">
                  <article><span>OFFER A</span><strong>Higher salary</strong><p>More income now, but a longer commute and less time for a side project.</p></article>
                  <article><span>OFFER B</span><strong>More room to grow</strong><p>Lower starting pay, but better hours and more time to build a valuable skill.</p></article>
                </div>
                <div className="premium-example-result">
                  <strong>Example of a useful decision review</strong>
                  <p>If your essential expenses are covered by B, its saved commute time could support the skill you want to build. If B cannot cover essentials, A may be safer. Before deciding, compare take-home pay after commute costs, actual hours, and the value of a specific skill-building block. Ask both employers about flexibility; test the proposed weekly routine for seven days if possible.</p>
                </div>
                <small>The right recommendation depends on your actual salary, costs, obligations and priorities. The example demonstrates the kind of reasoning—not a pre-decided answer.</small>
                </div>
              </details>
            )}

            {!premiumActive && (
              <section id="premium-plans" className="premium-plans premium-plans-modern">
                {aiUnavailable && <p className="decision-checkout-note" role="status">Decision support did not complete your last request. Please retry above before purchasing; your free planner remains available.</p>}
                {!aiUnavailable && expertTurns.some(turn => turn.role === 'user') && <label className="decision-checkout-note decision-keep-question"><input type="checkbox" checked={keepDecisionAfterCheckout} onChange={event => setKeepDecisionAfterCheckout(event.target.checked)} /> Keep my last decision as an editable draft after checkout (this tab only).</label>}
                <article className="glass plan-card featured premium-plan-card">
                  <span className="plan-label">MONTHLY</span>
                  <h3>Premium, billed monthly</h3>
                  <strong className="plan-price"><span className="plan-price-amount">{monthlyPrice}</span>{monthlyPricingReady && <span className="plan-price-period">/mo</span>}</strong>
                  <p className="premium-plan-intro">Same full Premium access. Renews monthly unless cancelled.</p>
                  {premiumPricing.countryCode && monthlyPricingReady && !premiumPricing.monthly.localized && (
                    <small className="premium-region-price-note">Dodo currently quotes this monthly plan in USD for your country.</small>
                  )}
                  <div className="plan-points">
                    <span><span><b>Deep Expert</b> compares your choices, constraints and opportunity costs.</span></span>
                    <span><span><b>Strategy Lab</b> turns a recommendation into a seven-day experiment.</span></span>
                    <span><span><b>Pattern Replay</b> tests what keeps repeating as your record grows.</span></span>
                    <span><span><b>Monthly Direction Review</b> tracks change from your own sealed history.</span></span>
                  </div>
                  <button className="primary" disabled={!monthlyPricingReady || expertLoading || aiUnavailable || checkoutPlan === 'monthly'} onClick={() => void startCheckout('monthly')}>
                    {aiUnavailable ? 'Retry decision support first' : checkoutPlan === 'monthly' ? 'Opening checkout…' : monthlyPricingReady ? `Start Premium Monthly · ${monthlyPrice}/mo` : premiumPricing.status === 'loading' ? 'Checking price…' : 'Monthly price unavailable'}
                  </button>
                </article>

                <article className="glass plan-card premium-plan-card">
                  <span className="plan-label">ANNUAL</span>
                  <h3>Premium, billed annually</h3>
                  <strong className="plan-price"><span className="plan-price-amount">{annualPrice}</span>{annualPricingReady && <span className="plan-price-period">/year</span>}</strong>
                  <p className="premium-plan-intro">Same full Premium access. Renews annually unless cancelled.</p>{annualPricingReady && monthlyPricingReady && premiumPricing.annual.currency === premiumPricing.monthly.currency && premiumPricing.annual.amount < premiumPricing.monthly.amount * 12 && <small className="premium-savings">Save {Math.floor((1 - premiumPricing.annual.amount / (premiumPricing.monthly.amount * 12)) * 100)}% compared with 12 monthly payments.</small>}
                  {premiumPricing.countryCode && annualPricingReady && !premiumPricing.annual.localized && (
                    <small className="premium-region-price-note">Dodo currently quotes this annual plan in USD for your country.</small>
                  )}
                  <div className="plan-points">
                    <span><span><b>Deep Expert</b> compares your choices, constraints and opportunity costs.</span></span>
                    <span><span><b>Strategy Lab</b> turns a recommendation into a seven-day experiment.</span></span>
                    <span><span><b>Pattern Replay</b> tests what keeps repeating as your record grows.</span></span>
                    <span><span><b>Monthly Direction Review</b> tracks change from your own sealed history.</span></span>
                  </div>
                  <button className="primary" disabled={!annualPricingReady || expertLoading || aiUnavailable || checkoutPlan === 'annual'} onClick={() => void startCheckout('annual')}>
                    {aiUnavailable ? 'Retry decision support first' : checkoutPlan === 'annual' ? 'Opening checkout…' : annualPricingReady ? `Start Premium Annual · ${annualPrice}/year` : premiumPricing.status === 'loading' ? 'Checking price…' : 'Annual price unavailable'}
                  </button>
                </article>
              </section>
            )}

            {premiumActive && (
              <section className="glass panel premium-unlocked">
                <div>
                  <div className="eyebrow">FULL ACCESS CONFIRMED</div>
                  <h3>Your Premium engine is fully unlocked.</h3>
                  <p>The longer you use it, the less tomorrow has to be guessed.</p>
                </div>
                <div className="button-row">
                  <button className="secondary" onClick={() => setTab('journey')}>Open my intelligence</button>
                  <button className="secondary" onClick={manageSubscription} disabled={portalBusy}>{portalBusy ? 'Opening billing…' : 'Manage subscription'}</button>
                </div>
              </section>
            )}

            {premiumActive && (
              <section className="glass panel premium-monthly-review">
                <div className="eyebrow">YOUR MONTHLY DIRECTION REVIEW</div>
                <h3>{latestLifeMonth ? `${showingCurrentLifeMonth ? 'Your month so far' : 'Your most recent recorded month'} · ${latestLifeMonthLabel}` : 'Your first review starts with your first sealed day.'}</h3>
                {latestLifeMonth ? (
                  <>
                    <div className="premium-monthly-review-grid">
                      <article><strong>{latestLifeMonth.sealedDays.toLocaleString()}</strong><span>sealed days recorded</span></article>
                      <article><strong>{latestLifeMonth.completedMoves.toLocaleString()} / {latestLifeMonth.plannedMoves.toLocaleString()}</strong><span>moves completed / planned</span></article>
                      <article><strong>{latestLifeMonth.scoreChange > 0 ? '+' : ''}{latestLifeMonth.scoreChange}</strong><span>recorded Pulse change</span></article>
                      <article><strong>{latestLifeMonth.balanceChange > 0 ? '+' : ''}{latestLifeMonth.balanceChange}</strong><span>recorded Balance change</span></article>
                    </div>
                    <p>{monthlyLaneSummary ? `Most represented recorded lanes: ${monthlyLaneSummary}. ` : 'No lane distribution is available in this month’s record. '}{previousLifeMonth ? `Compared with ${previousLifeMonthLabel}: ${previousLifeMonth.sealedDays} sealed days and ${previousLifeMonth.completedMoves} of ${previousLifeMonth.plannedMoves} planned moves in the prior record. Review what changed, what repeated and which lane deserves your next adjustment.` : 'This is your first recorded month in the archive. As another month accumulates, you will be able to compare actual changes instead of relying on memory.'}</p>
                  </>
                ) : (
                  <p>No activity has been invented for this review. Seal a day to start a record of completed moves, Pulse change and Balance change; the review will grow from those entries.</p>
                )}
                <div className="button-row">
                  <button className="secondary" onClick={() => setTab('journey')}>Review my recorded history</button>
                  <button className="primary" onClick={bringMonthlyReviewToExpert}>Bring this review into Deep Expert</button>
                </div>
              </section>
            )}

          </main>
        )}

        {accountOpen && (
          <div className="account-overlay" role="dialog" aria-modal="true" aria-labelledby="account-title">
            <form className="account-dialog glass" onSubmit={submitAccount}>
              <button type="button" className="account-dialog-close" aria-label="Close account panel" onClick={() => { setAccountOpen(false); setPendingCheckoutPlan(null); setAccountIntent(null); setAccountFlowStatus('idle'); setAccountFlowMessage(''); }}>×</button>
              <div className="eyebrow">LIFE PULSE ACCOUNT</div>
              <h2 id="account-title">{accountUserSignedInNeedsSync ? 'Finish cloud sync' : accountMode === 'signup' ? 'Create your account' : accountMode === 'reset' ? 'Reset your password' : 'Welcome back'}</h2>
              <p>{accountUserSignedInNeedsSync ? 'Firebase authentication is confirmed. Retry cloud sync before signing out so your latest account memory is saved.' : accountMode === 'signup' ? 'Your tasks stay local unless you choose to sync. An account lets you bring your sealed history to another device.' : accountMode === 'reset' ? 'We’ll send a secure password reset link to your email address.' : 'Sign in to sync your history, keep Premium tied to your account, and restore your progress on another device.'}</p>
              {accountIntent === 'checkout' && pendingCheckoutPlan && <p className="account-checkout-summary"><strong>Selected: Premium {pendingCheckoutPlan === 'monthly' ? 'Monthly' : 'Annual'}</strong> · {pendingCheckoutPlan === 'monthly' ? `${monthlyPrice}/month` : `${annualPrice}/year`}. Your account links the subscription to your progress. Payment is completed securely by Dodo after sign-in and cloud sync.</p>}
              {!isFirebaseConfigured && <div className="account-config-warning">Account management needs Firebase web configuration in your Cloudflare build variables. Local Life Pulse remains usable until that is added.</div>}
              {accountUserSignedInNeedsSync ? (
                <div className="account-sync-needed" role="status" aria-live="polite">
                  <strong>You're signed in. Your cloud sync needs attention.</strong>
                  <p>{syncErrorMessage}</p>
                  <button className="primary account-submit" type="button" onClick={() => void retryAccountSync()} disabled={syncBusy}>Retry Sync</button>
                </div>
              ) : (
                <>
                  {accountFlowMessage && (
                    <div className={`account-flow-state ${accountFlowStatus === 'error' ? 'flow-error' : ''}`} role={accountFlowStatus === 'error' ? 'alert' : 'status'} aria-live="polite">
                      <strong>{accountFlowStatus === 'error' ? 'FIREBASE AUTHENTICATION NEEDS ATTENTION' : accountFlowMessage}</strong>
                      {accountFlowStatus === 'error' && <p>{accountFlowMessage}</p>}
                    </div>
                  )}
                  <label htmlFor="account-email">Email address</label>
                  <input id="account-email" type="email" autoComplete="email" required value={accountEmail} onChange={event => setAccountEmail(event.target.value)} placeholder="you@example.com" />
                  {accountMode !== 'reset' && <>
                    <label htmlFor="account-password">Password</label>
                    <input id="account-password" type="password" minLength={6} autoComplete={accountMode === 'signup' ? 'new-password' : 'current-password'} required value={accountPassword} onChange={event => setAccountPassword(event.target.value)} placeholder="At least 6 characters" />
                  </>}
                  <button className="primary account-submit" type="submit" disabled={accountBusy || !isFirebaseConfigured}>{accountBusy ? accountFlowStatus === 'connecting' ? 'Connecting cloud memory…' : 'Authenticating…' : accountMode === 'signup' ? 'Create account' : accountMode === 'reset' ? 'Send reset link' : 'Sign in securely'}</button>
                  <div className="account-switches">
                    {accountMode === 'signin' && <>
                      <button type="button" onClick={() => { setAccountMode('signup'); setAccountFlowStatus('idle'); setAccountFlowMessage(''); }}>Create an account</button>
                      <button type="button" onClick={() => { setAccountMode('reset'); setAccountFlowStatus('idle'); setAccountFlowMessage(''); }}>Forgot password?</button>
                    </>}
                    {accountMode !== 'signin' && <button type="button" onClick={() => { setAccountMode('signin'); setAccountFlowStatus('idle'); setAccountFlowMessage(''); }}>Back to sign in</button>}
                    {authUser && <button type="button" onClick={async () => { try { await resendVerificationEmail(); setToast('Verification email sent.'); } catch (error) { setToast(firebaseAuthErrorMessage(error)); } }}>Resend verification email</button>}
                  </div>
                </>
              )}
              <small>Never share your password. Life Pulse never asks for your Dodo API key or payment details in chat.</small>
            </form>
          </div>
        )}

        <footer>
          <Sparkles size={15} />
          Observe → understand → recommend → adapt → measure → repeat.
          <nav className="legal-footer-links" aria-label="Site information"><a href="/about/">About</a><a href="/privacy/">Privacy</a><a href="/terms/">Terms</a><a href="/billing/">Billing & cancellation</a><a href="/contact/">Contact</a></nav>
        </footer>

        {badgeCelebration.length > 0 && !sealResult && (
          <div className="badge-overlay" role="dialog" aria-modal="true" aria-labelledby="badge-celebration-title">
            <div className="badge-celebration-card glass">
              <button type="button" className="close-seal icon-button" aria-label="Close badge celebration" onClick={() => setBadgeCelebration([])}><X size={18} /></button>
              <div className="badge-celebration-icon"><Trophy size={30} /></div>
              <span className="pill">MILESTONE UNLOCKED</span>
              <h2 id="badge-celebration-title">Your progress has a new marker.</h2>
              <p>These badges were earned through actions you actually recorded. No points were awarded for simply opening the app.</p>
              <div className="badge-unlock-list">
                {badgeCelebration.map(badge => <div className="badge-unlock-item" key={badge.id}><span>{badge.icon}</span><div><strong>{badge.name}</strong><small>{badge.description}</small></div><CheckCircle2 size={18} /></div>)}
              </div>
              <button className="primary" onClick={() => setBadgeCelebration([])}>Keep going</button>
            </div>
          </div>
        )}

        {sealResult && (
          <div className="seal-overlay" role="dialog" aria-modal="true">
            <div className="seal-card glass">
              <button
                className="close-seal icon-button"
                aria-label="Close day summary"
                onClick={closeSeal}
              >
                <X size={18} />
              </button>
              <div className="seal-icon">
                <Check size={30} />
              </div>
              <span className="pill">DAY SEALED</span>
              <h2>{sealResult.firstSeal ? 'You created your first evidence of follow-through.' : 'That day is now evidence.'}</h2>
              <p>
                Your Life Score did <b>{sealResult.scoreDelta >= 0 ? '+' : ''}
                {sealResult.scoreDelta}</b> — and it is <b>not resetting</b>.
                Tomorrow starts from <b>{sealResult.scoreAfter}</b>.
              </p>
              <p className="seal-local-moment">Life Pulse day {sealResult.lifePulseDayNumber} · sealed at {sealResult.localTime} ({sealResult.timezone})</p>
              <div className="seal-stats">
                <div><span>Life Score</span><strong>{sealResult.scoreAfter}</strong></div>
                <div><span>Life Coverage</span><strong>{sealResult.coverage}/7</strong></div>
                <div><span>Moves completed</span><strong>{sealResult.completed}/{sealResult.total}</strong></div>
              </div>
              <p className="seal-balance-note">The stored Balance value ({sealResult.balanceAfter}) remains in your history; it is separate from this seven-day coverage measure.</p>
              {sealResult.firstSeal && (
                <div className="first-seal-reading">
                  <span className="micro">YOUR FIRST SIGNAL</span>
                  <p>{sealResult.lanes.length
                    ? `You showed up in ${sealResult.lanes.length} life lane${sealResult.lanes.length === 1 ? '' : 's'} today. That is real attention recorded in ${sealResult.lanes.join(', ')}.`
                    : 'No completed lane action was recorded today. The seal still preserves an honest result, and no completion credit was invented.'}</p>
                  <strong>{sealResult.completed > 0 ? 'You now have a real starting point for what comes next.' : 'You can make the next move smaller. Today’s honest record is still yours.'}</strong>
                  <small>Your next day starts with this record. Repeated evidence will make your future guidance more specific.</small>
                </div>
              )}
              {badgeCelebration.length > 0 && <div className="seal-earned-badges"><span className="micro">MILESTONE UNLOCKED</span>{badgeCelebration.map(badge => <div className="badge-unlock-item" key={badge.id}><span>{badge.icon}</span><div><strong>{badge.name}</strong><small>{badge.description}</small></div><CheckCircle2 size={18} /></div>)}</div>}
              <div className="seal-xp-reward"><Sparkles size={18} /><div><strong>+{XP_PER_SEALED_DAY} XP day-close bonus</strong><small>{sealResult.xpEarned} XP earned across real move outcomes, challenge and seal</small></div></div>
              <div className="tomorrow-card">
                <span className="micro">TOMORROW'S HANDOFF</span>
                <strong>{sealResult.tomorrow}</strong>
              </div>
              {sealResult.firstSeal && !premiumActive && (
                <div className="seal-decision-entry">
                  <span className="micro">OPTIONAL SECOND OPINION</span>
                  <button className="secondary" onClick={() => { if (!decisionRoomDraft.trim()) setDecisionRoomDraft('What is the most useful priority for my next day, based on the outcome I recorded?'); closeSeal(); setTab('premium'); }}>Try a free decision read</button>
                </div>
              )}
              {sealResult.lanes.length > 0 && (
                <div className="seal-lanes">
                  <span className="micro">LANES TOUCHED</span>
                  <strong>{sealResult.lanes.join(' · ')}</strong>
                </div>
              )}
              <div className="button-row">
                <button className="primary" onClick={() => { closeSeal(); setTab('today'); }}>
                  Back to Today
                </button>
                <button className="secondary" onClick={() => share('pulse')}>
                  <Share2 size={16} /> Share my progress
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
      <AnalyticsConsentNotice />
    </div>
  );
}
