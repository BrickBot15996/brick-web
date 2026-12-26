// Turns the field's Onshape exports ("Field tiles.gltf" and "Field perimeter.gltf" in assets/cad/) into what the home hero loads:
//   node apps/website/scripts/field-model.mjs
// Output: public/robot/field.bin. The field never turns, so only what the camera's one viewpoint shows is kept: run this again after moving the
// camera or the field (rig.ts). `--keep-hidden <folder>` writes the complete field there instead, for comparison.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { MeshoptSimplifier } from 'meshoptimizer';
import { H, W, look, open, pick, save, shaded, walk } from './cad.mjs';
import { ANGLE_LIT, FIELD_TURN, FLOOR, SHIFT, TARGET, eyeAt } from '../src/scripts/robot/rig.ts';

const cad = new URL('../../../assets/cad/', import.meta.url), keep = process.argv.indexOf('--keep-hidden');
const out = keep > 0 ? pathToFileURL(`${process.argv[keep + 1]}/`) : new URL('../public/robot/', import.meta.url);
mkdirSync(out, { recursive: true });

// ── Both exports, moved so the field's centre is under the robot and the tiles' top is the floor ──
const TILE = 0.015, parts = [];
for (const [file, tiles] of [['Field tiles.gltf', true], ['Field perimeter.gltf', false]]) {
  const { g, meshOf } = open(new URL(file, cad)), found = [], lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  walk(g, meshOf, (path, _, list, l, h) => {
    if (/Quick Release Pin/.test(path.at(-1))) return; // the pins that join the panels: most of the export's triangles
    for (let r = 0; r < 3; r++) { lo[r] = Math.min(lo[r], l[r]); hi[r] = Math.max(hi[r], h[r]); }
    for (const p of list) found.push({ ...p, material: tiles ? 'tile' : /Glass/.test(path.at(-1)) ? 'poly' : /pop rivet|hinge/i.test(path.at(-1)) ? 'steel' : 'rail' });
  });
  const by = [-(lo[0] + hi[0]) / 2, FLOOR - TILE - lo[1], -(lo[2] + hi[2]) / 2];
  for (const p of found) { for (let k = 0; k < p.world.length; k++) p.world[k] += by[k % 3]; parts.push(p); }
}
assert.equal(parts.filter((p) => p.material === 'tile').length, 36); assert.equal(parts.filter((p) => p.material === 'poly').length, 12);

// ── What the camera sees, in the field's own frame ──
const toField = ([x, y, z]) => { const c = Math.cos(FIELD_TURN), s = Math.sin(FIELD_TURN); return [x * c - z * s, y, x * s + z * c]; };
/** Camera distances: 1.72 on wide screens, 2.55 to about 5 on narrow ones, the narrower the further (see place() in scene.ts). */
const EYES = [1.72, 2.55, 2.9, 3.5, 4.2, 5].map((d) => toField(eyeAt(ANGLE_LIT, d)));

