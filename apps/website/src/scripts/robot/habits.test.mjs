// Run: node --test apps/website/src/scripts/robot/habits.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { HABITS, another, lasts, nextHits, valueAt } from './habits.ts';

test('every habit starts and ends at rest', () => {
  for (const h of HABITS) for (const track of Object.values(h)) { assert.equal(valueAt(track, 0), 0); assert.equal(valueAt(track, lasts(h)), 0); }
});
test('never the same twice in a row', () => { let last = -1; for (let i = 0; i < 500; i++) { const n = another(last, 4); assert(n !== last && n >= 0 && n < 4); last = n; } });
test('the three balls of a shot always hit three different spots', () => {
  for (let k = 0; k < 200; k++) assert.equal(new Set(nextHits().map(([x]) => Math.round(x / 0.6))).size, 3);
});
