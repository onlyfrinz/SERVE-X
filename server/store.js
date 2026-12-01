import { buildStatistics } from './statistics.js';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { originalScenarios, scenarioGroups } from './scenarios.js';
import { drawRound } from './rotation.js';
import { publicTicket, evaluate, grade } from './logic.js';

const defaultPath = resolve(process.cwd(), 'data', 'servex.sqlite');
const path = resolve(process.env.DB_PATH || defaultPath);
mkdirSync(dirname(path), { recursive: true });
export const db = new DatabaseSync(path);
db.exec(`PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS profiles (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, section TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
 id TEXT PRIMARY KEY, profile_id TEXT NOT NULL REFERENCES profiles(id), status TEXT NOT NULL DEFAULT 'active',
 clock INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, finished_at TEXT
);
CREATE TABLE IF NOT EXISTS decisions (
 id TEXT PRIMARY KEY, session_id TEXT NOT NULL REFERENCES sessions(id), ticket_id TEXT NOT NULL,
 impact TEXT NOT NULL, urgency TEXT NOT NULL, action TEXT NOT NULL, message_index INTEGER NOT NULL,
 predicted_priority TEXT NOT NULL, score INTEGER NOT NULL, met_sla INTEGER NOT NULL,
 finished_at INTEGER NOT NULL, feedback TEXT NOT NULL, created_at TEXT NOT NULL,
 UNIQUE(session_id, ticket_id)
);
CREATE INDEX IF NOT EXISTS idx_sessions_profile ON sessions(profile_id);
CREATE INDEX IF NOT EXISTS idx_decisions_session ON decisions(session_id);`);
// Persist full ticket snapshots so old rounds retain their content and answer keys.
db.exec(`CREATE TABLE IF NOT EXISTS session_tickets (
 session_id TEXT PRIMARY KEY REFERENCES sessions(id), tickets TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS scenario_rotation (
 id INTEGER PRIMARY KEY CHECK(id = 1), state TEXT NOT NULL
);`);
db.exec('BEGIN IMMEDIATE');
try {
  const legacy = db.prepare('SELECT id FROM sessions WHERE id NOT IN (SELECT session_id FROM session_tickets)').all();
  const insert = db.prepare('INSERT INTO session_tickets (session_id, tickets) VALUES (?, ?)');
  for (const session of legacy) insert.run(session.id, JSON.stringify(originalScenarios));
  if (!db.prepare('SELECT id FROM scenario_rotation WHERE id = 1').get()) {
    const hasLegacy = db.prepare('SELECT COUNT(*) AS count FROM sessions').get().count > 0;
    const state = scenarioGroups.map(group => ({
      remaining: group.slice(hasLegacy ? 1 : 0).map(s => s.id),
      last: hasLegacy ? group[0].id : null
    }));
    db.prepare('INSERT INTO scenario_rotation (id, state) VALUES (1, ?)').run(JSON.stringify(state));
  }
  db.exec('COMMIT');
} catch (error) { db.exec('ROLLBACK'); throw error; }
function sessionTickets(id) {
  return JSON.parse(db.prepare('SELECT tickets FROM session_tickets WHERE session_id = ?').get(id).tickets);
}
const iso = () => new Date().toISOString();
function notFound(message) { const error = new Error(message); error.status = 404; throw error; }
function conflict(message) { const error = new Error(message); error.status = 409; throw error; }

