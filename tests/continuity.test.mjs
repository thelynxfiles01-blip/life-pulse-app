import assert from 'node:assert/strict';
import { calculateContinuity } from '../.test-build/continuity.js';

const now = new Date(2026, 10, 17, 12, 0, 0);
const day = (date, completed = 1, balanceDelta = 0) => ({ date, completed, balanceDelta });

const baseline = calculateContinuity([day('2026-11-17')], now);
assert.equal(baseline.ready, false, 'fewer than three recorded days must not show a score');
assert.equal(baseline.recordedDays, 1);

const afterGap = calculateContinuity([
  day('2026-11-01'), day('2026-11-04', 2), day('2026-11-12', 1), day('2026-11-17', 1),
], now);
assert.equal(afterGap.ready, true);
assert.equal(afterGap.recoveryReturns, 3, 'a completed move after each 2+ day gap is a return win');
assert.equal(afterGap.recoveryOpportunities, 3);
assert.equal(afterGap.recentWins, 5);
assert.ok(afterGap.score > 0 && afterGap.score <= 100);

const noMissPenalty = calculateContinuity([
  day('2026-11-10'), day('2026-11-17'),
], now);
assert.equal(noMissPenalty.ready, false);
assert.equal(noMissPenalty.recoveryReturns, 1, 'a return after a gap is recognised rather than treated as failure');

const noGaps = calculateContinuity(Array.from({ length: 30 }, (_, index) => {
  const date = new Date(2026, 9, 19 + index, 12, 0, 0);
  return day(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`);
}), now);
assert.equal(noGaps.score, 100, 'consistent daily engagement must not lose recovery credit when no recovery was needed');
assert.equal(noGaps.recoveryOpportunities, 0);

const fiveWeekWindow = calculateContinuity([
  day('2026-10-19'), day('2026-10-26'), day('2026-11-02'), day('2026-11-09'), day('2026-11-16'),
], now);
assert.equal(fiveWeekWindow.activeWeeks, 5, 'a rolling 30-day window can intersect five calendar weeks');
assert.equal(Math.min(fiveWeekWindow.activeWeeks, 4), 4, 'displayed week credit must never exceed its four-week denominator');
assert.equal(Math.min(fiveWeekWindow.recordedDays, 12), 5, 'displayed day credit remains bounded by twelve');

const duplicateDay = calculateContinuity([day('2026-11-10'), day('2026-11-10'), day('2026-11-11'), day('2026-11-12')], now);
assert.equal(duplicateDay.recordedDays, 3, 'duplicate synced records must not inflate continuity');

const oldDays = calculateContinuity([day('2026-10-01'), day('2026-10-02'), day('2026-11-17')], now);
assert.equal(oldDays.recordedDays, 1, 'only the rolling 30-day window contributes to continuity');
console.log('Continuity tests passed.');
