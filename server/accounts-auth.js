import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { db, createProfile, getProfile, sessionRow } from './store.js';

db.exec(`CREATE TABLE IF NOT EXISTS accounts (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, name_key TEXT NOT NULL UNIQUE,
 role TEXT NOT NULL CHECK(role IN ('learner','instructor')),
 profile_id TEXT UNIQUE REFERENCES profiles(id), salt TEXT NOT NULL, hash TEXT NOT NULL,
 created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS instructor_credentials (
 id INTEGER PRIMARY KEY CHECK(id=1), salt TEXT NOT NULL, hash TEXT NOT NULL
);`);
const sessions=new Map(), attempts=new Map();
const cookieName='servex_account';
const lifetime=8*60*60*1000;
export const normalizeName=name=>name.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
function fail(message,status=400){const e=new Error(message);e.status=status;throw e;}
function nameValue(value){if(typeof value!=='string'||value.trim().length<2||value.trim().length>60)fail('Name must be 2–60 characters.');return value.normalize('NFKC').trim().replace(/\s+/g,' ');}
function passwordValue(body){if(typeof body.password!=='string'||body.password.length<8||body.password.length>128)fail('Choose a password with 8–128 characters.');if(body.password!==body.confirmPassword)fail('The passwords do not match.');return body.password;}
function hashed(password){const salt=randomBytes(16).toString('hex');return {salt,hash:scryptSync(password,salt,64).toString('hex')};}
const dummy=hashed(randomBytes(20).toString('hex'));
function matches(password,record){if(typeof password!=='string'||password.length>256)return false;const hash=scryptSync(password,(record||dummy).salt,64);return timingSafeEqual(hash,Buffer.from((record||dummy).hash,'hex'))&&Boolean(record);}
function cookie(req){return (req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(cookieName+'='))?.slice(cookieName.length+1);}
function publicAccount(a){return a?{id:a.id,name:a.name,role:a.role,profileId:a.profile_id}:null;}
function instructorExists(){return Boolean(db.prepare("SELECT id FROM accounts WHERE role='instructor' LIMIT 1").get());}
function legacyCredential(){return db.prepare('SELECT salt,hash FROM instructor_credentials WHERE id=1').get();}
function current(req){const key=cookie(req),session=sessions.get(key);if(!session)return null;const a=db.prepare('SELECT * FROM accounts WHERE id=?').get(session.id);if(!a||session.expires<=Date.now()||a.hash!==session.hash){sessions.delete(key);return null;}return a;}
function signIn(req,res,account){for(const [k,v] of sessions)if(v.expires<=Date.now())sessions.delete(k);sessions.delete(cookie(req));const key=randomBytes(32).toString('hex');sessions.set(key,{id:account.id,hash:account.hash,expires:Date.now()+lifetime});res.cookie(cookieName,key,{httpOnly:true,sameSite:'strict',path:'/',maxAge:lifetime});res.clearCookie('servex_instructor',{path:'/'});return {account:publicAccount(account)};}
function limited(req,res,next){const now=Date.now();for(const [k,v]of attempts)if(v.until<=now)attempts.delete(k);const key=req.ip;const a=attempts.get(key)||{count:0,until:now+60000};if(a.count>=15)return res.status(429).json({error:'Too many attempts. Please wait one minute and try again.'});a.count++;attempts.set(key,a);next();}
function createAccount(name,role,password,profileId=null){const key=normalizeName(name);if(db.prepare('SELECT id FROM accounts WHERE name_key=?').get(key))fail('That sign-in name is already used. Choose a different name or sign in.',409);const {salt,hash}=hashed(password);const id=randomUUID();db.prepare('INSERT INTO accounts(id,name,name_key,role,profile_id,salt,hash,created_at) VALUES(?,?,?,?,?,?,?,?)').run(id,name,key,role,profileId,salt,hash,new Date().toISOString());return db.prepare('SELECT * FROM accounts WHERE id=?').get(id);}
function transaction(fn){db.exec('BEGIN IMMEDIATE');try{const out=fn();db.exec('COMMIT');return out;}catch(e){db.exec('ROLLBACK');throw e;}}
export function requireLogin(req,res,next){if(!req.account)return res.status(401).json({error:'Please sign in with your name and password.'});next();}
export function requireInstructor(req,res,next){if(!req.account)return res.status(401).json({error:'Please sign in as an instructor.'});if(req.account.role!=='instructor')return res.status(403).json({error:'Only instructors can access this section.'});next();}
export function requireLearner(req){if(!req.account)fail('Please sign in.',401);if(req.account.role!=='learner')fail('This action is for learners only.',403);}
export function ownProfile(req,id){if(!req.account)fail('Please sign in.',401);if(req.account.role!=='instructor'&&req.account.profile_id!==id)fail('You can only access your own learner profile.',403);}
export function ownSession(req,id){const s=sessionRow(id);ownProfile(req,s.profile_id);if(req.method!=='GET')requireLearner(req);}

