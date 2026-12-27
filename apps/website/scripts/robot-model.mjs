// Turns the Onshape export (assets/cad/Robot.gltf, ~470 MB, not in git: it is on the team's Google Drive) and assets/robot-decals/ into what the home hero loads:
//   node apps/website/scripts/robot-model.mjs
// Output: public/robot/{robot,ball}{,-lite}.bin (gzipped .glb; the ball has its own file because the page shows it before the robot is there), the robot's shadow on the floor (ground.webp) and decal-*.webp. Each mesh is named "<mover>|<material>".
// Triangles no visitor can ever see are left out. To check that, `--keep-hidden <folder>` writes complete models there instead.
import { mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { Worker, isMainThread } from 'node:worker_threads';
import { ground, shade, shadows } from './occlusion.mjs';
import { look, open, pick, save, shaded, walk } from './cad.mjs';
import { SHAFTS, WHEELS, TURRET, FLYWHEEL, FLYWHEEL_AXIS, GROUND, CAD_HEADING, ANGLE_MIN, ANGLE_MAX, TARGET, intakeTilt, KEY_LIGHT, eyeAt, headingAt, lightTurn } from '../src/scripts/robot/rig.ts';

const assets = new URL('../../../assets/', import.meta.url);
const keep = process.argv.indexOf('--keep-hidden');
const out = keep > 0 ? pathToFileURL(`${process.argv[keep + 1]}/`) : new URL('../public/robot/', import.meta.url);
mkdirSync(out, { recursive: true });

const { g, meshOf } = open(new URL('cad/Robot.gltf', assets));
// Side plates redrawn since the robot was exported, in the same coordinates: they take the place of the ones in Robot.gltf.
const plates = new Map(['Part 61', 'Part 62'].map((name) => [g.nodes.find((n) => n.name === name).mesh, open(new URL(`cad/${name}.gltf`, assets)).meshOf(0)]));
const partsOf = (i) => plates.get(i)?.map((p) => ({ ...p, mat: meshOf(i)[0].mat })) ?? meshOf(i);
const rgb = g.materials.map((m) => (m.pbrMetallicRoughness?.baseColorFactor ?? [1, 1, 1, 1]).map((c) => Math.round(c * 255)));

// ── What each part is made of and which mechanism it moves with ──
const DECALS = ['Part 28', 'Part 32', 'Part 34', 'Part 61', 'Part 62'];
function materialOf(path, p) {
  const name = path.at(-1), [r, gg, b, a] = rgb[p.mat], all = path.join('/');
  const spread = Math.max(r, gg, b) - Math.min(r, gg, b);
  if (name === 'Part 27' && path[0].startsWith('Drivetrain')) return 'carbon-tube'; // the bar high up between the inner plates
  if (name === 'Part 35' || name === 'Part 41') return 'printed'; // as thin as the carbon plates, but 3D printed
  if (a < 255) return DECALS.includes(name) ? `poly-${name.slice(5)}` : 'poly';
  if (name.includes('Artifact')) return 'ball-purple';
  if (r === 178 && gg === 110) return 'silicone';
  if (all.includes('Rhino')) return name.startsWith('3614') && r < 90 ? 'rubber' : r === 127 ? 'steel' : spread > 40 ? hex(r, gg, b) : r < 90 ? 'printed' : 'aluminium';
  if (r < 90 && spread < 12 && (/Mecanum/.test(all) && /Roller$/.test(name) || /Gecko/.test(name) || /^Belt/.test(name))) return 'rubber';
  if (/spring|race|bearing|screw|washer|nut|pin|clip|collar|M4 x|LUOSI/i.test(name) && spread < 30 && r > 90) return 'steel';
  if (spread > 40 || r > 215) return hex(r, gg, b);
  if (r > 90) return 'aluminium';
  return p.plate > 1.5 && p.plate < 4.3 ? 'carbon' : 'printed';
}
const hex = (...c) => `plastic-${c.map((x) => x.toString(16).padStart(2, '0')).join('')}`;

let ball = 0;
function moverOf(path, node, lo, hi) {
  if (path[0].includes('Artifact')) return ball++ ? null : 'ball'; // three times the same mesh: the scene copies it
  if (path[0].startsWith('X-contact')) {
    if (path[1]?.startsWith('Rhino Flywheel')) return 'flywheel';
    return path.at(-1) === 'Part 15' || node === 62 || node === 77 ? 'stopper' : 'turret';
  }
  if (path[0].startsWith('Drivetrain') && /^(Left|Right) Wheel/.test(path[1])) return `wheel${WHEELS.findIndex(([x, , z]) => x * (lo[0] + hi[0]) > 0 && z * (lo[2] + hi[2]) > 0)}`;
  if (!/^(Indexer|Molded)/.test(path[0])) return 'chassis';
  const y = (lo[1] + hi[1]) * 500, z = (lo[2] + hi[2]) * 500, round = Math.abs(hi[1] - lo[1] - hi[2] + lo[2]) < 0.004;
  const i = SHAFTS.findIndex(([sy, sz]) => Math.hypot(y - sy * 1000, z - sz * 1000) < (/Slant|Vector/.test(path.join('/')) ? 26 : round ? 2.5 : 0));
  if (i >= 0) return `shaft${i}`;
  // the front of the intake tilts; the rod of the servo that lifts it and the long belt further back stay
  return path[0].startsWith('Molded') && Math.hypot(y - 196, z - 137.9) > 6 && z > 130 ? 'intake' : 'chassis';
}

// ── Walk the assembly ──
const items = [];
walk(g, partsOf, (path, node, parts, lo, hi) => {
  const mover = moverOf(path, node, lo, hi); if (!mover) return;
  const size = Math.max(...hi.map((h, r) => h - lo[r]));
  for (const p of parts) items.push({ ...p, mover, material: materialOf(path, p), size, name: path.at(-1) });
});

for (const d of DECALS) assert.equal(items.filter((p) => p.material === `poly-${d.slice(5)}`).length, 1, `${d} must match exactly one panel`);
assert.equal(ball, 3); for (let i = 0; i < 7; i++) assert(items.some((p) => p.mover === `shaft${i}`), `shaft ${i} is empty`);
for (let i = 0; i < 4; i++) assert.equal(items.filter((p) => p.mover === `wheel${i}`).length, items.filter((p) => p.mover === 'wheel0').length, `wheel ${i} is not like the others`);

// ── Which triangles can a visitor ever see? ──
/** Moves a point of the CAD pose to where its mover has it, with the turret turned by `yaw` and the wheels by `spin`. */
function poser(mover, yaw, spin) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cs = Math.cos(spin), ss = Math.sin(spin), shaft = mover.startsWith('shaft') ? SHAFTS[mover.slice(5)] : mover.startsWith('wheel') ? WHEELS[mover.slice(5)].slice(1) : null, [ax, , az] = FLYWHEEL_AXIS;
  // the intake is lowered, half up or up, in turn from one view to the next
  const tilt = mover === 'intake' || mover === 'shaft0' ? intakeTilt([0, 2, 5][Math.round(spin / 1.7) % 3]) : 0, ct = Math.cos(tilt), st = Math.sin(tilt);
  return (p, k, o) => {
    let x = p[k], y = p[k + 1], z = p[k + 2];
    if (shaft) { const b = y - shaft[0], c = z - shaft[1]; y = shaft[0] + b * cs - c * ss; z = shaft[1] + b * ss + c * cs; }
    if (tilt) { const b = y - SHAFTS[1][0], c = z - SHAFTS[1][1]; y = SHAFTS[1][0] + b * ct - c * st; z = SHAFTS[1][1] + b * st + c * ct; }
    if (mover === 'flywheel') {
      const a = x - FLYWHEEL[0], b = y - FLYWHEEL[1], c = z - FLYWHEEL[2], d = (a * ax + c * az) * (1 - cs);
      x = FLYWHEEL[0] + a * cs - az * b * ss + ax * d; y = FLYWHEEL[1] + b * cs + (az * a - ax * c) * ss; z = FLYWHEEL[2] + c * cs + ax * b * ss + az * d;
    }
    if (mover === 'turret' || mover === 'flywheel') { const a = x - TURRET[0], c = z - TURRET[2]; x = TURRET[0] + a * cy + c * sy; z = TURRET[2] - a * sy + c * cy; }
    o[0] = x; o[1] = y; o[2] = z;
  };
}
const posed = (yaw, spin) => (mover) => poser(mover, yaw, spin);
/** The outer face of a decal panel: only the print hides what is behind it, the panel's rim is clear. */
function printedFace(pos, idx) {
  const span = [0, 2].map((r) => { let lo = Infinity, hi = -Infinity; for (let i = r; i < pos.length; i += 3) { lo = Math.min(lo, pos[i]); hi = Math.max(hi, pos[i]); } return { r, lo, hi }; });
  const { r, lo, hi } = span[0].hi - span[0].lo < span[1].hi - span[1].lo ? span[0] : span[1], outer = Math.abs(hi) > Math.abs(lo) ? hi : lo;
  const on = (v) => Math.abs(pos[v * 3 + r] - outer) < 0.0002, o = [];
  for (let k = 0; k < idx.length; k += 3) if (on(idx[k]) && on(idx[k + 1]) && on(idx[k + 2])) o.push(idx[k], idx[k + 1], idx[k + 2]);
  return Uint32Array.from(o);
}
/** Per part, the triangles to keep. Balls, the stopper and polycarbonate are always whole; of those only the decals hide anything. */
function visible(parts, step) {
  let first = 0; const list = [];
  for (const { p, idx } of parts) {
    const whole = p.mover === 'ball' || p.mover === 'stopper' || p.material === 'poly';
    const printed = p.material.startsWith('poly-');
    if (!whole) { const at = printed ? printedFace(p.world, idx) : idx; list.push({ p, idx: at, pos: p.world, mover: p.mover, twoSided: printed, first }); first += at.length / 3; }
  }
  const seen = new Uint8Array(first); let turn = 0;
  // `aside`: how far the turret points away from the viewer, while it swings round
  const from = (a, dist, aside = 0) => look(list, seen, eyeAt(a, dist), TARGET, posed(headingAt(a, dist) - CAD_HEADING + aside, turn += 1.7));
  const lit = (a, aside = 0) => { const t = lightTurn(a), [x, y, z] = KEY_LIGHT; look(list, seen, [x * Math.cos(t) + z * Math.sin(t), y, z * Math.cos(t) - x * Math.sin(t)], TARGET, posed(headingAt(a, 1.72) - CAD_HEADING + aside, turn += 1.7)); };
  for (let a = 0, n = 0; a < 360; a += step, n++) {
    from(a, 1.72); // desktop
    if (n % 3 === 0) { from(a, 2.7); for (let q = 1; q < 4; q++) from(a, 1.72, (q * Math.PI) / 2); } // tall phones stand further back
    if (a > ANGLE_MAX && a < ANGLE_MIN + 360) from(a, 1.72, headingAt(a < (ANGLE_MAX + ANGLE_MIN + 360) / 2 ? ANGLE_MAX : ANGLE_MIN, 1.72) - headingAt(a, 1.72)); // held there, the turret waits at its limit
    if (n % 4 === 1) { lit(a); if (n % 8 === 1) lit(a, Math.PI * (n % 16 === 1 ? 0.5 : -0.5)); }
  }
  const kept = new Map(list.filter((it) => !it.twoSided).map((it) => [it.p, (t) => seen[it.first + t]]));
  return kept;
}

