import assert from 'node:assert/strict';
import { buildLifeHistoryArchive, recordLifeHistoryDay, summarizeLifeHistory } from '../.test-build/lifeHistory.js';

const day = (date, completed = 1, mode = 'STEADY') => ({
  id: date, date, scoreDelta: completed ? 2 : -1, balanceDelta: 1,
  completed, total: 2, areas: ['Work', 'Health'], mode,
});

const archive = buildLifeHistoryArchive([
  day('2026-10-29', 1), day('2026-11-02', 2, 'FOCUS'), day('2026-11-08', 0, 'RECOVER'),
]);
assert.equal(archive.length, 2);
assert.equal(archive.find(month => month.month === '2026-11').sealedDays, 2);
assert.equal(archive.find(month => month.month === '2026-11').completedMoves, 2);

const updated = recordLifeHistoryDay(archive, day('2026-11-09', 3, 'GROW'));
assert.equal(updated.find(month => month.month === '2026-11').sealedDays, 3);
const duplicate = recordLifeHistoryDay(updated, day('2026-11-09', 3, 'GROW'));
assert.equal(duplicate.find(month => month.month === '2026-11').sealedDays, 3, 'sealing or syncing the same date twice must not double count');

const summary = summarizeLifeHistory(updated);
assert.equal(summary.sealedDays, 4);
assert.equal(summary.completedMoves, 6);
assert.equal(summary.months, 2);
console.log('Life History tests passed.');
