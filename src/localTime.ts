export type LocalClockSnapshot = {
  date: string;
  time: string;
  period: 'Morning' | 'Afternoon' | 'Evening' | 'Night';
};

export function isSealedToday(
  currentDate: string,
  authenticated: boolean,
  serverStatus: { date: string; sealed: boolean } | null,
  latestLocalSealDate?: string,
): boolean {
  return authenticated
    ? serverStatus?.date === currentDate && serverStatus.sealed
    : latestLocalSealDate === currentDate;
}

export function getLocalClockSnapshot(date: Date, timezone: string): LocalClockSnapshot {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const value = (type: string) => parts.find(part => part.type === type)?.value || '';
  const hour = Number(value('hour'));
  const period = hour >= 5 && hour < 12
    ? 'Morning'
    : hour >= 12 && hour < 17
      ? 'Afternoon'
      : hour >= 17 && hour < 21
        ? 'Evening'
        : 'Night';
  return {
    date: `${value('year')}-${value('month')}-${value('day')}`,
    time: `${value('hour')}:${value('minute')}`,
    period,
  };
}

export function calendarDayNumber(startDate: string, currentDate: string): number {
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const current = Date.parse(`${currentDate}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(current)) return 1;
  return Math.max(1, Math.floor((current - start) / 86_400_000) + 1);
}