export function installAuth(app){
  // Every protected request uses the server-side identity, never a browser-supplied role.
  app.use('/api',(req,res,next)=>{res.set('Cache-Control','no-store');if(req.method!=='GET'){const origin=req.headers.origin;if(req.headers['sec-fetch-site']==='cross-site'||(origin&&origin!==`http://${req.headers.host}`))return res.status(403).json({error:'Request origin is not allowed.'});}req.account=current(req);next();});
  app.get('/api/auth/status',(req,res)=>res.json({account:publicAccount(req.account),setupRequired:!instructorExists(),legacyApprovalRequired:!instructorExists()&&Boolean(legacyCredential())}));
  app.post('/api/auth/register',limited,(req,res)=>{
    const b=req.body||{};if(!['learner','instructor'].includes(b.role))fail('Choose Learner or Instructor.',400);
    const name=nameValue(b.name),password=passwordValue(b);
    if(typeof b.section!=='undefined'&&(typeof b.section!=='string'||b.section.trim().length>45))fail('Section must be at most 45 characters.');
    // Old password-free profiles can only be activated by an instructor.
    if(b.role==='learner'&&db.prepare('SELECT name FROM profiles').all().some(p=>normalizeName(p.name)===normalizeName(name)))fail('This learner name already has a profile. Sign in, or ask your instructor to activate or recover it.',409);
    const account=transaction(()=>{if(b.role==='instructor')return createAccount(name,'instructor',password);const p=createProfile(name,(b.section||'').trim());return createAccount(name,'learner',password,p.id);});
    res.json(signIn(req,res,account));
  });
  app.post('/api/auth/setup',limited,(req,res)=>{
    if(instructorExists())fail('Instructor setup is complete. Use New Instructor? Create an account on the sign-in page.',403);
    const b=req.body||{},name=nameValue(b.name),password=passwordValue(b);
    const legacy=legacyCredential();if(legacy&&!matches(b.approvalPassword,legacy))fail('Enter your existing instructor password to authorize this one-time upgrade.',401);
    const account=transaction(()=>{if(instructorExists())fail('Instructor setup is already complete.',409);const a=createAccount(name,'instructor',password);db.prepare('DELETE FROM instructor_credentials').run();return a;});
    res.json(signIn(req,res,account));
  });
  app.post('/api/auth/login',limited,(req,res)=>{
    const b=req.body||{};if(typeof b.name!=='string'||b.name.length>120)fail('Incorrect name, password, or role.',401);
    const a=db.prepare('SELECT * FROM accounts WHERE name_key=?').get(normalizeName(b.name));
    if(!matches(b.password,a)||!a||a.role!==b.role)fail('Incorrect name, password, or role.',401);
    attempts.delete(req.ip);res.json(signIn(req,res,a));
  });
  app.post('/api/auth/logout',(req,res)=>{sessions.delete(cookie(req));res.clearCookie(cookieName,{httpOnly:true,sameSite:'strict',path:'/'});res.clearCookie('servex_instructor',{path:'/'});res.json({account:null});});
  app.post('/api/auth/password',requireLogin,limited,(req,res)=>{
    const b=req.body||{},password=passwordValue(b);if(!matches(b.currentPassword,req.account))fail('Your current password is incorrect.',400);
    const h=hashed(password);db.prepare('UPDATE accounts SET salt=?,hash=? WHERE id=?').run(h.salt,h.hash,req.account.id);
    res.json(signIn(req,res,{...req.account,...h}));
  });
  app.get('/api/instructor/accounts',requireInstructor,(req,res)=>res.json({learners:db.prepare('SELECT p.id,p.name,p.section,a.name AS loginName FROM profiles p LEFT JOIN accounts a ON a.profile_id=p.id ORDER BY p.name').all()}));
  app.post('/api/instructor/accounts/learner',requireInstructor,(req,res)=>{
    const b=req.body||{},p=getProfile(b.profileId),password=passwordValue(b),name=nameValue(b.name);
    if(!matches(b.currentPassword,req.account))fail('Confirm your instructor password to manage learner access.',400);
    const account=transaction(()=>{
      const a=db.prepare('SELECT * FROM accounts WHERE profile_id=?').get(p.id);
      if(!a)return createAccount(name,'learner',password,p.id);
      if(db.prepare('SELECT id FROM accounts WHERE name_key=? AND id<>?').get(normalizeName(name),a.id))fail('That sign-in name is already used.',409);
      const h=hashed(password);db.prepare('UPDATE accounts SET name=?,name_key=?,salt=?,hash=? WHERE id=?').run(name,normalizeName(name),h.salt,h.hash,a.id);return {...a,name};
    });res.json({account:publicAccount(account)});
  });
  app.post('/api/instructor/accounts/instructor',requireInstructor,(req,res)=>{
    const b=req.body||{},name=nameValue(b.name),password=passwordValue(b);
    if(!matches(b.currentPassword,req.account))fail('Confirm your instructor password to create another instructor.',400);
    res.json({account:publicAccount(createAccount(name,'instructor',password))});
  });
}