async function write(suffix, error, minSize, step, detail) {
  const groups = new Map(), simplified = new Map(), parts = []; let all = 0, tris = 0;
  for (const p of items) {
    if (p.size < minSize) continue;
    // world-space simplification: every transform in the export is rigid, so the same mesh gives the same result
    if (!simplified.has(p.idx)) {
      const e = p.mover === 'ball' ? error * 0.3 : // they fill the screen when they hit it
        p.material.startsWith('poly') ? 0.00005 : error;
      simplified.set(p.idx, MeshoptSimplifier.simplify(p.idx, p.pos, 3, 0, e, ['ErrorAbsolute', 'Prune'])[0]);
    }
    const idx = simplified.get(p.idx); if (!idx.length) continue;
    parts.push({ p, idx }); all += idx.length / 3;
  }
  const kept = keep > 0 ? new Map() : visible(parts, step);
  for (const { p, idx } of parts) {
    const test = kept.get(p), full = shaded(p.world, idx), use = [];
    for (let t = 0; t < idx.length / 3; t++) if (!test || test(t)) use.push(t);
    if (!use.length) continue;
    tris += use.length;
    const key = `${p.mover}|${p.material}`; if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ P: pick(full.P, use), N: pick(full.N, use) });
  }
  const blocked = shadows(parts, 64);
  for (const [key, list] of groups) { const mover = key.split('|')[0]; if (mover !== 'ball') groups.set(key, shade(list, mover, blocked, detail)); }
  if (!suffix) await sharp(ground(blocked, GROUND, 160), { raw: { width: 160, height: 160, channels: 1 } }).webp({ quality: 90 }).toFile(fileURLToPath(new URL('ground.webp', out)));
  const ballOnly = [...groups].filter(([key]) => key.startsWith('ball|')); assert.equal(ballOnly.length, 1);
  groups.delete(ballOnly[0][0]);
  await save(new URL(`ball${suffix}.bin`, out), new Map(ballOnly), 'the ball');
  await save(new URL(`robot${suffix}.bin`, out), groups, `${tris} of ${all} triangles, the ball included`);
}
// the two models are built side by side
if (!isMainThread) { await write('-lite', 0.0009, 0.012, 4, 0.02); process.exit(); }
new Worker(new URL(import.meta.url), { argv: process.argv.slice(2) }).on('error', (e) => { throw e; });
await write('', 0.00025, 0.004, 3, 0.009);

for (const [src, w] of [['Part 28', 1280], ['Part 32', 1024], ['Part 34', 1024], ['Part 61', 1600], ['Part 62', 1600]])
  await sharp(fileURLToPath(new URL(`robot-decals/${src}.png`, assets))).flatten({ background: '#000' }).resize({ width: w, withoutEnlargement: true }).webp({ quality: 88 }).toFile(fileURLToPath(new URL(`decal-${src.slice(5)}.webp`, out)));
