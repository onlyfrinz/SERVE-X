import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { scenarioGroups, scenarios, playbook } from '../server/scenarios.js';
import { calculatePriority } from '../server/logic.js';
import { drawRound } from '../server/rotation.js';

test('36 coherent scenarios and actionable knowledge-base entries', () => {
  assert.equal(scenarios.length, 36);
  assert.equal(new Set(scenarios.map(s => s.id)).size, 36);
  assert.equal(new Set(scenarios.map(s => s.description)).size, 36);
  for (const group of scenarioGroups) {
    assert.equal(group.length, 6);
    for (const s of group) {
      assert.equal(s.priority, calculatePriority(s.impact, s.urgency));
      assert.equal(s.communications.length, 3);
      assert.ok(s.communications[s.correctMessage]);
      assert.ok(s.guidance && s.rationale);
    }
  }
  assert.equal(playbook.length, 14);
  for (const article of playbook) assert.ok(article.action && article.response);
});

test('shuffle bags cover every variant each cycle and avoid boundary repeats', () => {
  for (const pick of [() => 0, max => max - 1]) {
    let state = scenarioGroups.map(group => ({ remaining: group.map(s => s.id), last: null }));
    let previous;
    for (let cycle = 0; cycle < 4; cycle++) {
      const seen = scenarioGroups.map(() => new Set());
      for (let round = 0; round < 6; round++) {
        const out = drawRound(state, pick);
        out.tickets.forEach((s, i) => {
          assert.equal(seen[i].has(s.id), false);
          if (previous) assert.notEqual(s.id, previous[i].id);
          seen[i].add(s.id);
        });
        previous = out.tickets;
        state = out.nextState;
      }
      seen.forEach(set => assert.equal(set.size, 6));
    }
  }
});

test('shared rotation, saved sessions, grading, membership, and restart persistence', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'servex-rotation-'));
  process.env.DB_PATH = join(dir, 'test.sqlite');
  const store = await import('../server/store.js');
  try {
    let first;
    let previous;
    const profiles = [store.createProfile('Learner One'), store.createProfile('Learner Two')];
    for (let cycle = 0; cycle < 3; cycle++) {
      const seen = new Set();
      for (let round = 0; round < 6; round++) {
        const profile = profiles[round % 2];
        const session = store.startSession(profile.id);
        first ??= session;
        assert.equal(session.total, 6);
        assert.equal(session.possibleScore, 600);
        assert.equal(new Set(session.tickets.map(t => t.category)).size, 6);
        assert.deepEqual(store.startSession(profile.id), session);
        assert.throws(() => store.finishSession(session.id), /Complete every ticket/);
        const foreign = scenarios.find(s => !session.tickets.some(t => t.id === s.id));
        assert.throws(() => store.saveDecision(session.id, { ticketId: foreign.id }), /not found/);
        for (const ticket of session.tickets) {
          assert.equal(seen.has(ticket.id), false);
          seen.add(ticket.id);
          if (previous) assert.ok(!previous.tickets.some(t => t.id === ticket.id));
          for (const key of ['impact', 'urgency', 'action', 'correctMessage', 'rationale', 'guidance']) {
            assert.equal(Object.hasOwn(ticket, key), false);
          }
          const s = scenarios.find(s => s.id === ticket.id);
          const input = { ticketId: s.id, impact: s.impact, urgency: s.urgency, action: s.action, messageIndex: s.correctMessage };
          const result = store.saveDecision(session.id, input);
          assert.equal(result.result.score, 100);
          assert.throws(() => store.saveDecision(session.id, input), /already been assessed/);
        }
        const done = store.finishSession(session.id);
        assert.equal(done.score, 600);
        assert.equal(done.completed, 6);
        assert.deepEqual(store.finishSession(session.id), done);
        previous = session;
      }
      assert.equal(seen.size, 36);
    }
    const active = store.startSession(profiles[0].id);
    const stateBefore = store.db.prepare('SELECT state FROM scenario_rotation').get().state;
    store.db.close();
    const output = execFileSync(process.execPath, ['--input-type=module', '-e', `
      import {getSession, startSession, db} from './server/store.js';
      const active = startSession(${JSON.stringify(profiles[0].id)});
      console.log(JSON.stringify({active, first:getSession(${JSON.stringify(first.id)}), state:db.prepare('SELECT state FROM scenario_rotation').get().state}));
      db.close();
    `], { encoding: 'utf8', env: process.env });
    const restored = JSON.parse(output);
    assert.deepEqual(restored.active, active);
    assert.deepEqual(restored.first.tickets.map(t => t.id), first.tickets.map(t => t.id));
    assert.equal(restored.first.score, 600);
    assert.equal(restored.state, stateBefore);
  } finally {
    try { store.db.close(); } catch {}
    delete process.env.DB_PATH;
    rmSync(dir, { recursive: true, force: true });
  }
});

test('legacy rounds retain originals and new learners get the next variants', () => {
  const dir = mkdtempSync(join(tmpdir(), 'servex-migration-'));
  try {
    const output = execFileSync(process.execPath, ['--input-type=module', '-e', `
      import {DatabaseSync} from 'node:sqlite';
      const old = new DatabaseSync(process.env.DB_PATH);
      old.exec("CREATE TABLE profiles(id TEXT PRIMARY KEY,name TEXT NOT NULL,section TEXT NOT NULL DEFAULT '',created_at TEXT NOT NULL); CREATE TABLE sessions(id TEXT PRIMARY KEY,profile_id TEXT NOT NULL REFERENCES profiles(id),status TEXT NOT NULL DEFAULT 'active',clock INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL,finished_at TEXT); INSERT INTO profiles VALUES('legacy-user','Existing Learner','','2026-01-01'); INSERT INTO sessions VALUES('legacy-session','legacy-user','active',0,'2026-01-01',NULL);");
      old.close();
      const {getSession,createProfile,startSession,db} = await import('./server/store.js');
      const legacy=getSession('legacy-session');
      const next=startSession(createProfile('New Learner').id);
      console.log(JSON.stringify({legacy,next}));
      db.close();
    `], { encoding: 'utf8', env: { ...process.env, DB_PATH: join(dir, 'old.sqlite') } });
    const { legacy, next } = JSON.parse(output);
    assert.deepEqual(legacy.tickets.map(t => t.id), scenarioGroups.map(g => g[0].id));
    assert.deepEqual(next.tickets.map(t => t.id), scenarioGroups.map(g => g[1].id));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
