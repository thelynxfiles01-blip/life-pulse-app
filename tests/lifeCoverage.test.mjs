import assert from 'node:assert/strict';
import { calculateLifeCoverage } from '../.test-build/lifeCoverage.js';

const days = [
  { date: '2026-03-08', areas: ['Work', 'Health'] },
  { date: '2026-03-06', areas: ['Relationships'] },
  { date: '2026-03-03', areas: ['Finance'] },
  { date: '2026-03-01', areas: ['Creativity'] },
  { date: '2026-02-28', areas: ['Learning'] },
];

const coverage = calculateLifeCoverage(days, '2026-03-08', ['Home'], ['Finance']);
assert.equal(coverage.count, 5);
assert.equal(coverage.percentage, 71.4);
assert.equal(coverage.evidenceDays, 3);
assert.equal(coverage.lanes.find(lane => lane.area === 'Home').active, true);
assert.equal(coverage.lanes.find(lane => lane.area === 'Home').lastActiveDate, '2026-03-08');
assert.equal(coverage.lanes.find(lane => lane.area === 'Finance').priority, true);
assert.equal(coverage.lanes.find(lane => lane.area === 'Creativity').quiet, true);
assert.equal(coverage.lanes.find(lane => lane.area === 'Learning').quiet, true);

const oldEvidence = calculateLifeCoverage([
  ...days,
  { date: '2026-02-27', areas: ['Learning'] },
  { date: '2026-02-26', areas: ['Home'] },
  { date: '2026-02-25', areas: ['Creativity'] },
], '2026-03-08');
assert.equal(oldEvidence.count, 4);
assert.equal(oldEvidence.evidenceDays, 3);
assert.equal(oldEvidence.lanes.find(lane => lane.area === 'Creativity').quiet, true);

const thinEvidence = calculateLifeCoverage(days.slice(0, 2), '2026-03-08');
assert.equal(thinEvidence.lanes.find(lane => lane.area === 'Finance').unobserved, true);

console.log('PASS  seven-day coverage counts distinct lanes on distinct local dates and preserves uncertainty');
