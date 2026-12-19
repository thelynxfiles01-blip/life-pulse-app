import assert from 'node:assert/strict';
import {
  adjustWeeklyPlanAllocation,
  createWeeklyPlanAllocations,
  createWeeklyPlanWindow,
  getWeeklyPlanDays,
  isWeeklyPlanActive,
  isWeeklyPlanWindow,
  mergeWeeklyPlanWindows,
  syncWeeklyPlanAllocationOutcomes,
} from '../.test-build/weeklyPlan.js';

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

const selectedMissions = [
  {
    id: 'mission-work',
    text: 'Send the proposal',
    area: 'Work',
    priority: 'high',
    outcome: 'pending',
    intendedTime: '10:00',
  },
  {
    id: 'mission-health',
    text: 'Take a walk',
    area: 'Health',
    priority: 'medium',
    outcome: 'pending',
  },
];
const allocations = createWeeklyPlanAllocations(
  '2026-03-08',
  selectedMissions,
  'America/Los_Angeles',
);
assert.equal(allocations.length, 7, 'every strategy contains seven local-date allocations');
assert.equal(allocations[0].relatedMissionId, 'mission-work');
assert.equal(allocations[0].suggestedTime, '10:00');
assert.equal(allocations[1].relatedMissionId, 'mission-health');
assert.equal(allocations[2].relatedMissionId, undefined, 'unused days stay intentionally light');

const allocatedPlan = createWeeklyPlanWindow(
  'plan-with-allocations',
  start,
  '2026-03-08',
  'America/Los_Angeles',
  2,
  allocations,
);
assert.equal(isWeeklyPlanWindow(allocatedPlan), true);
assert.equal(isWeeklyPlanWindow({
  ...allocatedPlan,
  allocations: allocations.slice(0, 6),
}), false, 'a version-two plan must retain all seven allocation containers');

const adjustedPlan = adjustWeeklyPlanAllocation(
  allocatedPlan,
  '2026-03-08',
  'Send the first section of the proposal',
  '2026-03-08T12:00:00.000Z',
);
assert.equal(adjustedPlan.allocations[0].outcome, 'adjusted');
assert.equal(adjustedPlan.allocations[0].originalMissionDescription, 'Send the proposal');
assert.equal(adjustedPlan.allocations[0].adjustedMissionDescription, 'Send the first section of the proposal');
assert.equal(adjustedPlan.expiresAt, allocatedPlan.expiresAt, 'an adjustment never restarts the 168-hour lock');

const completedPlan = syncWeeklyPlanAllocationOutcomes(adjustedPlan, [
  { ...selectedMissions[0], text: 'Send the first section of the proposal', outcome: 'did' },
  selectedMissions[1],
]);
assert.equal(completedPlan.allocations[0].outcome, 'did', 'completion comes from the linked mission outcome');
assert.ok(completedPlan.allocations[0].outcomeAt);

const remoteResolvedPlan = {
  ...allocatedPlan,
  allocations: allocatedPlan.allocations.map((allocation, index) => index === 0
    ? { ...allocation, outcome: 'did', outcomeAt: '2026-03-08T13:00:00.000Z' }
    : allocation),
};
const mergedPlan = mergeWeeklyPlanWindows(remoteResolvedPlan, allocatedPlan);
assert.equal(mergedPlan.allocations[0].outcome, 'did', 'a stale pending snapshot cannot downgrade a resolved allocation');

console.log('PASS  weekly plans retain a 168-hour lock, seven allocations and linked mission outcomes');
