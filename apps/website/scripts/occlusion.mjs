// Contact shadows: how much of what surrounds each point of the robot is blocked by parts close by, worked out once by robot-model.mjs and stored with
// every vertex (`_ao`: 0 = open, 1 = shut in). scene.ts takes that share off the light that comes from all around.
import { FLOOR, FLYWHEEL, FLYWHEEL_AXIS, SHAFTS, TURRET, WHEELS } from '../src/scripts/robot/rig.ts';

/** Parts further away than this (m) don't count, and closer ones count more. */
const REACH = 0.09;

/** A box tree over the triangles of one mover. `hit` gives the distance to the first one a ray meets, or `max`. */
function tree(lists) {
  const n = lists.reduce((s, { idx }) => s + idx.length / 3, 0), T = new Float32Array(n * 9); let at = 0;
  for (const { pos, idx } of lists) for (const v of idx) { T[at++] = pos[v * 3]; T[at++] = pos[v * 3 + 1]; T[at++] = pos[v * 3 + 2]; }
  const order = new Uint32Array(n).map((_, i) => i), mid = (t, r) => T[t * 9 + r] + T[t * 9 + 3 + r] + T[t * 9 + 6 + r], box = [], node = []; // node: [first, count] or [left child, 0]; the right child follows the left
  const build = (id, from, to) => {
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], a = [...lo], b = [...hi];
    for (let i = from; i < to; i++) for (let r = 0; r < 3; r++) {
      const t = order[i], m = mid(t, r); a[r] = Math.min(a[r], m); b[r] = Math.max(b[r], m);
      for (let c = r; c < 9; c += 3) { lo[r] = Math.min(lo[r], T[t * 9 + c]); hi[r] = Math.max(hi[r], T[t * 9 + c]); }
    }
    box.splice(id * 6, 6, ...lo, ...hi);
    if (to - from <= 4) { node[id * 2] = from; node[id * 2 + 1] = to - from; return; }
    const r = [0, 1, 2].reduce((x, y) => (b[y] - a[y] > b[x] - a[x] ? y : x)), half = (from + to) >> 1;
    order.subarray(from, to).sort((x, y) => mid(x, r) - mid(y, r));
    const left = box.length / 6; box.length += 12; node[id * 2] = left; node[id * 2 + 1] = 0; build(left, from, half); build(left + 1, half, to);
  };
  build(0, 0, n);
  const B = new Float32Array(box), N = new Uint32Array(node), stack = new Uint32Array(64);
  return (ox, oy, oz, dx, dy, dz, max) => {
    const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz; let top = 0, best = max; stack[top++] = 0;
    while (top) {
      const id = stack[--top], q = id * 6;
      const x0 = (B[q] - ox) * ix, x1 = (B[q + 3] - ox) * ix, y0 = (B[q + 1] - oy) * iy, y1 = (B[q + 4] - oy) * iy, z0 = (B[q + 2] - oz) * iz, z1 = (B[q + 5] - oz) * iz;
      if (Math.max(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), 0) > Math.min(Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1), best)) continue;
      const first = N[id * 2], count = N[id * 2 + 1];
      if (!count) { stack[top++] = first; stack[top++] = first + 1; continue; }
      for (let i = first; i < first + count; i++) {
        const t = order[i] * 9, ax = T[t], ay = T[t + 1], az = T[t + 2], ex = T[t + 3] - ax, ey = T[t + 4] - ay, ez = T[t + 5] - az, fx = T[t + 6] - ax, fy = T[t + 7] - ay, fz = T[t + 8] - az;
        const px = dy * fz - dz * fy, py = dz * fx - dx * fz, pz = dx * fy - dy * fx, det = ex * px + ey * py + ez * pz; if (Math.abs(det) < 1e-16) continue;
        const sx = ox - ax, sy = oy - ay, sz = oz - az, u = (sx * px + sy * py + sz * pz) / det; if (u < 0 || u > 1) continue;
        const qx = sy * ez - sz * ey, qy = sz * ex - sx * ez, qz = sx * ey - sy * ex, v = (dx * qx + dy * qy + dz * qz) / det; if (v < 0 || u + v > 1) continue;
        const d = (fx * qx + fy * qy + fz * qz) / det; if (d > 0 && d < best) best = d;
      }
    }
    return best;
  };
}

