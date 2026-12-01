'use strict';
const state = {
  page: 'dashboard', profile: null, profiles: [], session: null, history: [],
  config: null, playbook: [], instructor: null, selected: null, filter: 'all',
  query: '', welcome: false, busy: false, role: 'learner', loginMode: 'choose', account: null, authMode: 'login', setupRequired: false, legacyApprovalRequired: false, managedLearners: []
};
const root = document.getElementById('main');
const modalRoot = document.getElementById('modal-root');
const navRoot = document.getElementById('nav');
const NAV = [
  ['dashboard','◫','Overview'],['queue','▤','Ticket queue'],['analytics','◴','Performance'],
  ['playbook','▧','Knowledge base'],['instructor','♧','Instructor view'],['account','⚙','Account settings']
];
const esc = input => String(input ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const count = n => Number(n || 0).toLocaleString();
const pClass = p => p ? String(p).toLowerCase() : 'untriaged';
const pct = (n, d) => d ? Math.round(100*n/d) : 0;
const gradeColor = n => n >= 75 ? 'var(--teal)' : n >= 60 ? 'var(--gold)' : 'var(--rose)';
const cap = str => String(str).charAt(0).toUpperCase() + String(str).slice(1);
const iconFor = ticket => ticket.category === 'Security' ? '⌁' : ticket.category === 'Network' ? '⌁' : ticket.category === 'Software' ? '▣' : ticket.category === 'Identity & Access' ? '♙' : ticket.category === 'Hardware' ? '▤' : '◈';
const dateLabel = text => text ? new Date(text).toLocaleString(undefined, {month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'}) : '—';
let toastTimer;
function toast(message, error = false) {
  const el=document.getElementById('toast'); el.textContent=message; el.className=`toast visible${error?' error':''}`;
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.className='toast',4200);
}
async function api(endpoint, opts={}) {
  let response;
  try { response=await fetch('/api'+endpoint, {headers:{'Content-Type':'application/json'},...opts}); }
  catch { throw new Error('Cannot reach the SERVE-X server. Is the terminal still running?'); }
  let body;
  try { body=await response.json(); } catch { throw new Error('Server returned an unreadable response.'); }
if(response.status===401 && state.account){resetAccountState();draw();}
  if(!response.ok) throw new Error(body.error || `Request failed (${response.status}).`);
  return body;
}
function post(endpoint, body={}) {return api(endpoint,{method:'POST',body:JSON.stringify(body)});}
function setBusy(value){state.busy=value; document.querySelectorAll('[data-action]').forEach(b=>b.disabled=value);}
async function runWork(fn) {if(state.busy) return;setBusy(true);try{await fn();}catch(err){toast(err.message,true);}finally{setBusy(false);}}
function pageTitle(){return {dashboard:'Dashboard',queue:'Ticket queue',analytics:'Performance',playbook:'Knowledge base',instructor:'Instructor view',account:'Account settings'}[state.page];}
function drawShell() {
  navRoot.innerHTML=NAV.filter(([id])=>state.role==='instructor'?['instructor','playbook','account'].includes(id):id!=='instructor').map(([id,ico,label])=>`<button type="button" data-view="${id}" class="nav-link ${state.page===id?'active':''}"><span class="nav-icon">${ico}</span>${label}</button>`).join('');
  document.getElementById('breadcrumbCurrent').textContent=pageTitle();
  document.getElementById('profileName').textContent=state.account?.name || 'Guest';
  document.getElementById('profileSection').textContent=state.role==='instructor'?'Instructor':('Learner'+(state.profile?.section?' · '+state.profile.section:''));
  document.getElementById('switchProfile').title='Account settings';
  document.getElementById('signOutButton').hidden=!state.profile;
  document.getElementById('avatar').textContent=state.profile?.name?.trim().slice(0,1).toUpperCase() || '?';
}
function head(kicker,title,subtitle,buttons=''){
  return `<div class="page-head"><div><div class="eyebrow">${kicker}</div><h1>${title}</h1><p>${subtitle}</p></div>${buttons?`<div class="actions">${buttons}</div>`:''}</div>`;
}
function button(label,action,variant='primary',more=''){
  return `<button type="button" class="btn btn-${variant}" data-action="${action}" ${more}>${label}</button>`;
}
function statsCard(name,value,foot,ico,tone=''){
  return `<div class="card stat-card"><div class="stat-top"><span>${name}</span><span class="stat-icon ${tone}">${ico}</span></div><div class="stat-value">${value}</div><div class="stat-foot">${foot}</div></div>`;
}
function renderDashboard(){
  const s=state.session;
  const started=s && s.status==='active';
  const finished=s && s.status==='finished';
  const heading=finished?'One simulation completed. More to master.':s?'Your service desk is live.':'Real decisions. Zero real-world risk.';
  const description=finished?'Review your results, learn from feedback, and launch another practice round to improve your score.':s?'There are incoming requests waiting for your decisions. Prioritize well, keep customers informed, and protect the SLA.':'Learn incident prioritization, escalation, customer communication, and SLA management in a guided IT service desk simulation.';
  const cta=finished?button('↗ Start another simulation','start'):started?`<button class="btn btn-primary" data-view="queue">▤ Open ticket queue →</button>`:button('▷ Launch simulation','start');
  const next=s?s.tickets.filter(t=>t.status==='open').slice(0,4):[];
  const startedCount=s?.completed||0;
  const accuracy=s?.percentage||0;
  return head('OPERATIONS OVERVIEW','Welcome back, '+esc(state.profile?.name?.split(' ')[0]||'learner')+'.','Your IT service management training workspace.')+
  `<section class="hero"><div><div class="eyebrow">✦ SERVE-X / TRAINING ENVIRONMENT</div><h2>${heading}</h2><p>${description}</p>${cta}</div><div class="hero-visual" aria-hidden="true"><div class="hero-orbit"><div class="hero-core">SX</div></div><div class="hero-chip one">▦ SERVICE DESK</div><div class="hero-chip two">✓ SKILL BUILDER</div></div></section>
  <section class="stats-grid" aria-label="Session statistics">
    ${statsCard('Tickets completed',`${startedCount} <span style="font-size:14px;color:#7d8ca7">/ ${s?.total||state.config?.totalTickets||6}</span>`,'Current practice round','▤')}
    ${statsCard('Current score',s?`${accuracy}%`:'—',s?'Average of assessed tickets':'Not graded yet','⌁','teal')}
    ${statsCard('SLAs achieved',s?count(s.slaMet):'—',s?`${startedCount-s.slaMet} missed targets`:'No results yet','◷','gold')}
    ${statsCard('Simulation clock',s?`${count(s.clock)} <span style="font-size:13px;color:#8392aa">min</span>`:'0 min','Advances as you process tickets','◴','blue')}
  </section>
  <section class="content-grid"><div class="card section-card"><div class="section-top"><div><h3>${s?'Next in the queue':'Sample tickets'}</h3><p>${s?'Select any pending scenario to begin your assessment.':'Launch a simulation to practice these service desk issues.'}</p></div><button class="subtle-link" data-view="queue">View all →</button></div>
  ${s?(next.length?next.map(ticketCompact).join(''):`<div class="empty-mini">All tickets processed. ${finished?'View your scorecard.':'Finish the round to save your results.'}</div>`):`<div class="empty-state"><span class="empty-icon">▤</span><h3>Your ticket queue is waiting</h3><p>Six realistic training tickets are ready to be activated. Each decision comes with scoring and feedback.</p>${button('Start practice','start')}</div>`}</div>
  <div class="card section-card"><div class="section-top"><div><h3>Your training workflow</h3><p>From new incident to real learning.</p></div></div>
  <div class="workflow">${[['01','Review the situation','Understand the issue, scope, and business impact.'],['02','Set the priority','Judge impact and urgency before taking action.'],['03','Choose an action','Decide whether to troubleshoot, verify, fulfill, or escalate.'],['04','Communicate clearly','Select the customer response that builds trust.'],['05','Learn from feedback','See your score, rationale, and simulated SLA result.']].map(([n,t,d])=>`<div class="workflow-step"><div class="step-num">${n}</div><div><strong>${t}</strong><p>${d}</p></div></div>`).join('')}</div>
  <div class="separator"></div><div class="progress-head"><span>Round completion</span><b>${pct(startedCount,s?.total||6)}%</b></div><div class="progress-line"><span style="width:${pct(startedCount,s?.total||6)}%"></span></div>
  ${started?`<div class="mt20">${button('+ Advance clock 10 min','advance','ghost')}</div><p class="note">Optional time-pressure challenge: advancing the simulated clock can cause SLA misses.</p>`:''}
  </div></section>`;
}
function ticketCompact(t){
  return `<button class="ticket-row" data-ticket="${esc(t.id)}" type="button"><span class="ticket-symbol">${iconFor(t)}</span><span><span class="ticket-name">${esc(t.title)}</span><span class="ticket-meta">${esc(t.id)} • ${esc(t.requester)} • ${esc(t.category)}</span></span><span class="ticket-end"><span class="pill ${pClass(t.priority)}">${t.priority||'TRIAGE'}</span><small>${t.status==='completed'?'Completed':'Awaiting decision'}</small></span></button>`;
}
function renderQueue(){
  const s=state.session;
  if(!s)return head('SIMULATION / INCOMING','Ticket queue','Manage simulated service desk issues and practice your response decisions.')+
    `<section class="card empty-state"><span class="empty-icon">▤</span><h3>No active simulation</h3><p>Start a practice round to receive six realistic tickets. You can return to your results at any time.</p>${button('▷ Start a simulation','start')}</section>`;
  const visible=s.tickets.filter(t=>(state.filter==='all'||(state.filter==='pending'&&t.status==='open')||(state.filter==='done'&&t.status==='completed'))&&(`${t.title} ${t.id} ${t.requester} ${t.category}`.toLowerCase().includes(state.query.toLowerCase())));
  return head('SIMULATION / INCOMING','Ticket queue',`${s.total-s.completed} unresolved tickets • simulated clock: ${s.clock} min`,
    s.status==='active'?`${button('+ Advance 10 min','advance','ghost')}${s.completed===s.total?button('✓ Finish simulation','finish'):''}`:button('↗ New practice round','start'))+
  `<div class="queue-toolbar"><div class="filters" role="group" aria-label="Filter tickets">${[['all','All tickets'],['pending','Pending'],['done','Completed']].map(([id,t])=>`<button class="filter ${state.filter===id?'active':''}" data-filter="${id}">${t}</button>`).join('')}</div><input class="search-input" id="ticketSearch" aria-label="Search tickets" placeholder="⌕  Search ticket or requester" value="${esc(state.query)}" /></div>
  <div class="card"><div class="table-wrapper"><table class="ticket-table"><thead><tr><th>Ticket / Issue</th><th>Category</th><th>Priority</th><th>SLA result</th><th>Status</th><th></th></tr></thead><tbody>${visible.length?visible.map(t=>`<tr><td><span class="table-ticket">${esc(t.title)}<small>${esc(t.id)} · ${esc(t.requester)}</small></span></td><td>${esc(t.category)}</td><td><span class="pill ${pClass(t.priority)}">${t.priority||'TRIAGE'}</span></td><td>${t.status==='completed'?`${t.decision.metSla?'Met':'Missed'}`:'After triage'}</td><td>${t.status==='completed'?'<span class="pill done-pill">✓ Completed</span>':'<span class="muted">● Pending</span>'}</td><td><button class="table-action" data-ticket="${esc(t.id)}">${t.status==='completed'?'Review':'Assess →'}</button></td></tr>`).join(''):`<tr><td colspan="6" class="empty-mini">No tickets match your filters.</td></tr>`}</tbody></table></div><div class="priority-key"><span><b>P1</b> · Critical</span><span><b>P2</b> · High</span><span><b>P3</b> · Medium</span><span><b>P4</b> · Low</span><span style="margin-left:auto">SLA times are simulated, not real-time.</span></div></div>
  ${s.status==='active'?`<p class="note mt20">Tip: Ticket order matters. Each assessment consumes a fixed number of simulated minutes, and SLA targets are measured from the start of the round.</p>`:`<div class="callout mt20"><strong>Round finished.</strong> View your performance dashboard or start a fresh round to practice again.</div>`}`;
}
function renderAnalytics(){
  const s=state.session;
  if(!s) return head('TRAINING INSIGHTS','Performance report','Your scoring, SLA outcomes, and learning progress.')+`<div class="card empty-state"><span class="empty-icon">◴</span><h3>No performance data yet</h3><p>Take your first simulation to unlock ticket scores, communication results, SLA tracking, and feedback.</p>${button('Start simulation','start')}</div>`;
  const completed=s.tickets.filter(t=>t.status==='completed');
  const points=completed.reduce((a,t)=>a+t.decision.score,0);
  const total=completed.length*100;
  const buckets=['P1','P2','P3','P4'].map(p=>({p, total:s.total, completed:completed.filter(t=>t.priority===p).length}));
  return head('TRAINING INSIGHTS','Performance report','Review your results and learn where decisions can improve.',s.status==='finished'?button('↗ Try again','start'):s.completed===s.total?button('✓ Finish simulation','finish'):'')+
  `<div class="stats-grid">${statsCard('Average score',total?`${Math.round(points/total*100)}%`:'—','Across processed tickets','↗')}${statsCard('Points earned',`${points} <span style="font-size:13px;color:var(--muted)">/ ${total}</span>`,'Graded on 100 points per ticket','✦','teal')}${statsCard('SLA success',completed.length?`${pct(s.slaMet,completed.length)}%`:'—',`${s.slaMet} of ${completed.length} processed tickets`,'◷','gold')}${statsCard('Current skill level',`<span style="font-size:17px">${esc(s.grade)}</span>`,'Based on current round score','◈','blue')}</div>
  <div class="analytics-layout"><div class="card section-card"><div class="section-top"><div><h3>Round completion</h3><p>${s.completed} of ${s.total} scenarios processed</p></div></div><div class="ring-area"><div class="ring" style="--pct:${pct(s.completed,s.total)}%"><div class="ring-inner"><strong>${pct(s.completed,s.total)}%</strong><small>completed</small></div></div><div class="ring-legend"><div><span class="legend-mark"></span>${s.completed} completed</div><div><span class="legend-mark dim"></span>${s.total-s.completed} waiting</div></div></div><p class="note">Scoring: impact 15, urgency 15, priority 10, action 25, customer message 20, and SLA 15 points.</p></div>
  <div class="card section-card"><div class="section-top"><div><h3>Queue by priority</h3><p>Distribution of assessed cases by severity</p></div></div><div class="priority-bars">${buckets.map(b=>`<div><div class="bar-label"><span>${b.p} · ${b.p==='P1'?'Critical':b.p==='P2'?'High':b.p==='P3'?'Medium':'Low'}</span><span>${b.completed} assessed</span></div><div class="bar-track"><div class="bar-fill ${b.p.toLowerCase()}fill" style="width:${pct(b.completed,b.total)}%"></div></div></div>`).join('')}</div></div></div>
  <div class="card section-card mt20"><div class="section-top"><div><h3>Ticket-by-ticket feedback</h3><p>Review each scored decision and its recommended response.</p></div></div>${completed.length?`<div class="result-list">${completed.map(t=>`<div class="result-item"><div><strong>${esc(t.title)}</strong><small>${esc(t.id)} · ${t.priority} · SLA ${t.decision.metSla?'met':'missed'}</small></div><div class="actions"><span class="result-score">${t.decision.score}<span class="muted small">/100</span></span><button class="btn btn-small btn-ghost" data-ticket="${esc(t.id)}">Feedback →</button></div></div>`).join('')}</div>`:`<div class="empty-mini">Assess a ticket to see your first result.</div>`}</div>
  ${state.history.length>1?`<div class="card section-card mt20"><div class="section-top"><div><h3>Previous practice rounds</h3><p>Recent history for this learner profile.</p></div></div><div class="table-wrapper"><table class="instructor-table"><thead><tr><th>Started</th><th>Status</th><th>Completed</th><th>Average</th></tr></thead><tbody>${state.history.slice(0,8).map(h=>`<tr><td>${dateLabel(h.created_at)}</td><td>${cap(h.status)}</td><td>${h.answered}/6</td><td>${h.answered?Math.round(h.points/(h.answered*100)*100):0}%</td></tr>`).join('')}</tbody></table></div></div>`:''}`;
}
function renderPlaybook(){
  return head('REFERENCE LIBRARY','Service desk playbook','Concise reference notes to help you interpret incidents, requests, SLA targets, and escalation.')+
  `<div class="card section-card" style="margin-bottom:20px"><div class="section-top"><div><h3>Priority assessment matrix</h3><p>An educational example: combine business impact and urgency.</p></div></div><div class="table-wrapper"><table class="matrix-table"><thead><tr><th>Impact ↓ / Urgency →</th><th>High</th><th>Medium</th><th>Low</th></tr></thead><tbody><tr><th>High</th><td class="p1">P1</td><td class="p2">P2</td><td class="p3">P3</td></tr><tr><th>Medium</th><td class="p2">P2</td><td class="p3">P3</td><td class="p4">P4</td></tr><tr><th>Low</th><td class="p3">P3</td><td class="p4">P4</td><td class="p4">P4</td></tr></tbody></table></div><p class="note mt12">Training deadlines: P1 25 min · P2 50 min · P3 90 min · P4 150 min. These are configurable teaching examples, not industry-wide SLA standards.</p></div>
  <div class="playbook-grid">${state.playbook.map((p,i)=>`<article class="card playbook-card"><div class="topic">0${i+1} / ${esc(p.tag)}</div><h3>${esc(p.name)}</h3><p>${esc(p.body)}</p><h4>Recommended action</h4><p>${esc(p.action)}</p><h4>Example response to the user</h4><blockquote class="playbook-response">${esc(p.response)}</blockquote></article>`).join('')}</div>`;
}
function renderInstructor(){
  if(state.role!=='instructor')return '<div class="callout">Instructor sign-in is required.</div>';
  const d=state.instructor;
  if(!d)return head('TRAINING ADMINISTRATION','Instructor view','Aggregate progress across learner profiles saved on this computer.')+'<div class="loading"><span>◌</span>Loading overview...</div>';
  return head('TRAINING ADMINISTRATION','Instructor view','Review student practice and outcomes in this local training environment.')+
  `<div class="callout" style="margin-bottom:20px"><strong>Instructor access.</strong> You are signed in to view learner progress and class results. Sign out before letting a learner use this browser.</div>
  <div class="stats-grid">${statsCard('Learners',count(d.counts.learners),'Profiles created','♧')}${statsCard('Sessions',count(d.counts.simulations),'All practice rounds','▤','blue')}${statsCard('Completed rounds',count(d.counts.finished),'Finished simulations','✓','teal')}${statsCard('Class average',statsPercent(d.counts.average),'All completed rounds','↗','gold')}</div>
  ${renderInstructorStatistics(d.statistics)}
  <div class="card section-card mt20"><div class="section-top"><div><h3>Learner leaderboard</h3><p>Best score achieved in a finished round.</p></div></div><div class="table-wrapper"><table class="instructor-table"><thead><tr><th>Learner</th><th>Section</th><th>Sessions</th><th>Finished</th><th>Best score</th></tr></thead><tbody>${d.learners.length?d.learners.map(l=>`<tr><td><strong>${esc(l.name)}</strong></td><td>${esc(l.section||'—')}</td><td>${l.sessions}</td><td>${l.finished}</td><td><span class="micro-tag">${l.finished?`${l.best_percentage}%`:'—'}</span></td></tr>`).join(''):'<tr><td colspan="5" class="empty-mini">No learner profiles yet.</td></tr>'}</tbody></table></div></div>
  <div class="card section-card mt20"><div class="section-top"><div><h3>Recent simulation sessions</h3><p>All profile activity on this installation, up to 100 recent rounds.</p></div><button class="subtle-link" data-action="refresh-instructor">Refresh ↻</button></div><div class="table-wrapper"><table class="instructor-table"><thead><tr><th>Learner</th><th>Started</th><th>Status</th><th>Tickets</th><th>Average</th></tr></thead><tbody>${d.sessions.length?d.sessions.map(s=>`<tr><td>${esc(s.name)}<br><small>${esc(s.section||'No section')}</small></td><td>${dateLabel(s.created_at)}</td><td>${s.status==='finished'?'<span class="pill done-pill">Finished</span>':'<span class="pill p3">In progress</span>'}</td><td>${s.answered}/6</td><td>${s.answered?s.percentage+'%':'—'}</td></tr>`).join(''):'<tr><td colspan="5" class="empty-mini">No simulations recorded.</td></tr>'}</tbody></table></div></div>`;
}
function draw(){
  drawShell();
  if(!state.profile){root.innerHTML='<div class="loading"><span>✦</span>Choose a role and sign in to begin.</div>';showWelcome();return;}
  root.innerHTML={dashboard:renderDashboard,queue:renderQueue,analytics:renderAnalytics,playbook:renderPlaybook,instructor:renderInstructor,account:renderAccount}[state.page]();
  if(state.selected) showTicket(state.selected);
  else if(state.welcome) showWelcome();
  else modalRoot.innerHTML='';
}
function setPage(page){
  if(!NAV.some(([id])=>id===page)) return;
  if(state.role!=='instructor'&&page==='instructor'){toast('Sign in as an instructor to view class results.',true);return;}
  if(state.role==='instructor'&&!['instructor','playbook','account'].includes(page))return;
  state.page=page;state.selected=null;state.welcome=false;
  closeSidebar();draw();
  if(page==='instructor') refreshInstructor();
  if(page==='account') refreshAccounts();
  document.querySelector('.main-column')?.scrollIntoView({behavior:'instant'});
}
function closeSidebar(){document.getElementById('sidebar').classList.remove('open');document.getElementById('sidebarBackdrop').classList.remove('open');}
function showTicket(id){
  const t=state.session?.tickets.find(ticket=>ticket.id===id);
  if(!t){state.selected=null;modalRoot.innerHTML='';return;}
  state.selected=id;
  const done=t.status==='completed';
  const assessed=done?t.decision:null;
  const slaDetail=done?`Processed at ${assessed.finishedAt} min · ${assessed.metSla?'SLA met':'SLA missed'}`:`Simulation clock: ${state.session.clock} min · SLA target revealed after assessment`;
  const content=done?feedbackBody(t):`<form id="decisionForm" data-ticket-id="${esc(t.id)}">
    <div class="form-section" style="margin-top:0"><div class="form-label">1. Assess business impact and urgency</div><div class="field-grid"><div class="field"><label for="impact">Impact</label><select id="impact" name="impact" required><option value="">Choose impact...</option>${state.config.impacts.map(n=>`<option value="${n}">${n}</option>`).join('')}</select></div><div class="field"><label for="urgency">Urgency</label><select id="urgency" name="urgency" required><option value="">Choose urgency...</option>${state.config.urgencies.map(n=>`<option value="${n}">${n}</option>`).join('')}</select></div></div><p class="note mt12">Impact = number or criticality of affected people/services. Urgency = how quickly the disruption must be addressed.</p></div>
    <div class="form-section"><label class="form-label" for="action">2. What action would you take?</label><div class="field"><select id="action" name="action" required><option value="">Select your next action...</option>${state.config.actions.map(a=>`<option value="${esc(a.id)}">${esc(a.label)}</option>`).join('')}</select></div></div>
    <div class="form-section"><div class="form-label">3. Choose your response to the user</div>${t.communications.map((reply,index)=>`<label class="radio-card"><input type="radio" name="messageIndex" value="${index}" required /><span>${esc(reply)}</span></label>`).join('')}</div>
    <div class="modal-actions"><span class="form-hint">Your assessment cannot be edited after submission.</span><button class="btn btn-primary" type="submit">Submit decision →</button></div>
  </form>`;
  modalRoot.innerHTML=`<div class="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="ticketModalTitle"><div class="modal"><div class="modal-head"><div><div class="eyebrow">${esc(t.id)} / ${esc(t.type)}</div><h2 id="ticketModalTitle">${esc(t.title)}</h2><p><span class="pill ${pClass(t.priority)}">${t.priority||'UNTRIAGED'}</span> &nbsp; ${slaDetail}</p></div><button class="close-button" type="button" aria-label="Close ticket" data-action="close-ticket">×</button></div><div class="modal-body"><div class="ticket-context"><div class="context-block"><small>REQUESTED BY</small><strong>${esc(t.requester)} · ${esc(t.department)}</strong></div><div class="context-block"><small>USERS / SERVICES AFFECTED</small><strong>${esc(t.affected)}</strong></div></div><div class="incident-box"><strong>INCOMING USER MESSAGE</strong><p>“${esc(t.description)}”</p></div>${content}</div></div></div>`;
  modalRoot.querySelector(done?'[data-action="close-ticket"]':'#impact')?.focus();
}
function feedbackBody(t){
  const d=t.decision,f=d.feedback;
  const feedbacks=[
    ['Impact',d.impact===f.correctImpact,`${d.impact} selected · ${f.correctImpact} recommended`],
    ['Urgency',d.urgency===f.correctUrgency,`${d.urgency} selected · ${f.correctUrgency} recommended`],
    ['Priority',d.predictedPriority===f.correctPriority,`${d.predictedPriority} calculated · ${f.correctPriority} expected`],
    ['Response action',d.action===f.correctAction,`Recommended: ${state.config.actions.find(a=>a.id===f.correctAction)?.label||f.correctAction}`],
    ['Communication',d.messageIndex===f.correctMessageIndex, d.messageIndex===f.correctMessageIndex?'Appropriate user response selected':'The recommended response is shown below'],
    ['SLA outcome',d.metSla,d.metSla?'Completed within the simulated deadline':'Completed after the simulated SLA deadline']
  ];
  return `<div class="feedback-total"><div><div class="eyebrow">ASSESSMENT COMPLETE</div><strong style="color:${gradeColor(d.score)}">${d.score}<span style="font-size:15px;color:#b4bed5">/100</span></strong><small>${d.metSla?'✓ SLA target met':'! SLA target missed'} · simulated time ${d.finishedAt} min</small></div><span style="font-size:36px;color:#c3b7ff">${d.score>=80?'✦':d.score>=60?'◈':'↗'}</span></div>
  <div class="feedback-grid">${feedbacks.map(([label,pass,note])=>`<div class="feedback-chip ${pass?'good':'bad'}"><strong>${pass?'✓':'↗'} ${label}</strong><span>${esc(note)}</span></div>`).join('')}</div>
  <div class="rationale"><strong>Why this decision matters</strong>${esc(f.rationale)}<br><br><strong>Recommended user communication</strong>“${esc(t.communications[f.correctMessageIndex])}”<br><br><strong>Suggested next steps</strong>${esc(f.guidance)}</div>
  <div class="modal-actions"><span class="form-hint">${esc(f.grading)}</span><button type="button" class="btn btn-primary" data-action="close-ticket">Back to queue →</button></div>`;
}
async function startNew(){
  if(state.role==='instructor')return;
  if(!state.profile){showWelcome();return;}
  const response=await post('/sessions',{profileId:state.profile.id});
  state.session=response;
  state.selected=null;state.page='queue';state.filter='all';state.query='';
  const p=await api('/profiles/'+encodeURIComponent(state.profile.id));state.history=p.history;
  draw();toast(response.completed?'Resumed your current practice round.':'Practice round ready. Select a ticket to begin.');
}
async function submitDecision(form){
  const data=new FormData(form);
  const body={ticketId:form.dataset.ticketId,impact:data.get('impact'),urgency:data.get('urgency'),action:data.get('action'),messageIndex:Number(data.get('messageIndex'))};
  if(!data.has('messageIndex')){toast('Choose one user communication response.',true);return;}
  const result=await post(`/sessions/${encodeURIComponent(state.session.id)}/decisions`,body);
  state.session=result.session;
  draw();toast(`Ticket graded: ${result.result.score}/100. Review your feedback.`);
}
async function refreshInstructor(){
  if(state.role!=='instructor')return;
  try{state.instructor=await api('/instructor/overview');if(state.page==='instructor')draw();}
  catch(err){toast(err.message,true);}
}
async function runAction(action){
  switch(action){
    case 'role-learner':state.loginMode='learner';state.authMode='login';showWelcome();return;
    case 'role-instructor':state.loginMode='instructor';state.authMode='login';showWelcome();return;
    case 'auth-login':state.authMode='login';showWelcome();return;
    case 'auth-register':state.authMode='register';showWelcome();return;
    case 'auth-setup':state.authMode='setup';showWelcome();return;
    case 'role-back':state.loginMode='choose';showWelcome();return;
    case 'sign-out':return signOut();
    case 'start':return startNew();
    case 'advance': if(!state.session||state.session.status!=='active') return;
      state.session=await post(`/sessions/${encodeURIComponent(state.session.id)}/advance`,{minutes:10});draw();toast('Simulation clock advanced by 10 minutes.');return;
    case 'finish':if(!state.session)return;
      state.session=await post(`/sessions/${encodeURIComponent(state.session.id)}/finish`);state.page='analytics';
      {const p=await api('/profiles/'+encodeURIComponent(state.profile.id));state.history=p.history;}
      draw();toast('Round completed. Your results have been saved.');return;
    case 'close-ticket':state.selected=null;modalRoot.innerHTML='';draw();return;
    case 'cancel-welcome':state.welcome=false;draw();return;
    case 'refresh-instructor':return refreshInstructor();
  }
}
document.addEventListener('click',event=>{
  const link=event.target.closest('[data-view]');if(link){setPage(link.dataset.view);return;}
  const ticket=event.target.closest('[data-ticket]');if(ticket){showTicket(ticket.dataset.ticket);return;}
  const filter=event.target.closest('[data-filter]');if(filter){state.filter=filter.dataset.filter;draw();return;}
  const act=event.target.closest('[data-action]');if(act){runWork(()=>runAction(act.dataset.action));return;}
});
document.addEventListener('submit',event=>{
  if(event.target.id==='decisionForm'){
    event.preventDefault();runWork(()=>submitDecision(event.target));
  }
});
document.addEventListener('input',event=>{
  if(event.target.id==='ticketSearch'){
    const start=event.target.selectionStart;
    state.query=event.target.value;
    // Filter rows in place to preserve input focus and cursor position.
    const rows=state.session.tickets.filter(t=>(state.filter==='all'||(state.filter==='pending'&&t.status==='open')||(state.filter==='done'&&t.status==='completed'))&&(`${t.title} ${t.id} ${t.requester} ${t.category}`.toLowerCase().includes(state.query.toLowerCase())));
    const tb=document.querySelector('.ticket-table tbody');
    if(tb)tb.innerHTML=rows.length?rows.map(t=>`<tr><td><span class="table-ticket">${esc(t.title)}<small>${esc(t.id)} · ${esc(t.requester)}</small></span></td><td>${esc(t.category)}</td><td><span class="pill ${pClass(t.priority)}">${t.priority||'TRIAGE'}</span></td><td>${t.status==='completed'?(t.decision.metSla?'Met':'Missed'):'After triage'}</td><td>${t.status==='completed'?'<span class="pill done-pill">✓ Completed</span>':'● Pending'}</td><td><button class="table-action" data-ticket="${esc(t.id)}">${t.status==='completed'?'Review':'Assess →'}</button></td></tr>`).join(''):'<tr><td colspan="6" class="empty-mini">No matching tickets.</td></tr>';
    event.target.setSelectionRange(start,start);
  }
});
document.getElementById('menuToggle').addEventListener('click',()=>{
  document.getElementById('sidebar').classList.toggle('open');document.getElementById('sidebarBackdrop').classList.toggle('open');
});
document.getElementById('sidebarBackdrop').addEventListener('click',closeSidebar);
document.getElementById('switchProfile').addEventListener('click',()=>{if(state.account)setPage('account');else showWelcome();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&state.selected){state.selected=null;draw();}else if(e.key==='Escape')closeSidebar();});
async function boot(){
  try{
    root.innerHTML='<div class="loading"><span>✦</span>Initializing SERVE-X workspace...</div>';
    const [config,playbook,auth]=await Promise.all([api('/config'),api('/playbook'),api('/auth/status')]);
    state.config=config;state.playbook=playbook;state.setupRequired=auth.setupRequired;state.legacyApprovalRequired=auth.legacyApprovalRequired;
    localStorage.removeItem('servex-profile-id');
    if(auth.account)await acceptAccount(auth.account);
    else{state.loginMode='choose';state.welcome=true;draw();}
  }catch(err){root.innerHTML=`<div class="card empty-state"><span class="empty-icon">⚠</span><h3>Unable to start SERVE-X</h3><p>${esc(err.message)}</p><button class="btn btn-primary" onclick="location.reload()">Try again</button></div>`;toast(err.message,true);}
}
