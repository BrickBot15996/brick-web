// Run: node --test apps/website/src/scripts/robot/spin.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { ANGLE_MAX, ANGLE_MIN } from './rig.ts';
import { createSpin } from './spin.ts';

test('however it is flicked, the robot moves smoothly and rests where the turret faces the viewer', () => {
  const dt = 1 / 60;
  for (let start = -220; start < ANGLE_MAX; start += 7) for (const by of [0, 1, 4, 20, 40, 90, 175]) for (const dir of [1, -1]) for (const frames of [3, 6, 12]) {
    const s = createSpin(start, false), name = `from ${start}, ${dir * by}° in ${frames} frames`;
    const tick = () => {
      const was = s.angle; s.step(dt);
      const moved = Math.abs(((s.angle - was + 540) % 360) - 180);
      assert(moved <= 600 * dt + 1e-6, `${name}: jumped ${moved}°`);
      assert(s.turret >= ANGLE_MIN - 15 && s.turret <= ANGLE_MAX + 15, `${name}: turret past its limit`);
    };
    s.drag(0);
    for (let i = 0; i < frames; i++) { s.drag((dir * by) / frames); tick(); }
    s.drop();
    for (let i = 0; i < 600; i++) tick();
    assert(s.speed === 0 && s.facing && s.angle >= ANGLE_MIN && s.angle <= ANGLE_MAX, `${name}: rests at ${s.angle}`);
  }
});

test('scrolling takes over from a dying spin at once, without a jolt', () => {
  const dt = 1 / 60, s = createSpin(0, false);
  s.drag(0); s.drag(-40); s.step(dt); s.step(dt); s.drop();
  for (let i = 0; i < 60; i++) s.step(dt);
  const before = s.angle; s.step(dt); const pace = s.angle - before;
  s.scroll(-1e-6); let was = s.angle; s.step(dt);
  assert(Math.abs(s.angle - was - pace) < 0.2, 'jolt');
  was = s.angle; s.scroll(-50);
  for (let i = 0; i < 30; i++) s.step(dt);
  assert(s.angle < was - 45, `only turned ${was - s.angle}° in half a second`);
});
