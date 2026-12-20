import assert from 'node:assert/strict';
import { mergeCoreSnapshots, saveBeforeSignOut, selectLocalCoreSnapshot } from '../.test-build/coreSync.js';

const remote = {
  history: [{ id: 'seal-1', date: '2026-12-01', score: 61, balance: 54, completed: 2 }],
  tasks: [{ id: 'task-1', text: 'Walk', outcome: 'did', completedAt: '2026-12-01T10:00:00Z' }],
  carryoverTasks: [{ id: 'old-task', text: 'Call Sam', outcome: 'pending' }],
  life: { score: 61, balance: 54, totalSeals: 1, bestScore: 61, lastSealDate: '2026-12-01' },
  xpLedger: { total: 40, rewardedTaskIds: ['task-1'], rewardedChallengeKeys: [], sealedDates: ['2026-12-01'] },
  earnedBadgeIds: ['first-move'],
  weekPlan: ['ACTION: Complete a protected move.'],
  weekPlanWindow: {
    id: 'plan-1',
    createdAt: '2026-12-01T10:00:00Z',
    expiresAt: '2026-12-08T10:00:00.000Z',
    timezone: 'Africa/Lagos',
    startDate: '2026-12-01',
    strategyVersion: 2,
  },
};

const emptyLocal = mergeCoreSnapshots({ tasks: [], history: [], updatedAt: new Date().toISOString() }, remote);
assert.equal(emptyLocal.history.length, 1, 'empty local history cannot replace cloud history');
assert.equal(emptyLocal.tasks[0].id, 'task-1', 'empty local tasks cannot replace cloud tasks');
assert.equal(emptyLocal.life.score, 61, 'the latest sealed score is restored');
assert.deepEqual(emptyLocal.carryoverTasks.map(task => task.id), ['old-task']);
assert.deepEqual(emptyLocal.weekPlanWindow, remote.weekPlanWindow, 'an empty local snapshot cannot discard a locked cloud week');

const merged = mergeCoreSnapshots({
  history: [
    { id: 'local-seal-2', date: '2026-12-02', score: 58, balance: 50, completed: 1 },
    { id: 'conflict', date: '2026-12-01', score: 4, balance: 2, completed: 0 },
  ],
  tasks: [
    { id: 'task-1', text: 'Walk', outcome: 'pending' },
    { id: 'task-2', text: 'Read', outcome: 'pending' },
  ],
  dailyCheckIns: [{ date: '2026-12-02', mode: 'win', label: 'One real win' }],
  xpLedger: { total: 20, rewardedTaskIds: ['task-2'], rewardedChallengeKeys: [], sealedDates: ['2026-12-02'] },
  earnedBadgeIds: ['three-wins'],
}, remote);
assert.deepEqual(merged.history.map(day => day.date), ['2026-12-02', '2026-12-01']);
assert.equal(merged.history[1].score, 61, 'a cloud historical seal is immutable during guest merge');
assert.equal(merged.tasks.find(task => task.id === 'task-1').outcome, 'did', 'a resolved cloud task is not downgraded by stale local data');
assert.ok(merged.tasks.some(task => task.id === 'task-2'));
assert.equal(merged.life.score, 58, 'life score follows the newest sealed record');
assert.equal(merged.life.totalSeals, 2);
assert.equal(merged.xpLedger.total, 40);
assert.deepEqual(new Set(merged.earnedBadgeIds), new Set(['first-move', 'three-wins']));
assert.equal(mergeCoreSnapshots({ futureSelf: { profile: { displayName: 'Local', updatedAt: '2026-12-20T12:00:00Z' }, evidence: [{ id: 'local' }] } }, { futureSelf: { profile: { displayName: 'Cloud', updatedAt: '2026-12-19T12:00:00Z' }, evidence: [{ id: 'cloud' }] } }).futureSelf.profile.displayName, 'Local', 'newer future-self profile wins');
const localFutureEvidence = { id: 'local', attribute: 'discipline', source: 'mission', description: 'Local practice', area: 'Work', date: '2026-12-20', recordedAt: '2026-12-20T12:00:00.000Z', xpAwarded: 15, verified: true };
const cloudFutureEvidence = { id: 'cloud', attribute: 'wealth', source: 'mission', description: 'Cloud practice', area: 'Finance', date: '2026-12-19', recordedAt: '2026-12-19T12:00:00.000Z', xpAwarded: 10, verified: true };
assert.deepEqual(new Set(mergeCoreSnapshots({ futureSelf: { evidence: [localFutureEvidence] } }, { futureSelf: { evidence: [cloudFutureEvidence] } }).futureSelf.evidence.map(item => item.id)), new Set(['cloud', 'local']), 'valid future-self evidence from both devices is retained');

const isolated = selectLocalCoreSnapshot(
  'account-b',
  'account-a',
  null,
  { history: [{ id: 'guest', date: '2026-12-03' }] },
  { history: [{ id: 'account-a', date: '2026-12-04' }] },
  { history: [] },
);
assert.equal(isolated.history[0].id, 'guest', 'switching accounts never reuses the previous account snapshot');
const cached = selectLocalCoreSnapshot(
  'account-b',
  'account-a',
  { history: [{ id: 'account-b', date: '2026-12-05' }] },
  { history: [{ id: 'stale-guest', date: '2026-12-03' }] },
  { history: [{ id: 'account-a', date: '2026-12-04' }] },
  { history: [] },
);
assert.equal(cached.history[0].id, 'account-b', 'an account cache takes priority over an old guest snapshot');

const failedSignOutOrder = [];
assert.equal(await saveBeforeSignOut(
  async () => { failedSignOutOrder.push('sync'); return false; },
  async () => { failedSignOutOrder.push('signOut'); },
), false);
assert.deepEqual(failedSignOutOrder, ['sync'], 'Firebase sign-out is blocked when cloud save fails');
const successfulSignOutOrder = [];
assert.equal(await saveBeforeSignOut(
  async () => { successfulSignOutOrder.push('sync'); return true; },
  async () => { successfulSignOutOrder.push('signOut'); },
), true);
assert.deepEqual(successfulSignOutOrder, ['sync', 'signOut'], 'the confirmed sync precedes Firebase sign-out');

console.log('PASS  core account sync preserves cloud history and merges guest records safely');
