// Shared by robot-model.mjs and field-model.mjs: reading an Onshape .gltf, finding which triangles are visible, and writing the compressed model.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { meshopt, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);

export function open(url) {
  const g = JSON.parse(readFileSync(url, 'utf8')), bin = Buffer.from(g.buffers[0].uri.slice(g.buffers[0].uri.indexOf(',') + 1), 'base64');
  const read = (i, Type, n) => {
    const a = g.accessors[i], v = g.bufferViews[a.bufferView];
    const at = bin.byteOffset + (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    return new Type(bin.buffer.slice(at, at + a.count * n * Type.BYTES_PER_ELEMENT));
  };
  const indexType = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array };
  
  // ── Geometry of one CAD mesh, split by colour, with coincident vertices welded so it can be simplified across CAD faces ──
  const meshCache = new Map();
  function meshOf(i) {
    if (meshCache.has(i)) return meshCache.get(i);
    const byMat = new Map();
    for (const p of g.meshes[i].primitives) {
      const m = p.material ?? 0;
      if (!byMat.has(m)) byMat.set(m, { pos: [], idx: [], seen: new Map() });
      const o = byMat.get(m), pos = read(p.attributes.POSITION, Float32Array, 3), idx = read(p.indices, indexType[g.accessors[p.indices].componentType], 1);
      const map = new Uint32Array(pos.length / 3);
      for (let k = 0; k < map.length; k++) {
        const key = `${Math.round(pos[k * 3] * 1e6)},${Math.round(pos[k * 3 + 1] * 1e6)},${Math.round(pos[k * 3 + 2] * 1e6)}`;
        let at = o.seen.get(key);
        if (at === undefined) { at = o.pos.length / 3; o.seen.set(key, at); o.pos.push(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]); }
        map[k] = at;
      }
      for (let k = 0; k < idx.length; k += 3) {
        const a = map[idx[k]], b = map[idx[k + 1]], c = map[idx[k + 2]];
        if (a !== b && b !== c && a !== c) o.idx.push(a, b, c);
      }
    }
    const parts = [...byMat].map(([mat, o]) => ({ mat, pos: new Float32Array(o.pos), idx: new Uint32Array(o.idx) })).filter((p) => p.idx.length);
    for (const p of parts) p.plate = plateThickness(p);
    meshCache.set(i, parts);
    return parts;
  }
  return { g, meshOf };
}
/** Thickness in mm when the part is a flat plate (most of its area faces one direction), else 0. */
function plateThickness({ pos, idx }) {
  const bins = new Map(); let total = 0;
  for (let k = 0; k < idx.length; k += 3) {
    const n = faceNormal(pos, idx[k], idx[k + 1], idx[k + 2]), A = Math.hypot(...n);
    if (!A) continue;
    total += A;
    let u = n.map((x) => x / A); const s = Math.sign(u.find((x) => Math.abs(x) > 1e-3)); u = u.map((x) => x * s);
    const key = u.map((x) => Math.round(x * 50)).join(); const b = bins.get(key) ?? { A: 0, u }; b.A += A; bins.set(key, b);
  }
  const top = [...bins.values()].sort((a, b) => b.A - a.A)[0];
  if (!top || top.A < total * 0.6) return 0;
  let lo = Infinity, hi = -Infinity;
  for (let k = 0; k < pos.length; k += 3) { const d = pos[k] * top.u[0] + pos[k + 1] * top.u[1] + pos[k + 2] * top.u[2]; lo = Math.min(lo, d); hi = Math.max(hi, d); }
  return (hi - lo) * 1000;
}
function faceNormal(p, a, b, c) {
  a *= 3; b *= 3; c *= 3;
  const x1 = p[b] - p[a], y1 = p[b + 1] - p[a + 1], z1 = p[b + 2] - p[a + 2], x2 = p[c] - p[a], y2 = p[c + 1] - p[a + 1], z2 = p[c + 2] - p[a + 2];
  return [y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2];
}

