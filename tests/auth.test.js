import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomBytes} from 'node:crypto';
import net from 'node:net';

async function fixture(run,legacy=false){
  const dir=mkdtempSync(join(tmpdir(),'servex-accounts-'));
  const port=await new Promise(resolve=>{const s=net.createServer();s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>resolve(p));});});
  const password=randomBytes(16).toString('hex');
  const env={...process.env,DB_PATH:join(dir,'test.sqlite'),PORT:String(port),TEST_PASSWORD:password};
  let child;
  if(legacy)execFileSync(process.execPath,['--input-type=module','-e',`
    import {db,createProfile,startSession} from './server/store.js';
    import {scryptSync} from 'node:crypto';
    db.exec('CREATE TABLE instructor_credentials(id INTEGER PRIMARY KEY,salt TEXT,hash TEXT)');
    db.prepare('INSERT INTO instructor_credentials VALUES(1,?,?)').run('test-salt',scryptSync(process.env.TEST_PASSWORD,'test-salt',64).toString('hex'));
    startSession(createProfile('Existing Learner','A').id);db.close();
  `],{env});
  async function stop(){if(child&&child.exitCode===null){const end=new Promise(r=>child.once('exit',r));child.kill();await end;}}
  async function launch(){child=spawn(process.execPath,['server/index.js'],{env,stdio:'pipe'});for(let i=0;i<100;i++){try{if((await fetch(`http://127.0.0.1:${port}/api/health`)).ok)return;}catch{}await new Promise(r=>setTimeout(r,30));}throw new Error('Server did not start');}
  async function req(path,body,cookie,headers={}){const r=await fetch(`http://127.0.0.1:${port}/api${path}`,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{}),...headers},body:body?JSON.stringify(body):undefined});return {status:r.status,body:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0],headers:r.headers};}
  try{await launch();await run({req,password,stop,launch,env});}finally{await stop();rmSync(dir,{recursive:true,force:true,maxRetries:10,retryDelay:100});}
}
const fields=(name,password,role='learner')=>({name,password,confirmPassword:password,role});

test('named accounts protect roles, learner records, passwords, and sessions', {timeout:30000},()=>fixture(async({req,password,stop,launch,env})=>{
  assert.equal((await req('/profiles')).status,401);
  assert.equal((await req('/instructor/overview')).status,401);
  assert.equal((await req('/auth/status')).body.setupRequired,true);
  assert.equal((await req('/auth/register',fields('Invalid Role',password,'administrator'))).status,400);
  const teacher=await req('/auth/setup',fields('Teacher One',password,'instructor'));
  assert.equal(teacher.status,200);assert.equal(teacher.body.account.role,'instructor');
  assert.match(teacher.headers.get('set-cookie'),/HttpOnly/);assert.match(teacher.headers.get('set-cookie'),/SameSite=Strict/);
  assert.equal((await req('/auth/setup',fields('Teacher Two',password,'instructor'))).status,403);
  assert.equal((await req('/auth/login',{name:'Teacher One',password,role:'learner'})).status,401);
  const one=await req('/auth/register',fields('Learner One',password));
  const two=await req('/auth/register',fields('Learner Two',password));
  assert.equal(one.status,200);assert.equal(two.status,200);
  assert.equal((await req('/auth/register',fields('  learner   ONE ',password))).status,409);
  assert.equal((await req('/profiles',null,one.cookie)).body.length,1);
  assert.equal((await req('/profiles/'+two.body.account.profileId,null,one.cookie)).status,403);
  assert.equal((await req('/profiles',{name:'Unprotected'},one.cookie)).status,405);
  const round=await req('/sessions',{},one.cookie);assert.equal(round.body.total,6);
  assert.equal((await req('/sessions',{profileId:one.body.account.profileId},two.cookie)).status,403);
  for(const path of ['/sessions/'+round.body.id,'/instructor/overview','/instructor/accounts'])assert.equal((await req(path,null,two.cookie)).status,403);
  for(const suffix of ['advance','finish','decisions'])assert.equal((await req('/sessions/'+round.body.id+'/'+suffix,{minutes:10},two.cookie)).status,403);
  assert.equal((await req('/instructor/accounts/instructor',{...fields('Imposter',password),currentPassword:password},one.cookie)).status,403);
  assert.equal((await req('/auth/status',null,'servex_account=fake; servex_instructor=fake')).body.account,null);
  assert.equal((await req('/instructor/overview',null,teacher.cookie)).status,200);
  assert.equal((await req('/sessions',{},teacher.cookie)).status,403);
  assert.equal((await req('/instructor/accounts/instructor',{...fields('Teacher Two',password),currentPassword:'wrong'},teacher.cookie)).status,400);
  assert.equal((await req('/instructor/accounts/instructor',{...fields('Teacher Two',password),currentPassword:password},teacher.cookie)).status,200);
  assert.equal((await req('/auth/login',{name:'Teacher Two',password,role:'instructor'})).status,200);
  // Successful login resets the login attempt limiter.
  const again=await req('/auth/login',{name:'learner one',password,role:'learner'});assert.equal(again.status,200);
  const changed=password+'new';
  assert.equal((await req('/auth/password',{currentPassword:'wrong',password:changed,confirmPassword:changed},again.cookie)).status,400);
  assert.equal((await req('/profiles',null,again.cookie)).status,200);
  assert.equal((await req('/auth/password',{currentPassword:password,password:changed,confirmPassword:changed},again.cookie)).status,200);
  assert.equal((await req('/profiles',null,one.cookie)).status,401);
  assert.equal((await req('/auth/login',{name:'Learner One',password,role:'learner'})).status,401);
  const changedLogin=await req('/auth/login',{name:'Learner One',password:changed,role:'learner'});assert.equal(changedLogin.status,200);
  assert.equal((await req('/auth/logout',{},changedLogin.cookie,{Origin:'https://other.example'})).status,403);
  assert.equal((await req('/auth/logout',{},changedLogin.cookie)).status,200);
  assert.equal((await req('/profiles',null,changedLogin.cookie)).status,401);
  await stop();await launch();
  assert.equal((await req('/instructor/overview',null,teacher.cookie)).status,401);
  const restored=await req('/auth/login',{name:'Learner One',password:changed,role:'learner'});assert.equal(restored.status,200);
  assert.equal((await req('/sessions/'+round.body.id,null,restored.cookie)).body.id,round.body.id);
  const stored=execFileSync(process.execPath,['--input-type=module','-e',"import {DatabaseSync} from 'node:sqlite';const db=new DatabaseSync(process.env.DB_PATH);console.log(JSON.stringify(db.prepare('SELECT salt,hash FROM accounts').all()));db.close();"],{env,encoding:'utf8'});
  assert.ok(!stored.includes(password));assert.ok(!stored.includes(changed));
}));

