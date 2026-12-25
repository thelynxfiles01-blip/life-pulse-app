import assert from 'node:assert/strict';
import {
  CHARACTER_ATTRIBUTES,
  challengeDevelopment,
  classifyFutureSelfTask,
  describeFutureSelfTarget,
  createFutureSelfState,
  getFutureSelfAttributeProgress,
  isFutureSelfState,
  mergeFutureSelfStates,
  normalizeFutureSelfState,
  recordFutureSelfEvidence,
  recordFutureSelfOutcome,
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
assert.equal(limited.profile.activeAttributes.includes('made-up'), false);
assert.equal(limited.profile.attributes.intelligence.startingAssessment, 100);
assert.equal(limited.profile.attributes.intelligence.currentAssessment, 0);
assert.equal(limited.profile.attributes.intelligence.assessed, false);
assert.equal(limited.profile.setupComplete, false, 'invalid active-attribute choices cannot mark setup complete');
assert.equal(limited.evidence.length, 0, 'invalid evidence is rejected');

const incompleteBlueprint = createFutureSelfState();
incompleteBlueprint.profile.setupComplete = true;
assert.equal(normalizeFutureSelfState(incompleteBlueprint).profile.setupComplete, false, 'older characters without all five ideal descriptions return to blueprint completion without losing data');
const completeBlueprint = createFutureSelfState();
completeBlueprint.profile.setupComplete = true;
for (const attribute of CHARACTER_ATTRIBUTES) completeBlueprint.profile.attributes[attribute.id].idealVision = 'My chosen ideal for ' + attribute.label;
assert.equal(normalizeFutureSelfState(completeBlueprint).profile.setupComplete, true, 'a saved five-attribute ideal blueprint remains complete on sync');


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


assert.equal(state.profile.attributes.intelligence.idealTarget, 100, 'the ideal target is separate from current development');
assert.equal(classifyFutureSelfTask('Build my business portfolio and pitch a client', 'Work').attribute, 'wealth', 'task wording can infer wealth development');
assert.equal(classifyFutureSelfTask('Organize my workspace', 'Home').attribute, 'discipline', 'the selected life lane guides low-confidence task reads');
assert.equal(classifyFutureSelfTask('Practise a presentation', 'Relationships').attribute, 'socialAbility', 'lane context resolves generic practice wording toward social skill');
assert.equal(classifyFutureSelfTask('Prepare an invoice', 'Work').attribute, 'wealth', 'strong task and work-lane evidence identifies wealth development');
assert.match(describeFutureSelfTarget(5, 'wealth').description, /IDEAL DOT 1\/20/);
assert.match(describeFutureSelfTarget(5, 'wealth', 'Build a commercially valuable skill').description, /A realistic first standard for deliberate money decisions/);
assert.doesNotMatch(describeFutureSelfTarget(100, 'wealth').description, /recorded practice provides strong evidence/);
assert.match(describeFutureSelfTarget(10, 'wealth').description, /IDEAL DOT 2\/20/);

let firstSignalState = createFutureSelfState();
firstSignalState.profile.attributes.intelligence.idealVision = 'I keep learning and make thoughtful decisions using evidence.';
firstSignalState = recordFutureSelfOutcome(firstSignalState, {
  id: 'first-learning-action', text: 'Read one interview preparation guide and write three useful notes',
  attribute: 'intelligence', area: 'Learning', priority: 'medium', outcome: 'did',
  date: '2026-12-25', recordedAt: '2026-12-25T10:00:00.000Z',
});
const firstSignal = getFutureSelfAttributeProgress(firstSignalState).find(item => item.id === 'intelligence');
assert.equal(firstSignal.completedPractice, 1, 'one completed learning action is counted as real evidence');
assert.equal(firstSignal.stageIndex, 0, 'one action is not enough to advance a full 20-stage dot');
assert.equal(firstSignal.stageLabel, 'Starting stage', 'the first stage is named accurately while the separate confidence badge communicates early evidence');
assert.match(firstSignal.stageDescription, /One completed action is now recorded/);
assert.match(firstSignal.stageDescription, /dot stays at 1\/20 until repeatable practice/);
assert.doesNotMatch(firstSignal.stageDescription, /No completed learning or applied-skill practice is recorded yet/);
assert.doesNotMatch(firstSignal.stageDescription, /Blueprint only/);

let ratingState = createFutureSelfState();
ratingState.profile.attributes.intelligence.idealVision = 'Build deep technical skill and solve useful problems.';
for (let index = 0; index < 15; index += 1) {
  ratingState = recordFutureSelfOutcome(ratingState, {
    id: 'intelligence-rep-' + index, text: 'Complete applied coding practice', attribute: 'intelligence',
    area: 'Learning', priority: 'medium', outcome: 'did',
    date: '2026-12-' + String(index + 1).padStart(2, '0'), recordedAt: '2026-12-' + String(index + 1).padStart(2, '0') + 'T12:00:00.000Z',
  });
}
const beforeSetback = getFutureSelfAttributeProgress(ratingState).find(item => item.id === 'intelligence');
assert.ok(beforeSetback.developmentScore > 0, 'completed actions move the current development dot forward');
assert.equal(beforeSetback.completedPractice, 15);
assert.match(beforeSetback.stageDescription, /Build deep technical skill/);
assert.match(beforeSetback.stageDescription, /CURRENT DOT \d+\/20/i);
for (let index = 0; index < 5; index += 1) {
  ratingState = recordFutureSelfOutcome(ratingState, {
    id: 'intelligence-miss-' + index, text: 'Skipped the planned applied coding practice', attribute: 'intelligence',
    area: 'Learning', priority: 'medium', outcome: 'missed',
    date: '2026-12-' + String(index + 16).padStart(2, '0'), recordedAt: '2026-12-' + String(index + 16).padStart(2, '0') + 'T12:00:00.000Z',
  });
}
const afterSetback = getFutureSelfAttributeProgress(ratingState).find(item => item.id === 'intelligence');
assert.ok(afterSetback.developmentScore < beforeSetback.developmentScore, 'repeated missed commitments can move the current rating backward');
assert.equal(afterSetback.missedCommitments, 5);
assert.equal(afterSetback.currentAssessment, afterSetback.developmentScore, 'current rating is calculated, not read from the manual legacy slider');
assert.ok(afterSetback.laneCount >= 1, 'the reading includes the life-lane evidence used by the engine');

const noActionRating = getFutureSelfAttributeProgress(createFutureSelfState()).find(item => item.id === 'wealth');
assert.equal(noActionRating.developmentScore, 0, 'saving an intention or choosing an ideal does not create current progress');
assert.equal(noActionRating.confidence, 'none');

let legacyManualAssignment = createFutureSelfState();
legacyManualAssignment = recordFutureSelfOutcome(legacyManualAssignment, {
  id: 'legacy-misassigned-task', text: 'Study programming fundamentals', attribute: 'appearance',
  area: 'Learning', priority: 'medium', outcome: 'did', date: '2026-12-03', recordedAt: '2026-12-03T09:00:00.000Z',
});
const reclassifiedLegacy = getFutureSelfAttributeProgress(legacyManualAssignment);
assert.ok(reclassifiedLegacy.find(item => item.id === 'intelligence').developmentScore > 0, 'old manually assigned mission attributes are recalculated from wording and lane');
assert.equal(reclassifiedLegacy.find(item => item.id === 'appearance').developmentScore, 0, 'legacy manual assignment cannot override the automatic task reader');

let environmentState = createFutureSelfState();
environmentState = recordFutureSelfEvidence(environmentState, { id: 'environment:physical:2026-12-04', attribute: 'appearance', source: 'environment', description: 'Changed my personal presentation setup', area: 'Health', date: '2026-12-04', recordedAt: '2026-12-04T09:00:00.000Z', baseXp: 10 });
assert.ok(getFutureSelfAttributeProgress(environmentState).find(item => item.id === 'appearance').developmentScore > 0, 'explicit Environment Reset evidence retains its deliberate attribute mapping');

assert.equal(afterSetback.repeatedMissCount, 5, 'repeated misses are identified as a specific friction pattern');
assert.match(afterSetback.repeatedMissPattern || '', /Skipped the planned applied coding practice/);
assert.ok(afterSetback.stagesToTarget > 0, "the current dot is compared with the user’s chosen ideal dot");
assert.equal(afterSetback.breadthDays, 0, 'single-lane practice is not represented as multi-lane spread');

let breadthState = createFutureSelfState();
breadthState = recordFutureSelfOutcome(breadthState, { id: 'breadth-a', text: 'Study', attribute: 'intelligence', area: 'Learning', priority: 'medium', outcome: 'did', date: '2026-12-01', recordedAt: '2026-12-01T09:00:00.000Z' });
breadthState = recordFutureSelfOutcome(breadthState, { id: 'breadth-b', text: 'Exercise', attribute: 'appearance', area: 'Health', priority: 'medium', outcome: 'did', date: '2026-12-01', recordedAt: '2026-12-01T10:00:00.000Z' });
breadthState = recordFutureSelfOutcome(breadthState, { id: 'breadth-c', text: 'Budget', attribute: 'wealth', area: 'Finance', priority: 'medium', outcome: 'did', date: '2026-12-02', recordedAt: '2026-12-02T09:00:00.000Z' });
const disciplineBreadth = getFutureSelfAttributeProgress(breadthState).find(item => item.id === 'discipline');
assert.equal(disciplineBreadth.breadthDays, 1, 'Discipline sees days with multiple distinct life lanes');
assert.ok(disciplineBreadth.developmentScore > 0);

let sameDayFarm = createFutureSelfState();
for (let index = 0; index < 20; index += 1) {
  sameDayFarm = recordFutureSelfOutcome(sameDayFarm, {
    id: 'same-day-' + index, text: 'Complete an applied coding exercise', attribute: 'intelligence', area: 'Learning',
    priority: 'high', outcome: 'did', date: '2026-12-10', recordedAt: '2026-12-10T' + String(index % 24).padStart(2, '0') + ':00:00.000Z',
  });
}
let spacedPractice = createFutureSelfState();
for (let index = 0; index < 10; index += 1) {
  const day = String(index + 1).padStart(2, '0');
  spacedPractice = recordFutureSelfOutcome(spacedPractice, {
    id: 'spaced-day-' + index, text: 'Complete an applied coding exercise', attribute: 'intelligence', area: 'Learning',
    priority: 'medium', outcome: 'did', date: '2026-12-' + day, recordedAt: '2026-12-' + day + 'T09:00:00.000Z',
  });
}
const farmScore = getFutureSelfAttributeProgress(sameDayFarm).find(item => item.id === 'intelligence').developmentScore;
const spacedScore = getFutureSelfAttributeProgress(spacedPractice).find(item => item.id === 'intelligence').developmentScore;
assert.ok(spacedScore > farmScore, 'sustained practice across days beats task volume in one sitting');


console.log('PASS  future-self profile, attribute evidence, anti-farming cap, challenge meaning and safe merge rules');
