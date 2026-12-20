import { mergeWeeklyPlanWindows } from './weeklyPlan.js';
import { mergeFutureSelfStates } from './futureSelf.js';

type RecordValue = Record<string, unknown>;

const isRecord = (value: unknown): value is RecordValue =>
  Boolean(value && typeof value === 'object' && !Array.isArray(value));

function records(value: unknown): RecordValue[] {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}

export function selectLocalCoreSnapshot(
  userId: string,
  savedOwner: string | null,
  accountSnapshot: unknown,
  guestSnapshot: unknown,
  currentSnapshot: unknown,
  emptySnapshot: unknown,
): RecordValue {
  if (savedOwner && savedOwner !== userId) {
    if (isRecord(accountSnapshot)) return accountSnapshot;
    if (isRecord(guestSnapshot)) return guestSnapshot;
    return isRecord(emptySnapshot) ? emptySnapshot : {};
  }
  return isRecord(currentSnapshot) ? currentSnapshot : {};
}

export async function saveBeforeSignOut(
  syncLatest: () => Promise<boolean>,
  signOut: () => Promise<void>,
): Promise<boolean> {
  if (!(await syncLatest())) return false;
  await signOut();
  return true;
}

function uniqueRecords(
  remoteValue: unknown,
  localValue: unknown,
  keyFor: (record: RecordValue) => string | null,
  preferLocal?: (remote: RecordValue, local: RecordValue) => boolean,
): RecordValue[] {
  const merged = new Map<string, RecordValue>();
  for (const record of records(remoteValue)) {
    const key = keyFor(record);
    if (key) merged.set(key, record);
  }
  for (const record of records(localValue)) {
    const key = keyFor(record);
    if (!key) continue;
    const previous = merged.get(key);
    if (!previous || preferLocal?.(previous, record)) merged.set(key, record);
  }
  return [...merged.values()];
}

const recordKey = (record: RecordValue, property: string) =>
  typeof record[property] === 'string' && record[property]
    ? record[property] as string
    : null;

const taskIsMoreResolved = (remote: RecordValue, local: RecordValue) => {
  const resolution = (task: RecordValue) =>
    task.outcome === 'did' || task.outcome === 'missed' || task.done === true ? 2 : 1;
  if (resolution(remote) !== resolution(local)) return resolution(local) > resolution(remote);
  const remoteTime = Date.parse(String(remote.completedAt || remote.createdAt || '')) || 0;
  const localTime = Date.parse(String(local.completedAt || local.createdAt || '')) || 0;
  return localTime > remoteTime;
};

function mergeLedger(remote: unknown, local: unknown): unknown {
  if (!isRecord(remote)) return local;
  if (!isRecord(local)) return remote;
  const union = (key: string) => [...new Set([
    ...(Array.isArray(remote[key]) ? remote[key] as unknown[] : []),
    ...(Array.isArray(local[key]) ? local[key] as unknown[] : []),
  ].filter((item): item is string => typeof item === 'string'))];
  return {
    ...remote,
    ...local,
    total: Math.max(Number(remote.total) || 0, Number(local.total) || 0),
    rewardedTaskIds: union('rewardedTaskIds'),
    rewardedChallengeKeys: union('rewardedChallengeKeys'),
    sealedDates: union('sealedDates'),
  };
}

function mergeLife(remote: unknown, local: unknown, history: RecordValue[]): unknown {
  const remoteLife = isRecord(remote) ? remote : {};
  const localLife = isRecord(local) ? local : {};
  if (!history.length) return { ...remoteLife, ...localLife };
  const latest = history.reduce((newest, day) =>
    String(day.date || '') > String(newest.date || '') ? day : newest,
  );
  const scores = history.map(day => Number(day.score)).filter(Number.isFinite);
  return {
    ...remoteLife,
    ...localLife,
    score: Number.isFinite(Number(latest.score)) ? latest.score : localLife.score,
    balance: Number.isFinite(Number(latest.balance)) ? latest.balance : localLife.balance,
    totalSeals: Math.max(Number(remoteLife.totalSeals) || 0, Number(localLife.totalSeals) || 0, history.length),
    bestScore: Math.max(Number(remoteLife.bestScore) || 0, Number(localLife.bestScore) || 0, ...scores),
    lastSealDate: latest.date || null,
  };
}