/** Only a tile's top face, with its outline bevelled so the jigsaw seams show like they do on the foam. */
function bevelled(pos, idx, wide = 0.0014, deep = 0.0022) {
  let y = -Infinity; for (let k = 1; k < pos.length; k += 3) y = Math.max(y, pos[k]);
  const top = [], edges = new Map(), at = [...pos], o = [], push = new Map();
  for (let k = 0; k < idx.length; k += 3) if ([0, 1, 2].every((c) => pos[idx[k + c] * 3 + 1] > y - 1e-4)) top.push(idx[k], idx[k + 1], idx[k + 2]);
  for (let k = 0; k < top.length; k += 3) for (let c = 0; c < 3; c++) { const a = top[k + c], b = top[k + (c + 1) % 3]; if (!edges.delete(`${b},${a}`)) edges.set(`${a},${b}`, [a, b]); }
  for (const [a, b] of edges.values()) { // the tile is on the left of each outline edge, seen from above
    const dx = pos[b * 3] - pos[a * 3], dz = pos[b * 3 + 2] - pos[a * 3 + 2], L = Math.hypot(dx, dz);
    for (const v of [a, b]) { const n = push.get(v) ?? [0, 0]; n[0] += dz / L; n[1] -= dx / L; push.set(v, n); }
  }
  assert(push.size > 100);
  for (const [v, [x, z]] of push) { const L = Math.max(0.6, Math.hypot(x, z) ** 2 / 2); at[v * 3] += (x / L) * wide; at[v * 3 + 2] += (z / L) * wide; }
  const low = new Map(), under = (v) => { if (!low.has(v)) { low.set(v, at.length / 3); at.push(pos[v * 3], y - deep, pos[v * 3 + 2]); } return low.get(v); };
  for (const [a, b] of edges.values()) o.push(b, a, under(a), b, under(a), under(b));
  return { pos: new Float32Array(at), idx: new Uint32Array([...top, ...o]), groove: top.length / 3 };
}

const simplified = new Map(), list = []; let first = 0, all = 0;
for (const p of parts) {
  if (!simplified.has(p.idx)) simplified.set(p.idx, MeshoptSimplifier.simplify(p.idx, p.pos, 3, 0, p.material === 'tile' ? 0.0002 : 0.0004, ['ErrorAbsolute', 'Prune'])[0]);
  let idx = simplified.get(p.idx), groove = Infinity; if (!idx.length) continue;
  if (p.material === 'tile') ({ pos: p.world, idx, groove } = bevelled(p.world, idx));
  list.push({ p, idx, pos: p.world, first, groove }); first += idx.length / 3; all += p.idx.length / 3;
}
const seen = new Uint8Array(first);
if (keep > 0) seen.fill(1);
else for (const [i, eye] of EYES.entries()) {
  const still = () => (p, k, o) => { o[0] = p[k]; o[1] = p[k + 1]; o[2] = p[k + 2]; }, target = toField(TARGET), px = (0.0004 * Math.hypot(...eye.map((x, r) => x - target[r]))) / 1.72;
  // wide screens show up to 48° to the left of the robot (32:9), so that view is taken in strips
  const strips = i ? [[W / 2, H * (0.5 - SHIFT.narrow)]] : [-0.4, 0.55, 1.5, 2.4].map((x) => [W * x, H * (0.5 - SHIFT.wide)]);
  for (const [cx, cy] of strips) for (const glass of [false, true]) look(list.filter((it) => (it.p.material === 'poly') === glass), seen, eye, target, still, px, cx, cy);
}

const groups = new Map(); let tris = 0;
for (const { p, idx, first, groove } of list) {
  // walls between a phone's camera and the robot are left out: they would be in the way
  const mid = [0, 2].map((r) => { let a = Infinity, b = -Infinity; for (let k = r; k < p.world.length; k += 3) { a = Math.min(a, p.world[k]); b = Math.max(b, p.world[k]); } return (a + b) / 2; });
  const far = EYES.at(-1), outer = Math.abs(mid[0]) > Math.abs(mid[1]) ? 0 : 1;
  if (keep < 0 && p.material !== 'tile' && Math.sign(mid[outer]) === Math.sign(far[outer * 2]) && Math.abs(far[outer * 2]) > 1.75) continue;
  const { P, N } = shaded(p.world, idx);
  for (const [material, from, to] of [[p.material, 0, Math.min(groove, idx.length / 3)], ['seam', groove, idx.length / 3]]) {
    const use = []; for (let t = from; t < to; t++) if (seen[first + t]) use.push(t);
    if (!use.length) continue;
    tris += use.length; const key = `field|${material}`;
    if (!groups.has(key)) groups.set(key, []); groups.get(key).push({ P: pick(P, use), N: pick(N, use) });
  }
}
await save(new URL('field.bin', out), groups, `${tris} of ${all} triangles`);