const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const local = (n) => {
  if (n.matrix) return n.matrix;
  const [x, y, z, w] = n.rotation ?? [0, 0, 0, 1], [sx, sy, sz] = n.scale ?? [1, 1, 1], [tx, ty, tz] = n.translation ?? [0, 0, 0];
  return [(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0, 2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, tx, ty, tz, 1];
};
/** Calls `each(path, node, parts, lo, hi)` for every part of the assembly, with its vertices in metres in the assembly's frame (`parts[].world`). */
export function walk(g, meshOf, each) {
  (function visit(i, M, path) {
    const n = g.nodes[i], W = mul(M, local(n));
    if (n.name && !n.name.startsWith('occurrence') && n.name !== 'Robot') path = [...path, n.name];
    if (n.mesh !== undefined) {
      const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], parts = meshOf(n.mesh).map((p) => {
        const w = new Float32Array(p.pos.length);
        for (let k = 0; k < w.length; k += 3) for (let r = 0; r < 3; r++) {
          const v = W[r] * p.pos[k] + W[4 + r] * p.pos[k + 1] + W[8 + r] * p.pos[k + 2] + W[12 + r];
          w[k + r] = v; if (v < lo[r]) lo[r] = v; if (v > hi[r]) hi[r] = v;
        }
        return { ...p, world: w };
      });
      each(path, i, parts, lo, hi);
    }
    for (const c of n.children ?? []) visit(c, W, path);
  })(g.scenes[g.scene ?? 0].nodes[0], [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], []);
}

/** Flat-shaded edges above ~35°, smooth below. */
export function shaded(pos, idx) {
  const faces = [], at = new Map();
  for (let k = 0; k < idx.length; k += 3) { const n = faceNormal(pos, idx[k], idx[k + 1], idx[k + 2]); faces.push([n, Math.hypot(...n) || 1e-20]); for (let c = 0; c < 3; c++) { const v = idx[k + c]; if (!at.has(v)) at.set(v, []); at.get(v).push(k / 3); } }
  const P = new Float32Array(idx.length * 3), N = new Float32Array(idx.length * 3);
  for (let k = 0; k < idx.length; k++) {
    const v = idx[k], [n, A] = faces[(k / 3) | 0], s = [0, 0, 0];
    for (const f of at.get(v)) { const [m, B] = faces[f]; if ((n[0] * m[0] + n[1] * m[1] + n[2] * m[2]) / (A * B) > 0.82) { s[0] += m[0]; s[1] += m[1]; s[2] += m[2]; } }
    const L = Math.hypot(...s) || 1;
    for (let r = 0; r < 3; r++) { P[k * 3 + r] = pos[v * 3 + r]; N[k * 3 + r] = s[r] / L; }
  }
  return { P, N };
}

export const W = 2600, H = 2000, depth = new Float32Array(W * H), owner = new Int32Array(W * H);
/** Marks in `seen` every front-facing triangle of `list` visible from `eye`, looking at `target`. `poseOf(mover)` moves a point (p, k) of the CAD pose to `o`.
 *  Pixels are `px` metres wide at the target, which is drawn at (cx, cy); by default that is ~0.3 mm on the robot. */
