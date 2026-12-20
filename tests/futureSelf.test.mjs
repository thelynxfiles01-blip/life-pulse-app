import assert from 'node:assert/strict';
import {
  CHARACTER_ATTRIBUTES,
  challengeDevelopment,
  createFutureSelfState,
  getFutureSelfAttributeProgress,
  isFutureSelfState,
  mergeFutureSelfStates,
  normalizeFutureSelfState,
  recordFutureSelfEvidence,
  futureSelfOpportunityCost,
} from '../.test-build/futureSelf.js';

let state = createFutureSelfState();
assert.equal(isFutureSelfState(state), true);
assert.equal(CHARACTER_ATTRIBUTES.length, 5);
assert.deepEqual(state.profile.activeAttributes, ['intelligence', 'wealth', 'discipline']);
assert.equal(state.profile.attributes.intelligence.assessed, false, 'new characters do not receive app-assigned self-ratings');
assert.equal(getFutureSelfAttributeProgress(state).find(item => item.id === 'intelligence')?.attributeLevel, 0, 'attributes have no practice level before evidence');
assert.equal(state.profile.attributes.intelligence.assessed, false, 'default percentages are not treated as user assessments');

state = recordFutureSelfEvidence(state, {
  id: 'mission-1', attribute: 'intelligence', source: 'mission',
  description: 'Practise a useful skill', area: 'Learning',
  date: '2026-12-20', recordedAt: '2026-12-20T10:00:00.000Z', baseXp: 15,
});
state = recordFutureSelfEvidence(state, {
  id: 'mission-1', attribute: 'intelligence', source: 'mission',
  description: 'Duplicate', area: 'Learning',
  date: '2026-12-20', recordedAt: '2026-12-20T10:00:00.000Z', baseXp: 15,
});
assert.equal(state.evidence.length, 1, 'the same completed mission cannot be rewarded twice');
state = recordFutureSelfEvidence(state, {
  id: 'mission-2', attribute: 'intelligence', source: 'mission',
  description: 'Practise a second skill', area: 'Learning',
  date: '2026-12-20', recordedAt: '2026-12-20T11:00:00.000Z', baseXp: 20,
});
state = recordFutureSelfEvidence(state, {
  id: 'mission-3', attribute: 'intelligence', source: 'mission',
  description: 'Third action remains recorded', area: 'Learning',
  date: '2026-12-20', recordedAt: '2026-12-20T12:00:00.000Z', baseXp: 20,
});
assert.equal(state.evidence[2].xpAwarded, 0, 'third same-attribute action is recorded without farming extra progress');
assert.equal(getFutureSelfAttributeProgress(state).find(item => item.id === 'intelligence')?.evidenceXp, 35);
assert.equal(getFutureSelfAttributeProgress(state).find(item => item.id === 'intelligence')?.verifiedMissions, 3);
assert.equal(getFutureSelfAttributeProgress(state).find(item => item.id === 'intelligence')?.attributeLevel, 1);

const limited = normalizeFutureSelfState({
  profile: { setupComplete: true, activeAttributes: ['intelligence', 'made-up'], attributes: { intelligence: { startingAssessment: 130, currentAssessment: -5 } } },
  evidence: [{ id: 'bad', attribute: 'nope', verified: true }],
});
assert.equal(limited.profile.activeAttributes.includes('made-up' as never), false);
assert.equal(limited.profile.attributes.intelligence.startingAssessment, 100);
assert.equal(limited.profile.attributes.intelligence.currentAssessment, 0);
assert.equal(limited.profile.attributes.intelligence.assessed, false);
assert.equal(limited.profile.setupComplete, false, 'invalid active-attribute choices cannot mark setup complete');
assert.equal(limited.evidence.length, 0, 'invalid evidence is rejected');

const remote = createFutureSelfState();
remote.profile.updatedAt = '2026-12-19T10:00:00.000Z';
remote.evidence = [{ id: 'remote', attribute: 'wealth', source: 'mission', description: 'Budget', area: 'Finance', date: '2026-12-19', recordedAt: '2026-12-19T10:00:00.000Z', xpAwarded: 10, verified: true }];
const local = createFutureSelfState();
local.profile.updatedAt = '2026-12-20T10:00:00.000Z';
local.profile.displayName = 'My Future Self';
local.evidence = [{ id: 'local', attribute: 'discipline', source: 'challenge', description: 'Plan tomorrow', area: 'Learning', date: '2026-12-20', recordedAt: '2026-12-20T10:00:00.000Z', xpAwarded: 20, verified: true }];
const merged = mergeFutureSelfStates(remote, local);
assert.equal(merged.profile.displayName, 'My Future Self');
assert.deepEqual(new Set(merged.evidence.map(item => item.id)), new Set(['remote', 'local']), 'local and cloud evidence are unioned');
assert.equal(challengeDevelopment('connection').attribute, 'socialAbility');
assert.equal(challengeDevelopment('focus20').attribute, 'intelligence');
assert.equal(futureSelfOpportunityCost({ Work: 5, Relationships: 0 }, 7).confidence, 'forming');
assert.match(futureSelfOpportunityCost({ Work: 5, Relationships: 0 }, 7).detail, /do not prove/i);
assert.equal(futureSelfOpportunityCost({ Work: 5, Relationships: 0 }, 1).confidence, 'early');

console.log('PASS  future-self profile, attribute evidence, anti-farming cap, challenge meaning and safe merge rules');