export function listProfiles() {
  return db.prepare('SELECT * FROM profiles ORDER BY created_at DESC').all();
}
export function createProfile(name, section = '') {
  const p = { id: randomUUID(), name: name.trim(), section: section.trim(), created_at: iso() };
  db.prepare('INSERT INTO profiles (id, name, section, created_at) VALUES (?, ?, ?, ?)')
    .run(p.id, p.name, p.section, p.created_at);
  return p;
}
export function getProfile(id) {
  const p = db.prepare('SELECT * FROM profiles WHERE id = ?').get(id);
  if (!p) notFound('Learner profile was not found.');
  return p;
}
export function sessionRow(id) {
  const row = db.prepare('SELECT * FROM sessions WHERE id = ?').get(id);
  if (!row) notFound('Simulation session was not found.');
  return row;
}
export function historyForProfile(id) {
  getProfile(id);
  return db.prepare(`SELECT s.id, s.created_at, s.finished_at, s.status, s.clock,
    COUNT(d.id) as answered, COALESCE(SUM(d.score),0) as points
    FROM sessions s LEFT JOIN decisions d ON d.session_id=s.id
    WHERE s.profile_id=? GROUP BY s.id ORDER BY s.created_at DESC`).all(id);
}
export function startSession(profileId) {
  getProfile(profileId);
  const existing = db.prepare("SELECT id FROM sessions WHERE profile_id = ? AND status = 'active' ORDER BY created_at DESC LIMIT 1").get(profileId);
  if (existing) return getSession(existing.id);
  const id = randomUUID();
  db.exec('BEGIN IMMEDIATE');
  try {
    const state = JSON.parse(db.prepare('SELECT state FROM scenario_rotation WHERE id = 1').get().state);
    const { tickets, nextState } = drawRound(state);
    db.prepare("INSERT INTO sessions (id, profile_id, status, clock, created_at) VALUES (?, ?, 'active', 0, ?)").run(id, profileId, iso());
    db.prepare('INSERT INTO session_tickets (session_id, tickets) VALUES (?, ?)').run(id, JSON.stringify(tickets));
    db.prepare('UPDATE scenario_rotation SET state = ? WHERE id = 1').run(JSON.stringify(nextState));
    db.exec('COMMIT');
  } catch (error) { db.exec('ROLLBACK'); throw error; }
  return getSession(id);
}
export function getSession(id) {
  const row = sessionRow(id);
  const saved = db.prepare('SELECT * FROM decisions WHERE session_id = ? ORDER BY created_at ASC').all(id);
  const decisionMap = new Map(saved.map(d => [d.ticket_id, {
    impact: d.impact, urgency: d.urgency, action: d.action, messageIndex: d.message_index,
    predictedPriority: d.predicted_priority, score: d.score, metSla: Boolean(d.met_sla),
    finishedAt: d.finished_at, feedback: JSON.parse(d.feedback)
  }]));
  const tickets = sessionTickets(id).map(s => publicTicket(s, decisionMap.get(s.id), row.clock));
  const score = saved.reduce((sum, d) => sum + d.score, 0);
  const max = saved.length * 100;
  return { ...row, tickets, completed: saved.length, total: tickets.length,
    score, maxScore: max, percentage: max ? Math.round(score/max*100) : 0,
    possibleScore: tickets.length * 100,
    grade: grade(score, max), slaMet: saved.filter(d => d.met_sla).length,
    resolved: saved.map(d => ({ id: d.ticket_id, score: d.score, finishedAt: d.finished_at }))
  };
}
export function saveDecision(sessionId, input) {
  const session = sessionRow(sessionId);
  if (session.status !== 'active') conflict('This simulation has already ended.');
  const ticket = sessionTickets(sessionId).find(s => s.id === input.ticketId);
  if (!ticket) notFound('Ticket was not found.');
  if (db.prepare('SELECT id FROM decisions WHERE session_id = ? AND ticket_id = ?').get(sessionId, ticket.id)) conflict('This ticket has already been assessed.');
  const result = evaluate(ticket, input, session.clock);
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(`INSERT INTO decisions
      (id, session_id, ticket_id, impact, urgency, action, message_index, predicted_priority, score, met_sla, finished_at, feedback, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
      randomUUID(), sessionId, ticket.id, input.impact, input.urgency, input.action,
      Number(input.messageIndex), result.predictedPriority, result.score, result.metSla ? 1 : 0,
      result.finishedAt, JSON.stringify(result.feedback), iso()
    );
    db.prepare('UPDATE sessions SET clock = ? WHERE id = ?').run(result.finishedAt, sessionId);
    db.exec('COMMIT');
  } catch (err) { db.exec('ROLLBACK'); throw err; }
  return { result, session: getSession(sessionId) };
}
export function advanceClock(sessionId, minutes) {
  const session = sessionRow(sessionId);
  if (session.status !== 'active') conflict('This simulation has already ended.');
  db.prepare('UPDATE sessions SET clock = clock + ? WHERE id = ?').run(minutes, sessionId);
  return getSession(sessionId);
}
export function finishSession(sessionId) {
  const s = getSession(sessionId);
  if (s.status === 'finished') return s;
  if (s.completed < s.total) conflict('Complete every ticket before finishing the simulation.');
  db.prepare("UPDATE sessions SET status = 'finished', finished_at = ? WHERE id = ?").run(iso(), sessionId);
  return getSession(sessionId);
}
export function instructorOverview() {
  const learners = db.prepare(`SELECT p.id, p.name, p.section, COUNT(DISTINCT s.id) AS sessions,
    COUNT(DISTINCT CASE WHEN s.status = 'finished' THEN s.id END) AS finished,
    COALESCE(MAX(CASE WHEN s.status = 'finished' THEN
      (SELECT ROUND(100.0 * SUM(d.score) / (COUNT(d.id) * 100),0) FROM decisions d WHERE d.session_id=s.id)
    END), 0) AS best_percentage
    FROM profiles p LEFT JOIN sessions s ON s.profile_id=p.id
    GROUP BY p.id ORDER BY best_percentage DESC, p.name ASC`).all();
  const sessions = db.prepare(`SELECT s.id, p.name, p.section, s.status, s.created_at, s.finished_at,
      s.clock, COUNT(d.id) AS answered, COALESCE(SUM(d.score),0) AS points,
      CASE WHEN COUNT(d.id)>0 THEN ROUND(100.0*SUM(d.score)/(COUNT(d.id)*100),0) ELSE 0 END AS percentage
      FROM sessions s JOIN profiles p ON p.id=s.profile_id
      LEFT JOIN decisions d ON d.session_id=s.id
      GROUP BY s.id ORDER BY s.created_at DESC LIMIT 100`).all();
  const allSessions=db.prepare('SELECT s.*, t.tickets FROM sessions s LEFT JOIN session_tickets t ON t.session_id=s.id').all();
  const decisions=db.prepare("SELECT d.* FROM decisions d JOIN sessions s ON s.id=d.session_id WHERE s.status='finished'").all();
  const statistics=buildStatistics(learners,allSessions,decisions);
  return { learners, sessions, statistics, counts: {
    learners: learners.length,
    simulations: allSessions.length,
    finished: allSessions.filter(s=>s.status==='finished').length,
    average: statistics.class.average
  }};
}
