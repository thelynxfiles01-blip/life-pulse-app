export type WeeklyPlanWindow = {
  id: string;
  createdAt: string;
  expiresAt: string;
  timezone: string;
  startDate: string;
  strategyVersion: number;
};

export type WeeklyPlanDay = {
  date: string;
  dayNumber: number;
  status: 'passed' | 'current' | 'future';
};

const DAY_MS = 24 * 60 * 60 * 1000;
const PLAN_MS = 7 * DAY_MS;

export function isWeeklyPlanWindow(value: unknown): value is WeeklyPlanWindow {
  if (!value || typeof value !== 'object') return false;
  const plan = value as Partial<WeeklyPlanWindow>;
  const created = typeof plan.createdAt === 'string' ? Date.parse(plan.createdAt) : NaN;
  const expires = typeof plan.expiresAt === 'string' ? Date.parse(plan.expiresAt) : NaN;
  return typeof plan.id === 'string' && Boolean(plan.id) &&
    typeof plan.timezone === 'string' && Boolean(plan.timezone) &&
    typeof plan.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(plan.startDate) &&
    Number.isInteger(plan.strategyVersion) && Number.isFinite(created) &&
    Number.isFinite(expires) && expires - created === PLAN_MS;
}

export function createWeeklyPlanWindow(
  id: string,
  now: Date,
  startDate: string,
  timezone: string,
  strategyVersion = 1,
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
