import assert from 'node:assert/strict';
import { mergeCoreSnapshots } from '../.test-build/coreSync.js';

const remote = {
  history: [{ id: 'seal-1', date: '2026-12-01', score: 61, balance: 54, completed: 2 }],
  tasks: [{ id: 'task-1', text: 'Walk', outcome: 'did', completedAt: '2026-12-01T10:00:00Z' }],
  carryoverTasks: [{ id: 'old-task', text: 'Call Sam', outcome: 'pending' }],
  life: { score: 61, balance: 54, totalSeals: 1, bestScore: 61, lastSealDate: '2026-12-01' },
  xpLedger: { total: 40, rewardedTaskIds: ['task-1'], rewardedChallengeKeys: [], sealedDates: ['2026-12-01'] },
  earnedBadgeIds: ['first-move'],
};

const emptyLocal = mergeCoreSnapshots({ tasks: [], history: [], updatedAt: new Date().toISOString() }, remote);
assert.equal(emptyLocal.history.length, 1, 'empty local history cannot replace cloud history');
assert.equal(emptyLocal.tasks[0].id, 'task-1', 'empty local tasks cannot replace cloud tasks');
assert.equal(emptyLocal.life.score, 61, 'the latest sealed score is restored');
assert.deepEqual(emptyLocal.carryoverTasks.map(task => task.id), ['old-task']);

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

console.log('PASS  core account sync preserves cloud history and merges guest records safely');
