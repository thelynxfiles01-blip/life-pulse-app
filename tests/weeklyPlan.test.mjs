import assert from 'node:assert/strict';
import { createWeeklyPlanWindow, getWeeklyPlanDays, isWeeklyPlanActive } from '../.test-build/weeklyPlan.js';

const start = new Date('2026-03-08T01:30:00-08:00');
const plan = createWeeklyPlanWindow('plan-1', start, '2026-03-08', 'America/Los_Angeles');
assert.equal(Date.parse(plan.expiresAt) - Date.parse(plan.createdAt), 168 * 60 * 60 * 1000);
assert.equal(isWeeklyPlanActive(plan, new Date(Date.parse(plan.expiresAt) - 1)), true);
assert.equal(isWeeklyPlanActive(plan, new Date(plan.expiresAt)), false);
assert.deepEqual(getWeeklyPlanDays(plan, '2026-03-10').map(day => day.status), [
  'passed', 'passed', 'current', 'future', 'future', 'future', 'future',
]);

const tampered = { ...plan, expiresAt: new Date(Date.parse(plan.expiresAt) + 1).toISOString() };
assert.equal(isWeeklyPlanActive(tampered, start), false);

console.log('PASS  weekly plans retain an exact 168-hour lock and seven local-date containers');
