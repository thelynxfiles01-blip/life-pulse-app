export type WeeklyPlanWindow = {
  id: string;
  createdAt: string;
  expiresAt: string;
  timezone: string;
  startDate: string;
  strategyVersion: number;
  allocations?: WeeklyPlanAllocation[];
};

export type WeeklyPlanDay = {
  date: string;
  dayNumber: number;
  status: 'passed' | 'current' | 'future';
};

export type WeeklyPlanAllocationOutcome = 'pending' | 'did' | 'missed' | 'adjusted';

export type WeeklyPlanAllocation = {
  date: string;
  priority: 'low' | 'medium' | 'high' | null;
  missionDescription: string;
  lifeLane: 'Learning' | 'Health' | 'Work' | 'Relationships' | 'Finance' | 'Home' | 'Creativity' | null;
  suggestedTime?: string;
  completionDefinition: string;
  relatedMissionId?: string;
  originalMissionDescription?: string;
  adjustedMissionDescription?: string;
  adjustedAt?: string;
  outcome: WeeklyPlanAllocationOutcome;
  outcomeAt?: string;
};

type WeeklyPlanMission = {
  id: string;
  text: string;
  area: NonNullable<WeeklyPlanAllocation['lifeLane']>;
  priority: NonNullable<WeeklyPlanAllocation['priority']>;
  outcome: 'pending' | 'did' | 'missed';
  intendedTime?: string;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const PLAN_MS = 7 * DAY_MS;
const PLAN_AREAS = new Set([
  'Learning', 'Health', 'Work', 'Relationships', 'Finance', 'Home', 'Creativity',
]);

const validAllocation = (value: unknown): value is WeeklyPlanAllocation => {
  if (!value || typeof value !== 'object') return false;
  const allocation = value as Partial<WeeklyPlanAllocation>;
  return typeof allocation.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(allocation.date) &&
    typeof allocation.missionDescription === 'string' &&
    typeof allocation.completionDefinition === 'string' &&
    (allocation.priority === null || allocation.priority === 'low' || allocation.priority === 'medium' || allocation.priority === 'high') &&
    (allocation.lifeLane === null || (typeof allocation.lifeLane === 'string' && PLAN_AREAS.has(allocation.lifeLane))) &&
    ['pending', 'did', 'missed', 'adjusted'].includes(String(allocation.outcome));
};

export function isWeeklyPlanWindow(value: unknown): value is WeeklyPlanWindow {
  if (!value || typeof value !== 'object') return false;
  const plan = value as Partial<WeeklyPlanWindow>;
  const created = typeof plan.createdAt === 'string' ? Date.parse(plan.createdAt) : NaN;
  const expires = typeof plan.expiresAt === 'string' ? Date.parse(plan.expiresAt) : NaN;
  const allocationsValid = plan.allocations === undefined ||
    (Array.isArray(plan.allocations) && plan.allocations.length === 7 && plan.allocations.every(validAllocation));
  return typeof plan.id === 'string' && Boolean(plan.id) &&
    typeof plan.timezone === 'string' && Boolean(plan.timezone) &&
    typeof plan.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(plan.startDate) &&
    Number.isInteger(plan.strategyVersion) && Number.isFinite(created) &&
    Number.isFinite(expires) && expires - created === PLAN_MS && allocationsValid;
}

export function createWeeklyPlanWindow(
  id: string,
  now: Date,
  startDate: string,
  timezone: string,
  strategyVersion = 2,
  allocations?: WeeklyPlanAllocation[],
): WeeklyPlanWindow {
  if (!Number.isFinite(now.getTime())) throw new Error('A valid creation time is required.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) throw new Error('A valid local start date is required.');
  if (!timezone) throw new Error('A timezone is required.');
  const createdAt = now.toISOString();
  return {
    id,
    createdAt,
    expiresAt: new Date(now.getTime() + PLAN_MS).toISOString(),
    timezone,
    startDate,
    strategyVersion,
    ...(allocations ? { allocations } : {}),
  };
}

export function isWeeklyPlanActive(plan: WeeklyPlanWindow | null, now: Date): boolean {
  if (!plan || !Number.isFinite(now.getTime())) return false;
  const created = Date.parse(plan.createdAt);
  const expires = Date.parse(plan.expiresAt);
  return Number.isFinite(created) && Number.isFinite(expires) &&
    expires - created === PLAN_MS && now.getTime() >= created && now.getTime() < expires;
}

export function getWeeklyPlanDays(plan: WeeklyPlanWindow, currentDate: string): WeeklyPlanDay[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(plan.startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(currentDate)) return [];
  const [year, month, day] = plan.startDate.split('-').map(Number);
  const start = new Date(Date.UTC(year, month - 1, day));
  if (!Number.isFinite(start.getTime())) return [];
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start);
    date.setUTCDate(date.getUTCDate() + index);
    const key = date.toISOString().slice(0, 10);
    return {
      date: key,
      dayNumber: index + 1,
      status: key < currentDate ? 'passed' : key === currentDate ? 'current' : 'future',
    };
  });
}