test('existing instructor approval and learner profile activation preserve old rounds', {timeout:30000},()=>fixture(async({req,password})=>{
  assert.equal((await req('/auth/status')).body.legacyApprovalRequired,true);
  assert.equal((await req('/auth/setup',fields('Teacher',password,'instructor'))).status,401);
  const teacher=await req('/auth/setup',{...fields('Teacher',password,'instructor'),approvalPassword:password});assert.equal(teacher.status,200);
  const learners=(await req('/instructor/accounts',null,teacher.cookie)).body.learners;
  assert.equal(learners.length,1);assert.equal(learners[0].loginName,null);
  assert.equal((await req('/auth/register',fields('Existing Learner',password))).status,409);
  const payload={...fields('Existing Learner',password),profileId:learners[0].id,currentPassword:password};
  assert.equal((await req('/instructor/accounts/learner',payload)).status,401);
  assert.equal((await req('/instructor/accounts/learner',payload,teacher.cookie)).status,200);
  const learner=await req('/auth/login',{name:'Existing Learner',password,role:'learner'});assert.equal(learner.status,200);
  const profile=await req('/profiles/'+learners[0].id,null,learner.cookie);assert.equal(profile.body.history.length,1);
  assert.equal((await req('/sessions/'+profile.body.history[0].id,null,learner.cookie)).body.total,6);
  const next=password+'reset';
  assert.equal((await req('/instructor/accounts/learner',{...payload,password:next,confirmPassword:next},teacher.cookie)).status,200);
  assert.equal((await req('/profiles',null,learner.cookie)).status,401);
  assert.equal((await req('/auth/login',{name:'Existing Learner',password:next,role:'learner'})).status,200);
},true));

test('registration validation and login rate limits', {timeout:30000},()=>fixture(async({req,password})=>{
  assert.equal((await req('/auth/register',{...fields('Test User',password),confirmPassword:'different'})).status,400);
  assert.equal((await req('/auth/register',fields('Test User','short'))).status,400);
  assert.equal((await req('/auth/register',fields('Test User',password),null,{Origin:'https://other.example'})).status,403);
  for(let i=0;i<13;i++)assert.equal((await req('/auth/login',{name:'Unknown',password:'wrong',role:'learner'})).status,401);
  assert.equal((await req('/auth/login',{name:'Unknown',password:'wrong',role:'learner'})).status,429);
}));


test('instructors self-register without approval, including on an upgraded installation', {timeout:30000},()=>fixture(async({req,password})=>{
  const registered=await req('/auth/register',fields('Self Registered Instructor',password,'instructor'));
  assert.equal(registered.status,200);
  assert.equal(registered.body.account.role,'instructor');
  assert.equal(registered.body.account.profileId,null);
  assert.equal((await req('/instructor/overview',null,registered.cookie)).status,200);
  const second=await req('/auth/register',fields('Another Instructor',password,'instructor'));
  assert.equal(second.status,200);
  assert.equal((await req('/auth/register',fields(' another instructor ',password,'instructor'))).status,409);
  assert.equal((await req('/auth/register',{...fields('Mismatch',password,'instructor'),confirmPassword:'wrong'})).status,400);
  await req('/auth/logout',{},registered.cookie);
  const login=await req('/auth/login',{name:'Self Registered Instructor',password,role:'instructor'});
  assert.equal(login.status,200);
  assert.equal((await req('/instructor/overview',null,login.cookie)).status,200);
  assert.equal((await req('/profiles',null,login.cookie)).body.length,1,'Instructor registration does not create learner records');
},true));