export function mergeCoreSnapshots(localValue: unknown, remoteValue: unknown): RecordValue {
  const local = isRecord(localValue) ? localValue : {};
  const remote = isRecord(remoteValue) ? remoteValue : {};
  const history = uniqueRecords(
    remote.history,
    local.history,
    record => recordKey(record, 'date') || recordKey(record, 'id'),
  ).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

  const tasks = uniqueRecords(
    remote.tasks,
    local.tasks,
    record => recordKey(record, 'id'),
    taskIsMoreResolved,
  );
  const carryoverTasks = uniqueRecords(
    remote.carryoverTasks,
    local.carryoverTasks,
    record => recordKey(record, 'id'),
    taskIsMoreResolved,
  );
  const dailyCheckIns = uniqueRecords(
    remote.dailyCheckIns,
    local.dailyCheckIns,
    record => {
      const date = recordKey(record, 'date');
      const mode = recordKey(record, 'mode');
      return date && mode ? `${date}:${mode}` : null;
    },
  );
  const merged: RecordValue = {
    ...remote,
    ...local,
    tasks,
    carryoverTasks,
    history,
    dailyCheckIns,
    life: mergeLife(remote.life, local.life, history),
    xpLedger: mergeLedger(remote.xpLedger, local.xpLedger),
    futureSelf: mergeFutureSelfStates(remote.futureSelf, local.futureSelf),
    earnedBadgeIds: [...new Set([
      ...(Array.isArray(remote.earnedBadgeIds) ? remote.earnedBadgeIds : []),
      ...(Array.isArray(local.earnedBadgeIds) ? local.earnedBadgeIds : []),
    ].filter((item): item is string => typeof item === 'string'))],
    updatedAt: new Date().toISOString(),
  };
  const startDates = [remote.pulseStartedOn, local.pulseStartedOn]
    .filter((value): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value))
    .sort();
  if (startDates.length) merged.pulseStartedOn = startDates[0];

  if ((!Array.isArray(local.weekPlan) || local.weekPlan.length === 0) && Array.isArray(remote.weekPlan)) {
    merged.weekPlan = remote.weekPlan;
  }
  const mergedPlanWindow = mergeWeeklyPlanWindows(remote.weekPlanWindow, local.weekPlanWindow);
  if (mergedPlanWindow) merged.weekPlanWindow = mergedPlanWindow;
  else delete merged.weekPlanWindow;
  const planHistory = uniqueRecords(
    remote.weeklyPlanHistory,
    local.weeklyPlanHistory,
    record => recordKey(record, 'id'),
  ).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  if (planHistory.length) merged.weeklyPlanHistory = planHistory;
  else delete merged.weeklyPlanHistory;
  if ((local.strategyIntent === null || local.strategyIntent === undefined) && remote.strategyIntent !== undefined) {
    merged.strategyIntent = remote.strategyIntent;
  }
  if ((local.mood === null || local.mood === undefined) && remote.mood !== undefined) {
    merged.mood = remote.mood;
  }

  const remoteLanding = isRecord(remote.landingProgress) ? remote.landingProgress : null;
  const localLanding = isRecord(local.landingProgress) ? local.landingProgress : null;
  if (remoteLanding && localLanding) {
    const remoteTime = Date.parse(String(remoteLanding.completedAt || '')) || 0;
    const localTime = Date.parse(String(localLanding.completedAt || '')) || 0;
    merged.landingProgress = localTime > remoteTime ? localLanding : remoteLanding;
  } else if (remoteLanding || localLanding) {
    merged.landingProgress = localLanding || remoteLanding;
  }

  return merged;
}
