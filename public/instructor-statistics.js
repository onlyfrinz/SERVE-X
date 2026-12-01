function statsPercent(value){return value===null||value===undefined?'—':value+'%';}
function statisticsSectionKey(value){const section=String(value||'').trim().replace(/\s+/g,' ');return section?'section:'+section.toLowerCase():'unassigned';}
function statisticsLearnerOptions(learners,section=''){
  const compare=(a,b)=>a.localeCompare(b,undefined,{numeric:true,sensitivity:'base'});
  return learners.filter(l=>!section||statisticsSectionKey(l.section)===section).slice().sort((a,b)=>{
    const ka=statisticsSectionKey(a.section),kb=statisticsSectionKey(b.section);
    return (ka===kb?0:ka==='unassigned'?1:kb==='unassigned'?-1:compare(ka,kb))||compare(a.name,b.name)||compare(a.id,b.id);
  });
}
function renderInstructorStatistics(report){
  if(!report)return '';
  const allLearners=statisticsLearnerOptions(report.learners);
  const sections=new Map();
  for(const l of allLearners){const key=statisticsSectionKey(l.section);if(!sections.has(key))sections.set(key,String(l.section||'').trim().replace(/\s+/g,' ')||'No section');}
  if(state.statisticsSection&&!sections.has(state.statisticsSection))state.statisticsSection='';
  const section=state.statisticsSection||'';
  const available=statisticsLearnerOptions(report.learners,section);
  const selected=available.find(l=>l.id===state.statisticsLearner)||(section?available[0]:undefined);
  state.statisticsLearner=selected?.id||'';
  const summary=selected||report.class;
  const label=selected?selected.name:'Whole class';
  const actionLabel=value=>state.config?.actions?.find(a=>a.id===value)?.label||value;
  const difference=selected&&selected.average!==null&&report.class.average!==null?Math.round((selected.average-report.class.average)*10)/10:null;
  const comparison=difference===null?'Complete a round to compare averages.':`${Math.abs(difference)} percentage points ${difference>0?'above':difference<0?'below':'from'} the class average.`;
  return `<section class="mt20 instructor-insights" aria-label="Learner statistics">
    <div class="callout"><strong>Passing mark: ${report.passMark}%.</strong> ${esc(report.scope)} In-progress rounds are excluded. Display percentages are rounded; passing uses exact scores. Class average uses total earned points divided by total possible points; learners with more completed rounds contribute more.</div>
    <div class="stats-grid mt20">${statsCard('Round pass rate',statsPercent(report.class.passRate),`${report.class.passed} / ${report.class.rounds} completed rounds passed`,'✓','teal')}${statsCard('Learners meeting '+report.passMark+'%',statsPercent(report.learnerPassRate),`${report.passingLearners} / ${report.assessedLearners} learners have an average of at least ${report.passMark}%`,'♧','blue')}${statsCard('No completed round',report.pendingLearners,'Not counted as failed learners','◷','gold')}${statsCard('Assessed tickets',report.class.tickets,'From completed rounds only','▤')}</div>
    <div class="card section-card mt20"><h3>Learner comparison</h3><p class="note">Passing average and passed rounds are different measures: a learner may average above the passing mark while still having failed some rounds.</p><div class="table-wrapper"><table class="instructor-table"><thead><tr><th>Learner</th><th>Average</th><th>Average status</th><th>Rounds passed</th><th>Round pass rate</th><th>Areas below ${report.passMark}%</th></tr></thead><tbody>
      ${allLearners.length?allLearners.map(l=>`<tr><td><strong>${esc(l.name)}</strong><br><small>${esc(l.section||'No section')}</small></td><td>${statsPercent(l.average)}</td><td>${l.meetsPassingAverage===null?'Not assessed':l.meetsPassingAverage?'Meeting target':'Below target'}</td><td>${l.passed} / ${l.rounds}</td><td>${statsPercent(l.passRate)}</td><td>${!l.rounds?'No completed rounds':l.weaknesses.length?l.weaknesses.map(c=>esc(c.label)).join(', '):'None below target'}</td></tr>`).join(''):'<tr><td colspan="6">No learners yet.</td></tr>'}
    </tbody></table></div></div>
    <div class="card section-card mt20"><div class="section-top"><div><h3>Answer-choice strengths and weaknesses</h3><p>Select a section, then a student to compare their accuracy with the class.</p></div></div>
    <div class="statistics-filters"><div class="field"><label for="statisticsSection">Section</label><select id="statisticsSection"><option value="">All sections</option>${[...sections].map(([key,name])=>`<option value="${esc(key)}" ${section===key?'selected':''}>${esc(name)}</option>`).join('')}</select></div>
    <div class="field"><label for="statisticsLearner">Student</label><select id="statisticsLearner" ${!available.length?'disabled':''}>${!section?'<option value="">Whole class (all sections)</option>':''}${available.map(l=>`<option value="${esc(l.id)}" ${selected?.id===l.id?'selected':''}>${esc(l.name)}${!section?' · '+esc(String(l.section||'').trim()||'No section'):''}</option>`).join('')}</select></div></div>
    <p class="note">${section?available.length+' students in this section. The first student is selected when changing sections.':'Choose a section to narrow the student list.'} Class comparisons always use all sections.</p>
    <p class="note"><strong>${esc(label)}</strong> · Average ${statsPercent(summary.average)} · Passing mark ${report.passMark}%${selected?' · '+comparison:''}<br>${summary.rounds} completed rounds · ${summary.tickets} assessed tickets. Small samples may not represent a consistent weakness.</p>
    ${summary.tickets?`<div class="skill-results">${summary.categories.map(c=>{
      const classCategory=report.class.categories.find(a=>a.key===c.key);
      return `<div class="skill-result"><div class="bar-label"><strong>${esc(c.label)}</strong><span>${c.correct}/${c.total} ${c.key==='sla'?'on time':'correct'} · ${statsPercent(c.accuracy)}</span></div><div class="skill-track" role="img" aria-label="${esc(c.label)}: ${c.accuracy}% against ${report.passMark}% target"><div class="skill-fill ${c.correct*100<report.passMark*c.total?'needs-practice':''}" style="width:${c.accuracy}%"></div><span class="skill-target" style="left:${report.passMark}%"></span></div><p class="note">${selected?'Class: '+statsPercent(classCategory.accuracy)+' · ':''}Target: ${report.passMark}%${c.key==='sla'?' · Timing measure, not an answer choice.':''}</p></div>`;
    }).join('')}</div><div class="callout mt20"><strong>Suggested practice</strong>${summary.weaknesses.length?'<ul>'+summary.weaknesses.map(c=>`<li><strong>${esc(c.label)} (${statsPercent(c.accuracy)}):</strong> ${esc(c.advice)}</li>`).join('')+'</ul>':'<p>All six measures meet the target. Continue practicing different scenarios.</p>'}</div>`:'<div class="empty-mini">No completed rounds to analyze yet. Finish a simulation to see these statistics.</div>'}
    </div>
    <div class="card section-card mt20"><h3>Common incorrect choices · ${esc(label)}</h3><p class="note">Up to eight most frequent mistakes from completed rounds. Use the selected and recommended choices to guide feedback.</p>
    ${summary.mistakes.length?`<div class="mistake-grid">${summary.mistakes.map(m=>`<article class="mistake-card"><strong>${esc(m.category)} · ${m.count} ${m.count===1?'time':'times'}</strong><p><b>Selected:</b> ${esc(m.key==='action'?actionLabel(m.selected):m.selected)}</p><p><b>Recommended:</b> ${esc(m.key==='action'?actionLabel(m.recommended):m.recommended)}</p><small>Example ticket: ${esc(m.example)}</small></article>`).join('')}</div>`:`<div class="empty-mini">${summary.tickets?'No incorrect answer choices in these completed rounds.':'No completed-round choices to analyze.'}</div>`}</div>
  </section>`;
}
document.addEventListener('change',event=>{
  if(event.target.id==='statisticsSection'){state.statisticsSection=event.target.value;state.statisticsLearner='';draw();document.getElementById('statisticsLearner')?.focus();}
  if(event.target.id==='statisticsLearner'){state.statisticsLearner=event.target.value;draw();document.getElementById('statisticsLearner')?.focus();}
});
