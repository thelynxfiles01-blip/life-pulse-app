import assert from 'node:assert/strict';
import {
  buildDailyPulseCoach,
  buildDottedTrend,
  buildPulseLearningProfile,
  calculatePulseImpact,
  applyPulseImpact,
  matchesReplayDay,
  matchesReplayMission,
  describeSelfAssessment,
  explainLifeBalance,
  explainLifeScore,
  explainStreak,
  explainXp,
  readMissionIntent,
} from '../.test-build/pulseEngine.js';

const mission = readMissionIntent('Study a product pricing lesson and practise the skill', 'Learning');
assert.equal(mission.area, 'Learning');
assert.equal(mission.intent, 'Learning & skill');
assert.equal(mission.confidence, 'clear');

const general = readMissionIntent('Do the thing', 'Home');
assert.equal(general.intent, 'Home');
assert.equal(general.confidence, 'lane-only');

const did = [{ text: 'Finish the client proposal', area: 'Finance', priority: 'high', outcome: 'did' }];
const missed = [{ text: 'Finish the client proposal', area: 'Finance', priority: 'high', outcome: 'missed' }];
assert.ok(calculatePulseImpact(did, false, []) > 0, 'verified completion moves the Life Score forward');
assert.ok(calculatePulseImpact(missed, false, []) < 0, 'a recorded missed high-priority move can lower the Life Score');
assert.equal(calculatePulseImpact([{ ...did[0], outcome: 'pending' }], false, []), 0, 'intentions do not move the score');
assert.equal(calculatePulseImpact([], false, []), 0);
assert.equal(calculatePulseImpact(did, false, []), 1, 'one completion earns exactly one point');
assert.equal(calculatePulseImpact(missed, false, []), -3, 'an explicit high priority miss costs three points');
assert.equal(calculatePulseImpact([{ ...missed[0], priority: 'low' }], false, []), -1);
assert.equal(calculatePulseImpact([{ ...missed[0], priority: 'medium' }], false, []), -2);
assert.equal(calculatePulseImpact([...did, {...did[0], outcome: 'pending'}], false, []), 1, 'pending tasks do not alter recorded outcomes');
assert.equal(calculatePulseImpact(Array.from({length: 50},(_,i)=>({...did[0],id:String(i)})), true, []), 2, 'task volume cannot inflate a new day');
assert.equal(calculatePulseImpact([{...did[0],id:'same'},{...did[0],id:'same'}], false, []), 1, 'duplicate IDs cannot inflate progress');
assert.equal(calculatePulseImpact(Array.from({length: 15},(_,i)=>({...missed[0],id:String(i)})), false, []), -6, 'real multiple misses are bounded');
const sustained = ['2026-12-23','2026-12-24','2026-12-25'].map(date => ({date, completed:2, total:2}));
assert.equal(calculatePulseImpact([did[0], {...did[0], text:'Second real win'}], false, sustained),3, 'three points require sustained separate-day evidence');
assert.equal(calculatePulseImpact([did[0], {...did[0], text:'Second real win'}], false, [sustained[0],sustained[0],sustained[0]]),2, 'duplicate history dates are not sustained evidence');
const threeMissed = sustained.map(day=>({...day,completed:0,scoreDelta:-6}));
assert.equal(calculatePulseImpact(did, false, threeMissed),1,'a recovery win is not punished for earlier misses again');
assert.equal(calculatePulseImpact([], false, threeMissed),0,'missing data never creates new loss');
assert.deepEqual(applyPulseImpact(99,3),{nextScore:100,scoreDelta:1});
assert.deepEqual(applyPulseImpact(2,-6),{nextScore:0,scoreDelta:-2});
assert.deepEqual(applyPulseImpact(100,3),{nextScore:100,scoreDelta:0});
const sample = {date:'2026-12-20',localTime:'18:21',completed:1,total:2,missed:1,areas:['Work'],missions:[
  {text:'Submit draft',area:'Work',outcome:'did'},{text:'Walk',area:'Health',outcome:'missed'}
]};
const filters = {lane:'Work',outcome:'missed',date:'',time:'all'};
assert.equal(matchesReplayDay(sample,filters),false,'work completion plus health miss is not a work miss');
assert.equal(matchesReplayDay(sample,{...filters,lane:'Health'}),true);
assert.equal(matchesReplayDay(sample,{...filters,outcome:'did',time:'evening'}),true);
assert.equal(matchesReplayDay(sample,{...filters,outcome:'did',time:'morning'}),false);
assert.equal(matchesReplayDay({...sample,localTime:'invalid'}, {...filters,outcome:'did',time:'evening'}),false);
assert.equal(matchesReplayDay({...sample,missions:undefined},{...filters,outcome:'did'}),false,'legacy records do not claim unprovable lane+outcome');
assert.equal(matchesReplayDay({...sample,missions:undefined},{...filters,lane:'all'}),true);
assert.equal(matchesReplayMission(sample.missions[0], filters),false);
assert.equal(matchesReplayMission(sample.missions[1], {...filters,lane:'Health'}),true);