export function createWeeklyPlanAllocations(
  startDate: string,
  missions: WeeklyPlanMission[],
  timezone: string,
): WeeklyPlanAllocation[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) throw new Error('A valid local start date is required.');
  if (!timezone) throw new Error('A timezone is required.');
  const [year, month, day] = startDate.split('-').map(Number);
  const start = new Date(Date.UTC(year, month - 1, day));
  if (!Number.isFinite(start.getTime())) throw new Error('A valid local start date is required.');
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start);
    date.setUTCDate(date.getUTCDate() + index);
    const mission = missions[index];
    if (!mission) {
      return {
        date: date.toISOString().slice(0, 10),
        priority: null,
        missionDescription: 'No additional mission selected. Keep this day light unless a real priority appears.',
        lifeLane: null,
        completionDefinition: 'No extra action is required; protect the space for recovery or an unplanned real need.',
        outcome: 'pending',
      };
    }
    return {
      date: date.toISOString().slice(0, 10),
      priority: mission.priority,
      missionDescription: mission.text,
      lifeLane: mission.area,
      suggestedTime: mission.intendedTime,
      completionDefinition: `Complete the recorded ${mission.area} move and mark it “Did it” in Today.`,
      relatedMissionId: mission.id,
      originalMissionDescription: mission.text,
      outcome: mission.outcome === 'pending' ? 'pending' : mission.outcome,
      outcomeAt: mission.outcome === 'pending' ? undefined : new Date().toISOString(),
    };
  });
}

export function syncWeeklyPlanAllocationOutcomes(
  plan: WeeklyPlanWindow,
  missions: WeeklyPlanMission[],
): WeeklyPlanWindow {
  if (!plan.allocations) return plan;
  const missionById = new Map(missions.map(mission => [mission.id, mission]));
  let changed = false;
  const allocations = plan.allocations.map(allocation => {
    const mission = allocation.relatedMissionId ? missionById.get(allocation.relatedMissionId) : undefined;
    if (!mission || mission.outcome === 'pending') return allocation;
    if (allocation.outcome === mission.outcome && allocation.outcomeAt) return allocation;
    changed = true;
    return {
      ...allocation,
      outcome: mission.outcome,
      outcomeAt: new Date().toISOString(),
    };
  });
  return changed ? { ...plan, allocations } : plan;
}

export function adjustWeeklyPlanAllocation(
  plan: WeeklyPlanWindow,
  date: string,
  missionDescription: string,
  adjustedAt: string,
): WeeklyPlanWindow {
  const text = missionDescription.trim().slice(0, 180);
  if (!text) throw new Error('An adjusted mission description is required.');
  if (!plan.allocations) return plan;
  let changed = false;
  const allocations = plan.allocations.map(allocation => {
    if (allocation.date !== date || !allocation.relatedMissionId || allocation.outcome !== 'pending') return allocation;
    changed = true;
    return {
      ...allocation,
      adjustedMissionDescription: text,
      adjustedAt,
      outcome: 'adjusted' as const,
    };
  });
  return changed ? { ...plan, allocations } : plan;
}

export function mergeWeeklyPlanWindows(
  remoteValue: unknown,
  localValue: unknown,
): WeeklyPlanWindow | null {
  const remote = isWeeklyPlanWindow(remoteValue) ? remoteValue : null;
  const local = isWeeklyPlanWindow(localValue) ? localValue : null;
  if (!remote) return local;
  if (!local) return remote;
  const selected = Date.parse(local.createdAt) >= Date.parse(remote.createdAt) ? local : remote;
  const other = selected === local ? remote : local;
  if (selected.id !== other.id || !selected.allocations || !other.allocations) {
    return selected;
  }
  const rank = { pending: 0, adjusted: 1, did: 2, missed: 2 };
  const otherByDate = new Map(other.allocations.map(allocation => [allocation.date, allocation]));
  const allocations = selected.allocations.map(allocation => {
    const fallback = otherByDate.get(allocation.date);
    if (!fallback) return allocation;
    const selectedTime = Date.parse(allocation.outcomeAt || allocation.adjustedAt || '') || 0;
    const fallbackTime = Date.parse(fallback.outcomeAt || fallback.adjustedAt || '') || 0;
    const selectedRank = rank[allocation.outcome];
    const fallbackRank = rank[fallback.outcome];
    if (fallbackRank > selectedRank || (fallbackRank === selectedRank && fallbackTime > selectedTime)) {
      return { ...allocation, ...fallback };
    }
    return allocation;
  });
  return { ...selected, allocations };
}
