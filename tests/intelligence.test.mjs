import assert from 'node:assert/strict';
import { getRecordedBalance, calculateBalanceDelta, LIFE_AREAS } from '../.test-build/balanceEvidence.js';
import { calendarDayNumber, getLocalClockSnapshot, isSealedToday } from '../.test-build/localTime.js';
import { buildWeeklyStrategy } from '../.test-build/weeklyStrategy.js';
import { hasVulnerabilitySignal, lifePulseRecordedLine, recordedCompletionInsight } from '../.test-build/personality.js';

assert.equal(getRecordedBalance([]), null, 'empty history is not a measured zero');
assert.equal(getRecordedBalance([
  { areas: ['Work'], balance: 12 },
  { areas: ['Health'], balance: 10 },
]), null, 'partial history does not qualify as a measured Balance result');
assert.equal(getRecordedBalance([
  { areas: ['Work'], balance: 0 },
  { areas: [], balance: 5 },
  { areas: [], balance: 8 },
]), 0, 'a real recorded zero remains zero');
assert.equal(getRecordedBalance([
  { areas: ['Work', 'Health'], balance: 0 },
  { areas: ['Finance'], balance: 30 },
  { areas: ['Home'], balance: 45 },
]), 0, 'the latest sealed score is the current historical source');
assert.equal(getRecordedBalance([
  { areas: [...LIFE_AREAS], balance: 73 },
  { areas: ['Work', 'Health'], balance: 70 },
  { areas: ['Finance', 'Home'], balance: 68 },
]), 73, 'complete recorded coverage uses the latest persisted Balance score');
assert.equal(getRecordedBalance([
  { areas: ['Finance'], balance: 33 },
  { areas: ['Work'], balance: 73 },
  { areas: ['Health'], balance: 70 },
]), 33, 'a new sealed observation updates the current reader without editing older scores');
const historical = [
  { areas: ['Work', 'Health'], balance: 42 },
  { areas: ['Finance'], balance: 35 },
  { areas: ['Home'], balance: 30 },
];
const snapshot = JSON.stringify(historical);
getRecordedBalance([{ areas: ['Learning'], balance: 46 }, ...historical]);
assert.equal(JSON.stringify(historical), snapshot, 'new records do not rewrite historical scores');
assert.equal(LIFE_AREAS.length, 7);
assert.equal(calculateBalanceDelta(['Work', 'Health', 'Home'], []), 3);
assert.equal(calculateBalanceDelta(['Work'], [
  { areas: ['Work'] }, { areas: ['Work'] }, { areas: ['Work'] },
]), -2, 'the existing seven-area coverage delta respects three sealed observations');

assert.deepEqual(
  getLocalClockSnapshot(new Date('2026-12-06T07:30:00Z'), 'America/Los_Angeles'),
  { date: '2026-12-05', time: '23:30', period: 'Night' },
);
assert.equal(getLocalClockSnapshot(new Date('2026-03-08T10:30:00Z'), 'America/Los_Angeles').time, '03:30', 'IANA timezone conversion follows DST');
assert.equal(calendarDayNumber('2026-12-05', '2026-12-06'), 2);
assert.equal(calendarDayNumber('2026-12-06', '2026-12-05'), 1, 'a changed device date cannot produce a negative day number');
assert.equal(isSealedToday('2026-12-06', true, null, '2026-12-06'), false, 'a failed or unconfirmed account seal is not displayed as sealed');
assert.equal(isSealedToday('2026-12-06', true, { date: '2026-12-06', sealed: true }), true, 'authenticated seal status requires server confirmation');
assert.equal(isSealedToday('2026-12-07', true, { date: '2026-12-06', sealed: true }), false, 'a confirmed seal expires when the next local day begins');
assert.equal(isSealedToday('2026-12-06', false, null, '2026-12-06'), true, 'guest seal state persists from local history');

const noPlan = buildWeeklyStrategy([], [], []);
assert.equal(noPlan.recommendations.length, 0);
assert.match(noPlan.reason, /Add a real goal|record more outcomes/);
const coverage = buildWeeklyStrategy([], [], [
  { areas: ['Work'], score: 60 },
  { areas: ['Health'], score: 62 },
  { areas: ['Work'], score: 64 },
]);
assert.deepEqual(coverage.missingAreas, LIFE_AREAS.filter(area => !['Work', 'Health'].includes(area)));
const highLoad = buildWeeklyStrategy([
  { id: 'a', text: 'Prepare the invoice', area: 'Work', priority: 'high', outcome: 'pending' },
  { id: 'b', text: 'Review the budget', area: 'Finance', priority: 'high', outcome: 'pending' },
  { id: 'c', text: 'Read one chapter', area: 'Learning', priority: 'high', outcome: 'pending' },
  { id: 'd', text: 'Call my sister', area: 'Relationships', priority: 'high', outcome: 'pending' },
], [], []);
assert.equal(highLoad.recommendations.length, 1, 'high recorded workload yields one focus, not a seven-day overload');
assert.match(highLoad.recommendations[0], /Prepare the invoice/);
assert.match(highLoad.recommendations[0], /AREA\/GOAL: Work/);
assert.match(highLoad.recommendations[0], /WHEN: choose a genuinely available slot/);
assert.equal(highLoad.evidence, 0);