const onTurret = (mover) => ['turret', 'flywheel', 'stopper'].includes(mover);
/** The axle a mover spins on, as a point and a direction. */
const axle = (mover) => (mover === 'flywheel' ? [FLYWHEEL, FLYWHEEL_AXIS] : mover.startsWith('shaft') ? [[0, ...SHAFTS[mover.slice(5)]], [1, 0, 0]] : mover.startsWith('wheel') ? [WHEELS[mover.slice(5)], [1, 0, 0]] : null);
/** Turns `v` (a point, or a direction when `at` is null) about an axis. */
function turn(v, at, [x, y, z], angle) {
  const c = Math.cos(angle), s = Math.sin(angle), [a, b, d] = at ? [v[0] - at[0], v[1] - at[1], v[2] - at[2]] : v, k = (a * x + b * y + d * z) * (1 - c);
  const o = [a * c + (y * d - z * b) * s + x * k, b * c + (z * a - x * d) * s + y * k, d * c + (x * b - y * a) * s + z * k];
  return at ? [o[0] + at[0], o[1] + at[1], o[2] + at[2]] : o;
}

/** @param parts every part of the robot, whole: [{ p: { mover, material, world }, idx }] */
export function shadows(parts, rays) {
  const movers = new Map();
  for (const { p, idx } of parts) if (p.mover !== 'ball' && p.material !== 'poly') { if (!movers.has(p.mover)) movers.set(p.mover, []); movers.get(p.mover).push({ pos: p.world, idx }); }
  const trees = [...movers].map(([mover, list]) => ({ mover, turret: onTurret(mover), hit: tree(list) }));
  // evenly spread directions, more of them near the normal, as light counts
  const dirs = Array.from({ length: rays }, (_, i) => { const u = (i + 0.5) / rays, a = i * 2.399963, r = Math.sqrt(u); return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - u)]; });
  const Y = [0, 1, 0];
  /** What part of the surroundings of a point is blocked. The wheels and the turret stand another way for every ray, so the result holds however they are turned. */
  return function blocked(mover, P, N, reach = REACH) {
    const [nx, ny, nz] = N, t = Math.abs(ny) < 0.9 ? [nz, 0, -nx] : [0, -nz, ny], tl = Math.hypot(...t), [tx, ty, tz] = t.map((x) => x / tl), bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
    const o = [P[0] + nx * 0.0005, P[1] + ny * 0.0005, P[2] + nz * 0.0005], spins = axle(mover), up = onTurret(mover); let sum = 0;
    for (let i = 0; i < rays; i++) {
      const [a, b, c] = dirs[i], d = [a * tx + b * bx + c * nx, a * ty + b * by + c * ny, a * tz + b * bz + c * nz], spin = i * 3.88322, yaw = i * 4.7596;
      let best = reach;
      // its own part turns along with it; next to that stand the others of its group; the other group is turned by `yaw`
      const o1 = spins ? turn(o, spins[0], spins[1], spin) : o, d1 = spins ? turn(d, null, spins[1], spin) : d, o2 = turn(o1, TURRET, Y, up ? yaw : -yaw), d2 = turn(d1, null, Y, up ? yaw : -yaw);
      for (const k of trees) { const [q, e] = k.mover === mover ? [o, d] : k.turret === up ? [o1, d1] : [o2, d2]; best = k.hit(q[0], q[1], q[2], e[0], e[1], e[2], best); }
      sum += 1 - best / reach;
    }
    return sum / rays;
  };
}

