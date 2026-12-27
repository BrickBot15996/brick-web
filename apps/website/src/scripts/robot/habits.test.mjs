// Run: node --test apps/website/src/scripts/robot/habits.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { HABITS, another, createFollow, lasts, nextHits, valueAt, wobble } from './habits.ts';

test('every habit starts and ends at rest', () => {
  for (const h of HABITS) for (const track of Object.values(h)) { assert.equal(valueAt(track, 0), 0); assert.equal(valueAt(track, lasts(h)), 0); }
});
test('the turret wobbles by about 2° when it stops, and has settled when the habit ends', () => {
  const track = HABITS.find((h) => h.glance).glance; let most = 0;
  for (let t = 0; t < lasts({ glance: track }); t += 0.005) most = Math.max(most, Math.abs(wobble(track, t)));
  assert(most > 1.7 && most < 2.3, `${most}°`); assert(Math.abs(wobble(track, lasts({ glance: track }))) < 0.1);
});
test('the turret follows the mouse with a small overshoot, settles, and is back to shoot within half a second', () => {
  const f = createFollow(); let most = 0, t = 0;
  for (let i = 0; i < 120; i++) { f.step(3, 1 / 60); most = Math.max(most, f.at); }
  assert(most > 16 && most < 18, `${most}°`); assert.equal(f.at, 15); assert.equal(f.step(3, 1 / 60), false);
  for (; !f.centred; t += 1 / 60) f.step(0, 1 / 60);
  assert(t < 0.5, `${t} s`);
});
test('never the same twice in a row', () => { let last = -1; for (let i = 0; i < 500; i++) { const n = another(last, 4); assert(n !== last && n >= 0 && n < 4); last = n; } });
test('the three balls of a shot always hit three different spots', () => {
  for (let k = 0; k < 200; k++) assert.equal(new Set(nextHits().map(([x]) => Math.round(x / 0.6))).size, 3);
});
