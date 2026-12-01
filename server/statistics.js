export const PASS_MARK = 75;
const skills = [
  ['impact', 'Impact', 'Review how many people or critical services are affected.'],
  ['urgency', 'Urgency', 'Look for deadlines and how soon the disruption causes harm.'],
  ['priority', 'Priority', 'Use the impact-and-urgency matrix before choosing which ticket to handle.'],
  ['action', 'Action choice', 'Review when to troubleshoot, escalate, verify identity, or fulfill a request.'],
  ['communication', 'User response', 'Acknowledge the problem, explain the next step, and avoid unsafe promises.'],
  ['sla', 'SLA timing', 'Handle urgent, high-impact tickets early and avoid unnecessary clock advances.']
];
const percentage=(n,d)=>d?Math.round(n/d*1000)/10:null;
function bucket(){return {rounds:0,passed:0,points:0,possible:0,tickets:0,correct:Object.fromEntries(skills.map(([key])=>[key,0])),mistakes:new Map()};}
function finish(b){
  const categories=skills.map(([key,label,advice])=>({key,label,advice,correct:b.correct[key],total:b.tickets,accuracy:percentage(b.correct[key],b.tickets)}));
  return {rounds:b.rounds,passed:b.passed,passRate:percentage(b.passed,b.rounds),average:percentage(b.points,b.possible),tickets:b.tickets,
    meetsPassingAverage:b.possible?b.points*100>=PASS_MARK*b.possible:null,
    categories,weaknesses:categories.filter(c=>c.total&&c.correct*100<PASS_MARK*c.total).sort((a,b)=>a.accuracy-b.accuracy),
    mistakes:[...b.mistakes.values()].sort((a,b)=>b.count-a.count||a.category.localeCompare(b.category)).slice(0,8)};
}
// All statistics use FINISHED rounds only. Threshold comparisons use raw points,
// not rounded display percentages. SLA is timing, not an answer-choice category.
export function buildStatistics(profiles,sessions,decisions){
  const classBucket=bucket(),byProfile=new Map(profiles.map(p=>[p.id,bucket()]));
  const finished=new Map(sessions.filter(s=>s.status==='finished').map(s=>[s.id,s]));
  const bySession=new Map();
  for(const d of decisions){if(!finished.has(d.session_id))continue;const list=bySession.get(d.session_id)||[];list.push(d);bySession.set(d.session_id,list);}
  for(const [id,s]of finished){
    const rows=bySession.get(id)||[];if(!rows.length)continue;
    const learner=byProfile.get(s.profile_id);if(!learner)continue;
    const points=rows.reduce((sum,d)=>sum+d.score,0),possible=rows.length*100;
    for(const b of [classBucket,learner]){b.rounds++;b.passed+=points*100>=PASS_MARK*possible?1:0;b.points+=points;b.possible+=possible;}
    const snapshots=JSON.parse(s.tickets||'[]');
    for(const d of rows){
      const feedback=typeof d.feedback==='string'?JSON.parse(d.feedback):d.feedback;
      const ticket=snapshots.find(t=>t.id===d.ticket_id);
      const comparisons=[
        ['impact',d.impact,feedback.correctImpact],['urgency',d.urgency,feedback.correctUrgency],
        ['priority',d.predicted_priority,feedback.correctPriority],['action',d.action,feedback.correctAction],
        ['communication',d.message_index,feedback.correctMessageIndex],['sla',Boolean(d.met_sla),true]
      ];
      for(const b of [classBucket,learner]){
        b.tickets++;
        for(const [key,chosen,expected]of comparisons){
          if(chosen===expected){b.correct[key]++;continue;}
          if(key==='sla')continue;
          const selected=key==='communication'?(ticket?.communications[chosen]||`Response ${Number(chosen)+1}`):String(chosen);
          const recommended=key==='communication'?(ticket?.communications[expected]||`Response ${Number(expected)+1}`):String(expected);
          const mapKey=JSON.stringify([key,selected,recommended]);
          const item=b.mistakes.get(mapKey)||{category:skills.find(s=>s[0]===key)[1],key,selected,recommended,count:0,example:ticket?.title||d.ticket_id};
          item.count++;b.mistakes.set(mapKey,item);
        }
      }
    }
  }
  const learners=profiles.map(p=>({id:p.id,name:p.name,section:p.section,...finish(byProfile.get(p.id))}));
  const assessed=learners.filter(l=>l.rounds>0);
  return {passMark:PASS_MARK,scope:'Completed rounds only; all saved history is included.',class:finish(classBucket),learners,
    assessedLearners:assessed.length,passingLearners:assessed.filter(l=>l.meetsPassingAverage).length,
    learnerPassRate:percentage(assessed.filter(l=>l.meetsPassingAverage).length,assessed.length),
    pendingLearners:learners.length-assessed.length};
}