/** Adds `A` to each { P, N } of a mover. Big triangles are split where the shadow bends inside them; both sides of an edge are always split alike, so no cracks open. */
export function shade(list, mover, blocked, shortest) {
  const known = new Map(), at = (P, N, i) => { const k = `${[0, 1, 2].map((r) => Math.round(P[i + r] * 2e4))},${[0, 1, 2].map((r) => Math.round(N[i + r] * 20))}`; if (!known.has(k)) known.set(k, blocked(mover, P.slice(i, i + 3), N.slice(i, i + 3))); return known.get(k); };
  return list.map(({ P, N }) => {
    let A = Array.from({ length: P.length / 3 }, (_, i) => at(P, N, i * 3)); P = [...P]; N = [...N];
    for (let pass = 0; pass < 5; pass++) {
      const cut = new Set(), mids = new Map(), key = (i, j) => { const [a, b] = [i, j].map((v) => [0, 1, 2].map((r) => Math.round(P[v * 3 + r] * 1e6)).join()); return a < b ? `${a}|${b}` : `${b}|${a}`; };
      const between = (i, j) => {
        const n = [0, 1, 2].map((r) => N[i * 3 + r] + N[j * 3 + r]), l = Math.hypot(...n) || 1, p = [0, 1, 2].map((r) => (P[i * 3 + r] + P[j * 3 + r]) / 2), m = n.map((x) => x / l);
        return { p, n: m, a: at(p, m, 0) };
      };
      for (let i = 0; i < A.length; i++) {
        const j = i % 3 === 2 ? i - 2 : i + 1; if (Math.hypot(...[0, 1, 2].map((r) => P[i * 3 + r] - P[j * 3 + r])) < 2 * shortest) continue;
        const m = between(i, j); mids.set(i, m); if (Math.abs(m.a - (A[i] + A[j]) / 2) > 0.13) cut.add(key(i, j));
      }
      if (!cut.size) break;
      const p = [], n = [], a = [], put = (v) => { p.push(...v.p); n.push(...v.n); a.push(v.a); };
      for (let i = 0; i < A.length; i += 3) {
        const c = [0, 1, 2].map((r) => ({ p: P.slice((i + r) * 3, (i + r) * 3 + 3), n: N.slice((i + r) * 3, (i + r) * 3 + 3), a: A[i + r] })), m = [0, 1, 2].map((r) => (cut.has(key(i + r, i + ((r + 1) % 3))) ? mids.get(i + r) ?? between(i + r, i + ((r + 1) % 3)) : null));
        const how = m.filter(Boolean).length;
        if (!how) c.forEach(put);
        else if (how === 3) for (const v of [c[0], m[0], m[2], m[0], c[1], m[1], m[2], m[1], c[2], m[0], m[1], m[2]]) put(v);
        else if (how === 1) { const r = m.findIndex(Boolean), [x, y, z] = [c[r], c[(r + 1) % 3], c[(r + 2) % 3]]; for (const v of [x, m[r], z, m[r], y, z]) put(v); }
        else { const r = m.findIndex((v) => !v), [x, y, z] = [c[r], c[(r + 1) % 3], c[(r + 2) % 3]], s = m[(r + 1) % 3], t = m[(r + 2) % 3]; for (const v of [x, y, s, x, s, t, t, s, z]) put(v); }
      }
      P = p; N = n; A = a;
    }
    return { P: new Float32Array(P), N: new Float32Array(N), A: new Float32Array(A) };
  });
}

/** The floor's own contact shadow, seen from above: `size` metres square around the robot, `n` pixels a side. */
export function ground(blocked, size, n) {
  return Uint8Array.from({ length: n * n }, (_, i) => 255 * blocked('chassis', [(((i % n) + 0.5) / n - 0.5) * size, FLOOR, ((((i / n) | 0) + 0.5) / n - 0.5) * size], [0, 1, 0], 0.16));
}
