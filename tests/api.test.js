import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import net from 'node:net';

async function freePort(){return new Promise((resolve,reject)=>{const s=net.createServer();s.once('error',reject);s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>resolve(p));});});}
let cookie='';
async function json(url,method='GET',body){const r=await fetch(url,{method,headers:{'Content-Type':'application/json',Cookie:cookie},body:body?JSON.stringify(body):undefined});if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return {code:r.status,value:await r.json()};}

test('API: profile -> session -> ticket decision -> completed round -> instructor analytics', {timeout:20000}, async()=>{
  const dir=mkdtempSync(join(tmpdir(),'servex-test-'));
  const port=await freePort();
  const child=spawn(process.execPath,['server/index.js'],{cwd:process.cwd(),env:{...process.env,PORT:String(port),DB_PATH:join(dir,'test.sqlite')},stdio:'pipe'});
  const base=`http://127.0.0.1:${port}`;
  try{
    let ready=false;
    for(let i=0;i<80;i++){
      if(child.exitCode!==null)break;
      try {const r=await fetch(`${base}/api/health`);if(r.ok){ready=true;break;}}catch{}
      await new Promise(r=>setTimeout(r,100));
    }
    assert.equal(ready,true,'Server started');
    const h=await json(`${base}/api/health`);assert.equal(h.value.database,'SQLite');
    const profile=await json(`${base}/api/auth/register`,'POST',{name:'Demo User',section:'BSIT-3A',role:'learner',password:'Test-only-password-123',confirmPassword:'Test-only-password-123'});
    assert.equal(profile.code,200);
    const id=profile.value.account.profileId;
    const start=await json(`${base}/api/sessions`,'POST',{profileId:id});
    assert.equal(start.value.total,6);
    const sid=start.value.id;
    assert.equal(Object.hasOwn(start.value.tickets[0],'correctMessage'),false);
    const retry=await json(`${base}/api/sessions`,'POST',{profileId:id});assert.equal(retry.value.id,sid);
    const bad=await json(`${base}/api/sessions/${sid}/decisions`,'POST',{ticketId:'INC-1001',impact:'Very',urgency:'High',action:'escalate',messageIndex:0});
    assert.equal(bad.code,400);
    const choices={
      'INC-1001':['High','High','escalate',0],
      'SEC-1002':['Medium','High','escalate',1],
      'INC-1003':['Medium','High','troubleshoot',0],
      'REQ-1004':['Low','High','verify',1],
      'INC-1005':['Medium','Medium','troubleshoot',0],
      'REQ-1006':['Low','Low','fulfill',1]
    };
    for(const [ticketId,[impact,urgency,action,messageIndex]] of Object.entries(choices)){
      const out=await json(`${base}/api/sessions/${sid}/decisions`,'POST',{ticketId,impact,urgency,action,messageIndex});
      assert.equal(out.code,200);assert.equal(out.value.result.score>=85,true);
    }
    const duplicate=await json(`${base}/api/sessions/${sid}/decisions`,'POST',{ticketId:'INC-1001',impact:'High',urgency:'High',action:'escalate',messageIndex:0});
    assert.equal(duplicate.code,409);
    const done=await json(`${base}/api/sessions/${sid}/finish`,'POST',{});
    assert.equal(done.value.status,'finished');assert.equal(done.value.completed,6);
    const instructor=await json(`${base}/api/instructor/overview`);
    assert.equal(instructor.code,403);assert.match(instructor.value.error,/Only instructors/);
    const teacher=await json(`${base}/api/auth/register`,'POST',{name:'Statistics Teacher',role:'instructor',password:'Teacher-test-only-123',confirmPassword:'Teacher-test-only-123'});
    assert.equal(teacher.code,200);
    const report=await json(`${base}/api/instructor/overview`);
    assert.equal(report.value.statistics.class.tickets,6);
    assert.equal(report.value.statistics.class.average,100);
    assert.equal(report.value.statistics.class.passRate,100);
    assert.equal(report.value.statistics.learners[0].weaknesses.length,0);
    assert.equal(report.value.counts.finished,1);
    const home=await fetch(base+'/');assert.equal(home.status,200);assert.match(await home.text(),/SERVE-X/);
  }finally{
    child.kill();rmSync(dir,{recursive:true,force:true,maxRetries:10,retryDelay:100});
  }
});
