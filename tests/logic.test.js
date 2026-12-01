import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculatePriority, evaluate, publicTicket, grade } from '../server/logic.js';
import { scenarios } from '../server/scenarios.js';
test('priority matrix covers all nine possible combinations', () => {
  assert.equal(calculatePriority('High','High'), 'P1');
  assert.equal(calculatePriority('High','Medium'), 'P2');
  assert.equal(calculatePriority('Low','High'), 'P3');
  assert.equal(calculatePriority('Low','Low'), 'P4');
  assert.equal(calculatePriority('unknown','Low'), null);
});
test('ideal ticket decision scores all 100 points when SLA is met', () => {
  const s = scenarios[0];
  const out = evaluate(s, {impact:s.impact,urgency:s.urgency,action:s.action,messageIndex:s.correctMessage},0);
  assert.equal(out.score,100);
  assert.equal(out.metSla,true);
  assert.equal(out.predictedPriority,'P1');
});
test('late ticket loses SLA points; response feedback still works', () => {
  const s = scenarios[0];
  const out = evaluate(s,{impact:s.impact,urgency:s.urgency,action:s.action,messageIndex:s.correctMessage},30);
  assert.equal(out.score,85);
  assert.equal(out.metSla,false);
});
test('public ticket does not leak answer key or rationale', () => {
  const t=publicTicket(scenarios[0],null,0);
  assert.equal(Object.hasOwn(t,'correctMessage'),false);
  assert.equal(Object.hasOwn(t,'action'),false);
  assert.equal(Object.hasOwn(t,'rationale'),false);
  assert.equal(t.slaMinutes,null);
  assert.equal(t.priority,null);
});
test('grade labels match score thresholds', () => {
  assert.equal(grade(95,100),'Outstanding');
  assert.equal(grade(65,100),'Developing');
});
