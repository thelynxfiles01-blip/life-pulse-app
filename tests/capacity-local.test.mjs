// Isolated CPU exercise; this does not send network requests or simulate D1,
// Firebase, Dodo, simultaneous browsers, or arbitrary free-form decisions.
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { builtInTimeEvidence, builtInDeepDecision } from '../.test-build/decisionEvidence.js';

const total = 1_000_000;
const started = performance.now();
for (let i = 0; i < total; i++) {
  const available = 60 + i % 91;
  const work = 30 + i % 71;
  const course = 15 + i % 41;
  const call = 10 + i % 21;
  const q = `I have ${available} minutes tonight. A work presentation due tomorrow needs ${work} minutes. A certification course needs ${course} minutes to keep my streak. I promised to call my sister for ${call} minutes. What should I do?`;
  const answer = builtInTimeEvidence(q);
  const required = work + course + call;
  assert.ok(answer?.includes(`${required} minutes`));
  const difference = available - required;
  assert.ok(answer.includes(difference < 0 ? `${-difference}-minute shortfall` : difference === 0 ? 'No spare time' : `${difference} minutes spare`));
  if (i % 100 === 0) {
    const feasibleWindow = work + call + Math.min(course - 1, 10);
    const constrained = q.replace(`I have ${available} minutes`, `I have ${feasibleWindow} minutes`);
    assert.ok(builtInDeepDecision(constrained, [], [])?.includes(`${required} minutes`));
  }
}
assert.equal(builtInTimeEvidence('Should I switch careers?'), null);
assert.equal(builtInDeepDecision('Should I switch careers?', [], []), null);
console.log(`CAPACITY LOCAL: ${total.toLocaleString('en-US')} exact time-budget reads + 10,000 built-in Deep Expert checks in ${Math.round(performance.now()-started)} ms; zero network calls. Unsupported open-ended reads deliberately not counted as locally solved.`);
