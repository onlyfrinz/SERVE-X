import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildStatistics} from '../server/statistics.js';
const profiles=[{id:'one',name:'One',section:'A'},{id:'two',name:'Two',section:'A'},{id:'empty',name:'Empty'}];
const feedback={correctImpact:'High',correctUrgency:'High',correctPriority:'P1',correctAction:'escalate',correctMessageIndex:0};
function decision(id,score,changes={}){return {session_id:id,ticket_id:'T1',score,impact:'High',urgency:'High',predicted_priority:'P1',action:'escalate',message_index:0,met_sla:1,feedback:JSON.stringify(feedback),...changes};}
const ticket=JSON.stringify([{id:'T1',title:'Example outage',communications:['Recommended reply','Wrong reply']}]);
test('statistics compare averages, passing, and answer weaknesses using finished rounds only',()=>{
  const sessions=[{id:'a',profile_id:'one',status:'finished',tickets:ticket},{id:'b',profile_id:'one',status:'finished',tickets:ticket},{id:'c',profile_id:'two',status:'finished',tickets:ticket},{id:'d',profile_id:'two',status:'active',tickets:ticket}];
  const decisions=[decision('a',100),decision('b',50,{impact:'Low',action:'close',message_index:1,met_sla:0}),decision('c',70,{action:'verify'}),decision('d',100)];
  const report=buildStatistics(profiles,sessions,decisions);
  assert.equal(report.class.average,73.3);assert.equal(report.class.passRate,33.3);
  assert.equal(report.passingLearners,1);assert.equal(report.learnerPassRate,50);assert.equal(report.pendingLearners,1);
  const one=report.learners[0];assert.equal(one.average,75);assert.equal(one.meetsPassingAverage,true);assert.equal(one.passRate,50);
  assert.deepEqual(one.weaknesses.map(x=>x.key),['impact','action','communication','sla']);
  const communication=one.mistakes.find(m=>m.key==='communication');assert.equal(communication.selected,'Wrong reply');assert.equal(communication.recommended,'Recommended reply');
  assert.equal(report.class.categories.find(c=>c.key==='urgency').accuracy,100);
  assert.equal(report.learners[2].average,null);assert.equal(report.learners[2].meetsPassingAverage,null);
});
test('passing uses exact unrounded totals and counts all history beyond 100 rounds',()=>{
  const sessions=Array.from({length:101},(_,i)=>({id:String(i),profile_id:'one',status:'finished',tickets:ticket}));
  const report=buildStatistics(profiles,sessions,sessions.map((s,i)=>decision(s.id,i===100?74:75)));
  assert.equal(report.class.rounds,101);assert.equal(report.class.passed,100);
  assert.equal(report.learners[0].average,75);assert.equal(report.learners[0].meetsPassingAverage,false,'Rounded display must not change threshold decision');
});
test('empty and in-progress records show no data rather than failed learners',()=>{
  const report=buildStatistics(profiles,[{id:'a',profile_id:'one',status:'active'}],[decision('a',0)]);
  assert.equal(report.class.average,null);assert.equal(report.class.passRate,null);assert.equal(report.passingLearners,0);assert.equal(report.assessedLearners,0);
  assert.equal(report.class.weaknesses.length,0);assert.equal(report.pendingLearners,3);
});
