import { installAuth, requireInstructor, requireLogin, requireLearner, ownProfile, ownSession } from './accounts-auth.js';
import express from 'express';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { scenarios, actions, playbook, TICKETS_PER_SESSION } from './scenarios.js';
import { PRIORITY_SLA, IMPACTS, URGENCIES } from './logic.js';
import {
  listProfiles, createProfile, getProfile, historyForProfile, startSession, getSession,
  saveDecision, advanceClock, finishSession, instructorOverview
} from './store.js';

const app = express();
const base = join(dirname(fileURLToPath(import.meta.url)), '..');
app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));
installAuth(app);
app.use('/api/profiles', requireLogin);
app.use('/api/sessions', requireLogin);
app.use('/api/sessions/:sessionId', (req,res,next)=>{try{ownSession(req,req.params.sessionId);next();}catch(e){next(e);}});
app.use('/api/instructor', (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); }, requireInstructor);
app.use(express.static(join(base, 'public'), { extensions: ['html'] }));
const wrap = fn => (req, res, next) => { try { res.json(fn(req, res)); } catch (err) { next(err); } };
function fail(message, status = 400) { const e = new Error(message); e.status = status; throw e; }
function str(value, min, max, name) {
  if (typeof value !== 'string' || value.trim().length < min || value.trim().length > max) fail(`${name} must be ${min}–${max} characters.`);
  return value.trim();
}
app.get('/api/health', wrap(() => ({ status: 'ok', app: 'SERVE-X', database: 'SQLite', timestamp: new Date().toISOString() })));
app.get('/api/config', wrap(() => ({ title: 'SERVE-X', totalTickets: TICKETS_PER_SESSION, priorities: PRIORITY_SLA,
  actions, impacts: IMPACTS, urgencies: URGENCIES })));
app.get('/api/playbook', wrap(() => playbook));
app.get('/api/profiles', wrap(req => req.account.role==='instructor'?listProfiles():[getProfile(req.account.profile_id)]));
app.post('/api/profiles', wrap(() => fail('Use the learner registration form to create an account.',405)));
app.get('/api/profiles/:id', wrap(req => { ownProfile(req,req.params.id); return { profile: getProfile(req.params.id), history: historyForProfile(req.params.id) }; }));
app.post('/api/sessions', wrap(req => { requireLearner(req); if(req.body?.profileId && req.body.profileId!==req.account.profile_id) fail('You can only start your own simulation.',403); return startSession(req.account.profile_id); }));
app.get('/api/sessions/:id', wrap(req => getSession(req.params.id)));
app.post('/api/sessions/:id/decisions', wrap(req => {
  const b = req.body || {};
  const ticketId = str(b.ticketId, 5, 20, 'Ticket ID');
  if (!scenarios.find(s => s.id === ticketId)) fail('Unknown ticket ID.');
  if (!IMPACTS.includes(b.impact) || !URGENCIES.includes(b.urgency)) fail('Select a valid impact and urgency.');
  if (!actions.some(a => a.id === b.action)) fail('Select a valid action.');
  if (!Number.isInteger(b.messageIndex) || b.messageIndex < 0 || b.messageIndex > 2) fail('Select a valid user communication.');
  return saveDecision(req.params.id, { ticketId, impact: b.impact, urgency: b.urgency, action: b.action, messageIndex: b.messageIndex });
}));
app.post('/api/sessions/:id/advance', wrap(req => {
  if (req.body?.minutes !== 10) fail('The available fast-forward step is 10 minutes.');
  return advanceClock(req.params.id, 10);
}));
app.post('/api/sessions/:id/finish', wrap(req => finishSession(req.params.id)));
app.get('/api/instructor/overview', wrap(() => instructorOverview()));
app.get('/', (req, res) => res.sendFile(join(base, 'public', 'index.html')));
app.use((req, res) => res.status(404).json({ error: 'This API endpoint or page does not exist.' }));
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON request.' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request body is too large.' });
  if (err.status >= 400 && err.status < 500) return res.status(err.status).json({ error: err.message });
  console.error('Request error:', err);
  res.status(500).json({ error: 'Unexpected server error. Please try again or check the terminal.' });
});
const rawPort = Number(process.env.PORT || 3000);
if (!Number.isInteger(rawPort) || rawPort < 1 || rawPort > 65535) throw new Error('PORT must be 1–65535');
const server = app.listen(rawPort, '127.0.0.1', () => {
  console.log(`\n  SERVE-X is running at http://localhost:${rawPort}`);
  console.log('  Press Ctrl+C to stop the server.\n');
});
export { app, server };