export function look(list, seen, eye, target, poseOf, px = 0.0003, cx0 = W / 2, cy0 = H / 2) {
  const sub = (a, b) => a.map((x, i) => x - b[i]), unit = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const f = unit(sub(target, eye)), r = unit(cross(f, [0, 1, 0])), u = cross(r, f), scale = Math.hypot(...sub(target, eye)) / px;
  depth.fill(0); owner.fill(-1); // depth holds 1/distance, which is linear on screen: bigger is nearer
  const o = [0, 0, 0], tiny = [];
  for (const it of list) {
    const pose = poseOf(it.mover), n = it.pos.length / 3, S = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pose(it.pos, i * 3, o); const x = o[0] - eye[0], y = o[1] - eye[1], z = o[2] - eye[2], w = 1 / (x * f[0] + y * f[1] + z * f[2]);
      S[i * 3] = cx0 + (x * r[0] + y * r[1] + z * r[2]) * w * scale; S[i * 3 + 1] = cy0 - (x * u[0] + y * u[1] + z * u[2]) * w * scale; S[i * 3 + 2] = w;
    }
    for (let k = 0; k < it.idx.length; k += 3) {
      const a = it.idx[k] * 3, b = it.idx[k + 1] * 3, c = it.idx[k + 2] * 3, ax = S[a], ay = S[a + 1], bx = S[b], by = S[b + 1], cx = S[c], cy = S[c + 1];
      const behind = (S[a + 2] <= 0) + (S[b + 2] <= 0) + (S[c + 2] <= 0);
      if (behind) { if (behind < 3) seen[it.first + k / 3] = 1; continue; } // reaches past the camera, so it can't be drawn here: keep it
      let area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (area >= 0 && !it.twoSided) continue; // screen y points down, so front faces are negative
      if (!area) continue;
      const id = it.first + k / 3, x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), x1 = Math.min(W - 1, Math.floor(Math.max(ax, bx, cx) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), y1 = Math.min(H - 1, Math.floor(Math.max(ay, by, cy) - 0.5));
      if (!seen[id]) tiny.push(id, (ax + bx + cx) / 3, (ay + by + cy) / 3, (S[a + 2] + S[b + 2] + S[c + 2]) / 3);
      if (x0 > x1 || y0 > y1) continue;
      // barycentric weights are linear on screen: step them instead of recomputing
      const ia = 1 / area, dax = (by - cy) * ia, day = (cx - bx) * ia, dbx = (cy - ay) * ia, dby = (ax - cx) * ia, wA = S[a + 2], wB = S[b + 2], wC = S[c + 2];
      const a0 = ((bx - x0 - 0.5) * (cy - y0 - 0.5) - (by - y0 - 0.5) * (cx - x0 - 0.5)) * ia, b0 = ((cx - x0 - 0.5) * (ay - y0 - 0.5) - (cy - y0 - 0.5) * (ax - x0 - 0.5)) * ia, dw = dax * (wA - wC) + dbx * (wB - wC);
      for (let y = y0; y <= y1; y++) {
        let wa = a0 + (y - y0) * day, wb = b0 + (y - y0) * dby, w = wC + wa * (wA - wC) + wb * (wB - wC), q = y * W + x0;
        for (let x = x0; x <= x1; x++, wa += dax, wb += dbx, w += dw, q++) if (wa >= 0 && wb >= 0 && wa + wb <= 1 && w > depth[q]) { depth[q] = w; owner[q] = id; }
      }
    }
  }
  for (let q = 0; q < owner.length; q++) if (owner[q] >= 0) seen[owner[q]] = 1;
  // triangles too small to own a pixel: seen when their middle is not clearly behind something
  for (let i = 0; i < tiny.length; i += 4) { const x = tiny[i + 1] | 0, y = tiny[i + 2] | 0; if (x >= 0 && y >= 0 && x < W && y < H && 1 / tiny[i + 3] < 1 / depth[y * W + x] + 0.0003) seen[tiny[i]] = 1; }
}
/** The triangles `use` of a flat list of corners. */
export const pick = (a, use) => { const o = new Float32Array(use.length * 9); use.forEach((t, i) => o.set(a.subarray(t * 9, t * 9 + 9), i * 9)); return o; };

/** One mesh per group ("<mover>|<material>" → [{ P, N }], with contact shadows `A` or without), compressed and gzipped. */
export async function save(url, groups, note) {
  const doc = new Document(), buffer = doc.createBuffer(), scene = doc.createScene();
  for (const [key, list] of groups) {
    const join = (k) => { const o = new Float32Array(list.reduce((s, x) => s + x[k].length, 0)); let at = 0; for (const x of list) { o.set(x[k], at); at += x[k].length; } return o; };
    const prim = doc.createPrimitive()
      .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(join('P')).setBuffer(buffer))
      .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(join('N')).setBuffer(buffer));
    if (list[0].A) prim.setAttribute('_AO', doc.createAccessor().setType('SCALAR').setArray(Uint8Array.from(join('A'), (x) => Math.round(63 * x) * 4)).setNormalized(true).setBuffer(buffer));
    scene.addChild(doc.createNode(key).setMesh(doc.createMesh(key).addPrimitive(prim)));
  }
  await doc.transform(weld(), meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 14, quantizeNormal: 8 }));
  const glb = await new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }).writeBinary(doc);
  const packed = gzipSync(glb, { level: 9 });
  writeFileSync(fileURLToPath(url), packed);
  console.log(url.pathname.split('/').at(-1), `${(packed.length / 1e6).toFixed(2)} MB (${(glb.length / 1e6).toFixed(2)} unpacked)`, note, `${groups.size} meshes`);
}