const history = [
  { date: '2026-12-20', score: 54, scoreDelta: -3, completed: 0, total: 1, missed: 1,
    missions: [{ text: 'Finish the client proposal', area: 'Finance', priority: 'high', outcome: 'missed' }] },
  { date: '2026-12-19', score: 57, scoreDelta: 2, completed: 2, total: 3,
    missions: [{ text: 'Study a product pricing lesson', area: 'Learning', priority: 'medium', outcome: 'did' },
      { text: 'Finish the client proposal', area: 'Finance', priority: 'high', outcome: 'missed' }] },
  { date: '2026-12-18', score: 55, scoreDelta: 1, completed: 1, total: 2,
    missions: [{ text: 'Practise the course exercise', area: 'Learning', priority: 'high', outcome: 'did' }] },
];
const learning = buildPulseLearningProfile(history);
assert.equal(learning.sealedDays, 3);
assert.equal(learning.recordedMissions, 4);
assert.equal(learning.completedMissions, 2);
assert.equal(learning.missedMissions, 2);
assert.ok(learning.repeatedMissedMission, 'repeated misses are detected from task wording, not guessed');
assert.equal(learning.confidence, 'forming');

const roast = buildDailyPulseCoach(missed, learning, { roastMode: 'playful' });
assert.equal(roast.tone, 'roast');
assert.match(roast.detail, /marked missed/);
const gentle = buildDailyPulseCoach(missed, learning, { roastMode: 'sharp', vulnerable: true });
assert.equal(gentle.tone, 'neutral', 'roast is suppressed when the reflection signals vulnerability');

assert.equal(describeSelfAssessment(17).label, 'Not established yet');
assert.equal(describeSelfAssessment(78).label, 'Taking shape');
assert.match(explainLifeScore(55, history[0]).meaning, /moved the score down 3 points/);
assert.match(explainLifeBalance(0, 0).meaning, /life is not starting from zero/);
assert.match(explainLifeBalance(0, 0).headline, /first receipt/);
assert.match(explainLifeBalance(7, 7).meaning, /recorded breadth/);
assert.match(explainXp(155, 2, 45).meaning, /lifetime XP/);
assert.match(explainXp(0, 1, 100).meaning, /intention/);
assert.match(explainStreak(0).meaning, /seal a local calendar day/);
assert.match(explainStreak(3).meaning, /consecutive local calendar days/);
const trend = buildDottedTrend([50, 55, 52, 60]);
assert.equal(trend.length, 4);
assert.ok(trend[0].x < trend[3].x);
assert.ok(trend[1].y < trend[0].y, 'higher score appears higher on the sparkline');

console.log('PASS  local Pulse Engine scoring, task reading, adaptive learning, metric meaning, roast safety and dotted trends');
