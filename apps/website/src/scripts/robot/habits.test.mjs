// Run: node --test apps/website/src/scripts/robot/habits.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { HABITS, another, createShots, lasts, valueAt } from './habits.ts';

test('every habit starts and ends at rest', () => {
  for (const h of HABITS) for (const track of Object.values(h)) { assert.equal(valueAt(track, 0), 0); assert.equal(valueAt(track, lasts(h)), 0); }
});
test('never the same twice in a row', () => { let last = -1; for (let i = 0; i < 500; i++) { const n = another(last, 4); assert(n !== last && n >= 0 && n < 4); last = n; } });
test('every shot lets the balls out in order, none before it has come all the way', () => {
  const ways = [0.1, 0.23, 0.36], next = createShots(ways, 0.2);
  for (let k = 0; k < 200; k++) {
    const { feed, leaves, end, hits } = next();
    assert(leaves[0] < leaves[1] && leaves[1] < leaves[2] && leaves[2] <= end + 1e-9);
    leaves.forEach((t, i) => assert(Math.abs(feed(t) - ways[i]) < 1e-6));
    assert.equal(new Set(hits.map(([x]) => Math.round(x / 0.6))).size, 3);
  }
});
