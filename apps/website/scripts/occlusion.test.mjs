// node --test apps/website/scripts/occlusion.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shade, shadows } from './occlusion.mjs';

/** A level square, `y` high, around the turret's axis or away from it. */
const plate = (mover, y, half, x = 0, material = 'aluminium') => ({ p: { mover, material, world: new Float32Array([x - half, y, -half, x + half, y, -half, x + half, y, half, x - half, y, half]) }, idx: [0, 2, 1, 0, 3, 2] });
const near = (a, b) => assert(Math.abs(a - b) < 0.03, `${a} is not ${b}`);

test('a point is shut in by what is close above it, and by nothing else', () => {
  const at = (y, material) => shadows([plate('chassis', y, 1, 0, material)], 256)('chassis', [0, 0, 0], [0, 1, 0]);
  near(at(0.5), 0); near(at(-0.02), 0); near(at(0.02, 'poly'), 0);
  assert(at(0.005) > at(0.03) && at(0.03) > at(0.08) && at(0.005) > 0.8);
});
test('the turret shades the chassis the same whichever way it points', () => {
  const blocked = shadows([plate('turret', 0.02, 0.05, 0.1), plate('chassis', -1, 0.1)], 512), side = (x, z) => blocked('chassis', [x, 0, z - 0.021], [0, 1, 0]);
  assert(side(0.1, 0) > 0.05); near(side(0.1, 0), side(-0.1, 0)); near(side(0.1, 0), side(0, 0.1));
});
test('splitting triangles keeps their area', () => {
  const blocked = shadows([plate('chassis', 0.01, 0.03)], 64), P = new Float32Array([-0.2, 0, -0.2, -0.2, 0, 0.2, 0.2, 0, 0.2]), N = new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]);
  const [o] = shade([{ P, N }], 'chassis', blocked, 0.005); let area = 0;
  for (let i = 0; i < o.P.length; i += 9) area += ((o.P[i + 5] - o.P[i + 2]) * (o.P[i + 6] - o.P[i]) - (o.P[i + 3] - o.P[i]) * (o.P[i + 8] - o.P[i + 2])) / 2;
  assert(o.P.length > P.length); assert.equal(o.A.length, o.P.length / 3); near(area / 0.08, 1);
});
