import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {buildStatistics} from '../server/statistics.js';
test('instructor statistics render selection, no-data states, comparisons and escaped choices',()=>{
  const context=vm.createContext({state:{config:{actions:[]}},document:{addEventListener(){}},esc:s=>String(s).replaceAll('<','&lt;').replaceAll('>','&gt;'),statsCard:(name,value,foot)=>`${name}: ${value} ${foot}`});
  vm.runInContext(readFileSync('public/instructor-statistics.js','utf8'),context);
  context.report=buildStatistics([{id:'one',name:'<Learner>',section:'A'}],[],[]);
  let html=vm.runInContext('renderInstructorStatistics(report)',context);
  assert.match(html,/No completed rounds to analyze/);assert.doesNotMatch(html,/>0%/);assert.match(html,/&lt;Learner&gt;/);
  context.report=buildStatistics([{id:'one',name:'Learner',section:'A'}],[{id:'round',profile_id:'one',status:'finished',tickets:'[]'}],[{session_id:'round',ticket_id:'ticket',score:60,impact:'Low',urgency:'High',predicted_priority:'P3',action:'close',message_index:1,met_sla:0,feedback:{correctImpact:'High',correctUrgency:'High',correctPriority:'P1',correctAction:'escalate',correctMessageIndex:0}}]);
  vm.runInContext("state.statisticsLearner='one'",context);
  html=vm.runInContext('renderInstructorStatistics(report)',context);
  assert.match(html,/value="one" selected/);assert.match(html,/Class: 0%/);assert.match(html,/Below target/);assert.match(html,/Selected:/);assert.match(html,/Recommended:/);assert.match(html,/Suggested practice/);
});