const coverageFirst = buildWeeklyStrategy([
  { id: 'work-high', text: 'Close the work item', area: 'Work', priority: 'high', outcome: 'pending' },
  { id: 'health-medium', text: 'Take a walk', area: 'Health', priority: 'medium', outcome: 'pending' },
], [], [
  { areas: ['Work'], score: 70, completed: 1, total: 2 },
  { areas: ['Work'], score: 68, completed: 1, total: 2 },
  { areas: ['Work'], score: 72, completed: 2, total: 2 },
]);
assert.match(coverageFirst.recommendations[0], /Take a walk/, 'coverage can outweigh generic priority ranking');
assert.match(coverageFirst.recommendations[0], /4 of 6 planned moves completed across 3 sealed days/);

const carryoverOnly = buildWeeklyStrategy([], [
  { id: 'carry', text: 'Call my sister', area: 'Relationships', priority: 'medium', outcome: 'pending' },
], []);
assert.equal(carryoverOnly.recommendations.length, 1, 'open carryover commitments are eligible exactly once');
assert.match(carryoverOnly.recommendations[0], /It has carried over before; define a smaller first step/);
assert.equal(carryoverOnly.evidence, 0, 'outcomes are not inferred without sealed history');

const earlyMiss = { completed: 0, missed: 1, pending: 2, sealedDays: 2, load: 16 };
assert.equal(lifePulseRecordedLine('sharp', earlyMiss), null, 'a new account does not receive a roast before meaningful history exists');
assert.match(
  lifePulseRecordedLine('sharp', { ...earlyMiss, sealedDays: 3 }),
  /task is still on the list after this check-in/,
  'an eligible roast stays grounded in the actual recorded task state',
);
assert.equal(hasVulnerabilitySignal('stuck', ''), true);
assert.equal(hasVulnerabilitySignal('calm', 'I feel overwhelmed by the week'), true);
assert.equal(hasVulnerabilitySignal('focused', 'Prepare the invoice'), false);
assert.equal(recordedCompletionInsight([], true), null, 'Premium analysis requires recorded outcomes');
assert.equal(recordedCompletionInsight([
  { completed: 1, total: 2 },
  { completed: 0, total: 1 },
], false), null, 'a short history does not create a behavioral pattern');
const recentCompletion = [
  { completed: 1, total: 2 },
  { completed: 0, total: 1 },
  { completed: 1, total: 3 },
  { completed: 3, total: 3 },
];
const freeCompletionInsight = recordedCompletionInsight(recentCompletion, false);
assert.match(freeCompletionInsight, /2 of 6 recorded moves/);
assert.match(freeCompletionInsight, /snapshot is available here now/);
const premiumCompletionInsight = recordedCompletionInsight(recentCompletion, true);
assert.match(premiumCompletionInsight, /5 of 9 recorded moves/);
assert.match(premiumCompletionInsight, /five-minute first step/);


const preferredTasks = [
  {id:'reliable',text:'Finish one report',area:'Work',priority:'high',outcome:'pending'},
  {id:'stretch',text:'Practice a lesson',area:'Learning',priority:'medium',outcome:'pending'},
  {id:'relationship',text:'Make a call',area:'Relationships',priority:'medium',outcome:'pending'},
];
const stabilizeExperiment = buildWeeklyStrategy(preferredTasks, [], [], 'Stabilize');
assert.equal(stabilizeExperiment.strategy,'Stabilize');
assert.equal(stabilizeExperiment.selectedTasks.length,1);
assert.equal(stabilizeExperiment.selectedTasks[0].id,'reliable');
const deliberateRebalance = buildWeeklyStrategy(preferredTasks,[],[],'Rebalance');
assert.equal(deliberateRebalance.strategy,'Rebalance');
assert.equal(deliberateRebalance.missingAreas.length,0);
const noFiction = buildWeeklyStrategy([],[],[],'Accelerate');
assert.equal(noFiction.strategy,'Accelerate');
assert.deepEqual(noFiction.selectedTasks,[]);

console.log('PASS  evidence-based Balance, weekly strategy, local-time boundaries and DST');
