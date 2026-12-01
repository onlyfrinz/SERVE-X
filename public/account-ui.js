// Account forms shared by both roles. All permissions are checked again by the server.
function accountField(label,name,type='text',extra=''){
  return `<div class="field"><label for="${name}">${label}</label><input id="${name}" name="${name}" type="${type}" required ${extra} /></div>`;
}
function newPasswordFields(){return accountField('Password (at least 8 characters)','password','password','minlength="8" maxlength="128" autocomplete="new-password"')+accountField('Confirm password','confirmPassword','password','minlength="8" maxlength="128" autocomplete="new-password"');}
function resetAccountState(){
  Object.assign(state,{role:'learner',account:null,profile:null,session:null,history:[],profiles:[],instructor:null,managedLearners:[],selected:null,page:'dashboard',loginMode:'choose',authMode:'login',welcome:true});
  localStorage.removeItem('servex-profile-id');
}
async function signOut(){
  await post('/auth/logout');resetAccountState();
  const status=await api('/auth/status');Object.assign(state,{setupRequired:status.setupRequired,legacyApprovalRequired:status.legacyApprovalRequired});
  draw();toast('Signed out.');
}
async function acceptAccount(account){
  state.account=account;state.role=account.role;state.profile=null;state.session=null;state.history=[];state.instructor=null;state.selected=null;state.managedLearners=[];state.welcome=false;
  if(account.role==='learner'){
    const response=await api('/profiles/'+encodeURIComponent(account.profileId));
    state.profile=response.profile;state.history=response.history;state.page='dashboard';
    state.session=response.history.length?await api('/sessions/'+encodeURIComponent(response.history[0].id)):null;
    draw();
  }else{
    state.profile={name:account.name,section:''};state.page='instructor';draw();await refreshInstructor();
  }
}
function showWelcome(){
  state.welcome=true;
  let content;
  if(state.loginMode==='choose'){
    content=`<h2>Choose your role</h2><p>Sign in with your name and password to access your workspace.</p><div class="role-options"><button type="button" class="role-option" data-action="role-learner"><strong>Learner</strong><span>Practice tickets and keep your progress in your own account.</span></button><button type="button" class="role-option" data-action="role-instructor"><strong>Instructor</strong><span>Review class results and manage learner access.</span></button></div>`;
  }else{
    const role=state.loginMode,register=state.authMode==='register',setup=state.authMode==='setup';
    const creating=register||setup;
    const title=setup?'Create your instructor account':register?(role==='instructor'?'Create an instructor account':'Create a learner account'):`${role==='instructor'?'Instructor':'Learner'} sign-in`;
    content=`<button type="button" class="btn-clear" data-action="role-back">← Choose another role</button><h2>${title}</h2><p>${creating?'Choose a unique sign-in name and your own password. Names are not case-sensitive.':'Enter the name and password used for your account.'}</p>
      ${setup?`<div class="callout">${state.legacyApprovalRequired?'For this one-time upgrade, enter your previous instructor password to confirm your access. Then choose your new name and password below.':'Project owner: create the first instructor account before learners use this installation.'}</div>`:''}
      <form id="accountAuthForm" data-role="${role}" data-mode="${state.authMode}" class="welcome-form">
      ${accountField('Sign-in name','name','text','minlength="2" maxlength="60" autocomplete="username"')}
      ${register&&role==='learner'?'<div class="field"><label for="section">Section / group (optional)</label><input id="section" name="section" maxlength="45" /></div>':''}
      ${creating?newPasswordFields():accountField('Password','password','password','maxlength="128" autocomplete="current-password"')}
      ${setup&&state.legacyApprovalRequired?accountField('Previous instructor password (one-time verification)','approvalPassword','password','maxlength="256" autocomplete="off"'):''}
      <button type="submit" class="btn btn-primary">${creating?'Create account':'Sign in'} →</button></form>
      <div class="mt20">${creating?'<button type="button" class="btn-clear" data-action="auth-login">Already have an account? Sign in</button>':role==='learner'?'<button type="button" class="btn-clear" data-action="auth-register">New learner? Create an account</button>':'<button type="button" class="btn-clear" data-action="auth-register">New Instructor? Create an account</button>'}</div>
      ${role==='learner'?'<p class="note">Have an old profile without a password? Ask your instructor to activate it. Your saved results will be kept.</p>':''}`;
  }
  modalRoot.innerHTML=`<div class="modal-overlay" role="dialog" aria-modal="true" aria-label="Account sign-in"><div class="modal welcome-modal"><div class="modal-body"><div class="welcome-emblem">SX</div>${content}</div></div></div>`;
  modalRoot.querySelector(state.loginMode==='choose'?'[data-action="role-learner"]':'#name')?.focus();
}
function renderAccount(){
  if(!state.account)return '';
  const own=`<section class="card section-card"><h3>Change your password</h3><p class="note">Signed in as ${esc(state.account.name)} · ${cap(state.role)}</p><form id="changePasswordForm" class="welcome-form">${accountField('Current password','currentPassword','password','autocomplete="current-password" maxlength="128"')}${newPasswordFields()}<button type="submit" class="btn btn-primary">Save new password</button></form></section>`;
  let admin='';
  if(state.role==='instructor'){
    const options=state.managedLearners.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}${p.section?' · '+esc(p.section):''} — ${p.loginName?'Account active':'Needs password'}</option>`).join('');
    admin=`<section class="card section-card"><h3>Activate or recover a learner account</h3><p class="note">Use this for old profiles or forgotten learner passwords. Existing results stay attached to the selected learner. Give them their sign-in name and password privately; they can change the password after signing in.</p>
      <form id="manageLearnerForm" class="welcome-form"><div class="field"><label for="profileId">Learner profile</label><select id="profileId" name="profileId" required><option value="">Choose a learner...</option>${options}</select></div>${accountField('Learner sign-in name','learnerName','text','minlength="2" maxlength="60" autocomplete="off"')}
      ${accountField('New learner password','learnerPassword','password','minlength="8" maxlength="128" autocomplete="new-password"')}${accountField('Confirm learner password','learnerConfirm','password','minlength="8" maxlength="128" autocomplete="new-password"')}${accountField('Confirm your instructor password','approvalCurrent','password','maxlength="128" autocomplete="current-password"')}<button type="submit" class="btn btn-primary">Save learner access</button></form></section>
      <section class="card section-card"><h3>Add another instructor</h3><p class="note">You can create an account here, or new instructors can register directly from the Instructor sign-in page.</p><form id="addInstructorForm" class="welcome-form">${accountField('Instructor sign-in name','instructorName','text','minlength="2" maxlength="60" autocomplete="off"')}${accountField('New instructor password','instructorPassword','password','minlength="8" maxlength="128" autocomplete="new-password"')}${accountField('Confirm new password','instructorConfirm','password','minlength="8" maxlength="128" autocomplete="new-password"')}${accountField('Confirm your current password','adminCurrent','password','maxlength="128" autocomplete="current-password"')}<button type="submit" class="btn btn-primary">Create instructor account</button></form></section>`;
  }
  return head('ACCOUNT','Account settings','Manage passwords and account access.')+`<div class="account-grid">${own}${admin}</div>`;
}
async function refreshAccounts(){if(state.role!=='instructor')return;try{const data=await api('/instructor/accounts');state.managedLearners=data.learners;if(state.page==='account')draw();}catch(e){toast(e.message,true);}}
document.addEventListener('change',event=>{if(event.target.id==='profileId'){const p=state.managedLearners.find(p=>p.id===event.target.value);document.getElementById('learnerName').value=p?(p.loginName||p.name):'';}});
document.addEventListener('submit',event=>{
  const form=event.target;if(!['accountAuthForm','changePasswordForm','manageLearnerForm','addInstructorForm'].includes(form.id))return;
  event.preventDefault();runWork(async()=>{
    const d=Object.fromEntries(new FormData(form));
    if(form.id==='accountAuthForm'){
      const mode=form.dataset.mode;
      const response=await post(mode==='setup'?'/auth/setup':mode==='register'?'/auth/register':'/auth/login',{...d,role:form.dataset.role});
      form.reset();const status=await api('/auth/status');state.setupRequired=status.setupRequired;state.legacyApprovalRequired=status.legacyApprovalRequired;await acceptAccount(response.account);toast('Welcome, '+response.account.name+'.');
    }else if(form.id==='changePasswordForm'){
      const result=await post('/auth/password',d);state.account=result.account;form.reset();toast('Password updated.');
    }else if(form.id==='manageLearnerForm'){
      await post('/instructor/accounts/learner',{profileId:d.profileId,name:d.learnerName,password:d.learnerPassword,confirmPassword:d.learnerConfirm,currentPassword:d.approvalCurrent});form.reset();await refreshAccounts();toast('Learner access saved. Existing results are preserved.');
    }else{
      await post('/instructor/accounts/instructor',{name:d.instructorName,password:d.instructorPassword,confirmPassword:d.instructorConfirm,currentPassword:d.adminCurrent});form.reset();toast('Instructor account created.');
    }
  });
});

boot();
