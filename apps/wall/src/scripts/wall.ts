/** The wall: camera and drawing, the designer floating above it, and the drop. World y grows down; the ground is 0. */
import { copy } from '../lib/copy';
import { cleanText, decode, encode, MAX_COLS, MAX_ROWS, money, need, PALETTES, PATTERNS, toPiece, type Locale, type Palette, type Pattern, type Piece } from '../lib/design';
import { bitmap, blank, brickAt, cell, course, drawBrick, drawDrop, drawRun, dropTime, H, leftOf, PULSE_TAIL, runTime, shift, sizeOf, W } from '../lib/draw';
import { build, COLS, spot, type Placed, type Wall } from '../lib/pack';
import { sample } from '../lib/sample';
import { record } from './clip';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const body = document.body;
const locale = body.dataset.locale as Locale;
const t = copy[locale];
const still = matchMedia('(prefers-reduced-motion: reduce)');
const stage = $('stage'), canvas = $<HTMLCanvasElement>('wall'), grip = $<HTMLButtonElement>('grip'), panel = $('panel'), who = $('who');
const ctx = canvas.getContext('2d')!;
const FULL = (COLS + 0.5) * W;

/* ───────── what is on the wall ───────── */

const KEY = 'brickbot-wall';
// ?donors=15 shows a young wall, ?donors=600 an old one
const asked = new URLSearchParams(location.search).get('donors');
const seasons = sample(asked === null ? 80 : Math.min(2000, Math.max(0, Number(asked) || 0)));
let mine: Piece[] = [];
try { mine = (JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown[]).map(toPiece).filter((p) => p !== null); } catch { /* a broken or blocked store starts empty */ }
const linked = location.hash.length > 1 ? decode(location.hash.slice(1)) : null;
const guest = linked && !mine.some((p) => p.id === linked.id) ? { ...linked, id: 'linked' } : null;

let wall: Wall = build(seasons);
let at = new Map<string, Placed>();
function rebuild() {
  wall = build(seasons.map((s, i) => (i === seasons.length - 1 ? { ...s, pieces: [...s.pieces, ...(guest ? [guest] : []), ...mine] } : s)));
  at = new Map();
  for (const it of wall.items) for (let c = 0; c < it.piece.cols; c++) for (let r = 0; r < it.piece.rows; r++) at.set(`${it.col + c},${it.row + r}`, it);
  $('count').textContent = t.count(wall.items.reduce((n, i) => n + i.piece.cols * i.piece.rows, 0), wall.items.length);
  $('donors').replaceChildren(...wall.items.map(({ piece: p }) => Object.assign(document.createElement('li'), { textContent: [p.name || t.anon, p.msg, t.bricks(p.cols * p.rows)].filter(Boolean).join(', ') })));
}
const origin = (it: Placed) => ({ x: (it.col + leftOf(it.piece, it.row)) * W, y: -(it.row + it.piece.rows) * H });
const centre = (it: Placed) => { const o = origin(it), s = sizeOf(it.piece); return { x: o.x + s.w / 2, y: o.y + s.h / 2 }; };

/* ───────── camera ───────── */

type Mode = 'home' | 'explore' | 'design';
let mode: Mode = 'home';
let vw = 0, vh = 0, dpr = 1;
const cam = { x: 0, y: 0, z: 1 };
let goal = { x: 0, y: 0, z: 1 };
const sx = (x: number) => (x - cam.x) * cam.z, sy = (y: number) => (y - cam.y) * cam.z;
const wx = (x: number) => x / cam.z + cam.x, wy = (y: number) => y / cam.z + cam.y;

function home() {
  const z = Math.min(vw / FULL, 1.9);
  const top = stage.getBoundingClientRect().top;
  const from = $('intro').offsetTop + $('intro').offsetHeight - top + 26 + H * z, ground = $('dock').offsetTop - top + 52;
  const tall = wall.top * H * z;
  const y = tall < ground - from ? -ground / z : -wall.top * H - from / z;
  return { x: FULL / 2 - vw / 2 / z, y, z };
}
let keyboard = 0; // what an on-screen keyboard covers of the page (iOS does not shrink it)
/** The part of the stage the panel leaves free. */
function room() {
  // layout sizes, not the drawn box: the panel may still be sliding in
  const beside = innerWidth >= 900, open = !panel.hidden;
  return { y: 60, w: open && beside ? panel.offsetLeft : vw, h: (open && !beside ? vh - panel.offsetHeight - keyboard : vh) - 60 };
}
function focusOn(it: Placed, max = 92) {
  const r = room(), s = sizeOf(it.piece), c = centre(it);
  const z = Math.min((r.w * 0.82) / s.w, (r.h * 0.5) / s.h, max / W);
  return { x: c.x - r.w / 2 / z, y: c.y - (r.y + r.h / 2) / z, z };
}
const clampZ = (z: number) => Math.min(3.4, Math.max(Math.min(home().z, (vh * 0.8) / (wall.top * H)), z));
function hold(g: typeof goal) {
  const cx = Math.min(FULL, Math.max(0, g.x + vw / 2 / g.z)), cy = Math.min(0, Math.max(-(wall.top + 1) * H, g.y + vh / 2 / g.z));
  return { x: cx - vw / 2 / g.z, y: cy - vh / 2 / g.z, z: g.z };
}
function go(to: typeof goal, jump = still.matches) { goal = to; if (jump) Object.assign(cam, to); wake(); }
function zoomAt(k: number, px: number, py: number, jump = false) {
  explore();
  const z = clampZ(goal.z * k), x = px / goal.z + goal.x, y = py / goal.z + goal.y;
  go(hold({ x: x - px / z, y: y - py / z, z }), jump);
}
function setMode(m: Mode) { mode = m; body.dataset.mode = m; }
function explore() { if (mode === 'home') setMode('explore'); }
function goHome() { setMode('home'); who.hidden = true; go(home()); }

/* ───────── light ───────── */

interface Wave { x: number; y: number; t0: number; reach: number; power: number }
let waves: Wave[] = [];
let runs: { it: Placed; t0: number }[] = [];
let sparks: { x: number; y: number; vx: number; vy: number; t0: number }[] = [];
let drop: { it: Placed; t0: number; from: number; landed: number; done: () => void } | null = null;

/** Lightning through the piece, then a ring of light over its neighbours. Bigger pieces reach further. */
function light(it: Placed, t0 = performance.now()) {
  const c = centre(it), n = it.piece.cols * it.piece.rows;
  if (!still.matches) runs = [...runs.filter((r) => r.it !== it), { it, t0 }];
  waves.push({ ...c, t0: t0 + (still.matches ? 0 : runTime(it.piece) * 0.6), reach: 110 + n * 16, power: 0.9 });
  wake();
}
function glow(it: Placed, now: number) {
  const c = centre(it);
  let a = 0;
  for (const w of waves) {
    const d = Math.hypot(c.x - w.x, c.y - w.y);
    if (d > w.reach) continue;
    const s = (now - w.t0) / 1000 - d / 850; // seconds since the ring passed
    if (s > 0) a += w.power * (1 - (d / w.reach) * 0.8) * Math.min(1, s / 0.09) * Math.exp(-s * 3.4);
  }
  return Math.min(1, a);
}

/* ───────── the piece being designed: it floats above the wall ───────── */

const ANCHOR = 2;
const draft: Piece = { id: 'draft', seed: 4242, cols: 3, rows: 1, text: '', pattern: 'current', palette: 'night', name: '', msg: '' };
let want = { cols: 3, rows: 1 }; // the size asked for; the letters may need more
let base = 0, view = 6;
let born = new Map<string, number>();
interface Art { key: string; c: HTMLCanvasElement }
let held = false, art: Art | null = null, ghost: Art | null = null;
const float = (): Placed => ({ piece: draft, col: ANCHOR, row: base });

function designView() {
  const r = room();
  const z = Math.min(r.w / (view + 1.3), (r.h * 0.7) / (MAX_ROWS + 0.4) / (H / W), 104) / W;
  return { x: ANCHOR * W - (r.w - (view + 0.5) * W * z) / 2 / z, y: -base * H - (r.y + r.h * (innerWidth >= 900 ? 0.62 : 0.76)) / z, z };
}
function fitView() { view = innerWidth >= 900 ? (draft.cols < 9 ? 9 : 12) : draft.cols < 6 ? 6 : draft.cols < 9 ? 9 : 12; }

let settle = 0;
function update(anim = true) {
  const min = need(draft.text), was = { cols: draft.cols, rows: draft.rows };
  draft.cols = Math.min(MAX_COLS, Math.max(min.cols, want.cols));
  draft.rows = Math.min(MAX_ROWS, Math.max(min.rows, want.rows));
  const now = performance.now();
  if (anim && !still.matches) for (let c = 0; c < draft.cols; c++) for (let r = 0; r < draft.rows; r++) if (c >= was.cols || r >= was.rows) born.set(`${c},${r}`, now + (Math.max(0, c - was.cols) + Math.max(0, r - was.rows)) * 35);
  if (was.cols !== draft.cols || was.rows !== draft.rows) navigator.vibrate?.(8);
  const n = draft.cols * draft.rows, m = money(n, locale);
  $('sum-price').textContent = m; $('sum-bricks').textContent = t.bricks(n); $('pay').textContent = t.pay(m);
  $('n-cols').textContent = String(draft.cols); $('n-rows').textContent = String(draft.rows);
  const tight = want.cols < min.cols || want.rows < min.rows;
  const hint = $('letters-hint');
  hint.textContent = tight && draft.text && touched ? t.held(min.cols * min.rows) : t.lettersHint;
  hint.classList.toggle('is-held', hint.textContent !== t.lettersHint);
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-step]')) {
    const k = b.dataset.step as 'cols' | 'rows', to = draft[k] + Number(b.dataset.by);
    b.disabled = to < min[k] || to > (k === 'cols' ? MAX_COLS : MAX_ROWS);
  }
  $('pattern-name').textContent = t.patterns[draft.pattern]; $('palette-name').textContent = t.palettes[draft.palette];
  if (!held) { fitView(); if (mode === 'design') go(designView()); }
  clearTimeout(settle);
  settle = window.setTimeout(() => { if (mode === 'design' && !held && !panel.hidden) light(float()); }, 420);
  wake();
}
let touched = false; // the person set the size themselves
function resize(cols: number, rows: number) {
  want = { cols: Math.min(MAX_COLS, Math.max(1, cols)), rows: Math.min(MAX_ROWS, Math.max(1, rows)) };
  touched = true;
  update();
}

function piece(p: Piece, old: Art | null, scale: number): Art {
  const key = `${p.cols},${p.rows},${p.text},${p.pattern},${p.palette},${p.name},${scale}`;
  return old?.key === key ? old : { key, c: bitmap(p, base, scale) };
}
function drawDraft(now: number) {
  const scale = Math.min(4, Math.ceil(cam.z * dpr * 2) / 2);
  const x0 = ANCHOR * W;
  // empty places, up to the edge of what is in view
  ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgb(244 241 232 / 0.16)'; ctx.fillStyle = 'rgb(244 241 232 / 0.025)';
  for (let r = 0; r < MAX_ROWS; r++) for (let c = 0; c < view; c++) {
    if (c < draft.cols && r < draft.rows) continue;
    ctx.beginPath(); ctx.roundRect((ANCHOR + c + shift(base + r)) * W + 2, -(base + r + 1) * H + 2, W - 4, H - 4, 3.6); ctx.fill(); ctx.stroke();
  }
  // the next bricks out, already carrying the pattern
  const g: Piece = { ...draft, text: '', name: '', cols: Math.min(view, draft.cols + 1), rows: Math.min(MAX_ROWS, draft.rows + 1) };
  if (g.cols >= draft.cols) {
    ghost = piece(g, ghost, scale);
    ctx.save(); ctx.globalAlpha = held ? 0.42 : 0.26; ctx.translate(x0, -(base + g.rows) * H);
    for (let r = 0; r < g.rows; r++) for (let c = 0; c < g.cols; c++) if (c >= draft.cols || r >= draft.rows) drawBrick(ctx, ghost.c, g, base, c, r);
    ctx.restore();
  }
  art = piece(draft, art, scale);
  ctx.save(); ctx.translate(x0, -(base + draft.rows) * H);
  for (let r = 0; r < draft.rows; r++) for (let c = 0; c < draft.cols; c++) {
    const b = born.get(`${c},${r}`), s = b === undefined ? 1 : (now - b) / 260;
    if (s >= 1) born.delete(`${c},${r}`);
    if (s <= 0) continue;
    const q = Math.min(1, s) - 1, k = s >= 1 ? 1 : 1 + 2.7 * q * q * q + 1.7 * q * q; // lands a little past full size, then settles
    ctx.globalAlpha = Math.min(1, s * 2.4);
    drawBrick(ctx, art.c, draft, base, c, r, 0, Math.max(0.01, k));
  }
  ctx.globalAlpha = 1;
  const a = glow(float(), now);
  if (a > 0.01) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * 0.5; ctx.drawImage(art.c, 0, 0, sizeOf(draft).w, sizeOf(draft).h); }
  ctx.restore();
}
const OUT = 19; // the grip stands off the corner, so it never covers the last letter
function placeGrip(x?: number, y?: number) {
  const gx = x ?? Math.min(vw - 25, sx((ANCHOR + draft.cols + (draft.rows > 1 ? 0.5 : 0)) * W) + OUT), gy = y ?? sy(-(base + draft.rows) * H) - OUT;
  grip.style.transform = `translate(${gx.toFixed(1)}px, ${gy.toFixed(1)}px)`;
}

/* ───────── drawing ───────── */

const cache = new Map<string, { s: number; c: HTMLCanvasElement }>();
let budget = 0, stale = false;
function artOf(it: Placed) {
  const s = Math.min(4, Math.max(0.5, 2 ** Math.ceil(Math.log2(cam.z * dpr))));
  const old = cache.get(it.piece.id);
  if (old && (old.s === s || old.s === s * 2)) return old.c;
  if (old && budget-- <= 0) { stale = true; return old.c; }
  const c = bitmap(it.piece, it.row, s);
  cache.set(it.piece.id, { s, c });
  return c;
}

let raf = 0, last = 0;
function wake() { if (!raf) raf = requestAnimationFrame(frame); }
function frame(now: number) {
  raf = 0;
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  const k = 1 - Math.exp(-dt * 8.5);
  const far = Math.abs(goal.x - cam.x) * cam.z + Math.abs(goal.y - cam.y) * cam.z + Math.abs(Math.log(goal.z / cam.z)) * 400;
  if (far > 0.3) { cam.z *= (goal.z / cam.z) ** k; cam.x += (goal.x - cam.x) * k; cam.y += (goal.y - cam.y) * k; } else Object.assign(cam, goal);
  budget = 10; stale = false;
  waves = waves.filter((w) => now - w.t0 < 1500 + (w.reach / 850) * 1000);
  runs = runs.filter((r) => now - r.t0 < runTime(r.it.piece) + PULSE_TAIL);
  sparks = sparks.filter((s) => now - s.t0 < 520);
  draw(now);
  if (far > 0.3 || stale || waves.length || runs.length || sparks.length || drop || born.size) wake();
}

function draw(now: number) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  const z = cam.z * dpr;
  ctx.setTransform(z, 0, 0, z, -cam.x * z, -cam.y * z);
  const x0 = wx(0), x1 = wx(vw), y0 = wy(0), y1 = wy(vh);
  // floodlight on the top of the wall
  const g = ctx.createRadialGradient(FULL / 2, -wall.top * H, 0, FULL / 2, -wall.top * H, FULL * 0.62);
  g.addColorStop(0, 'rgb(255 240 214 / 0.09)'); g.addColorStop(1, 'rgb(255 240 214 / 0)');
  ctx.fillStyle = g; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  const seen = (y: number, h: number) => y < y1 && y + h > y0;

  if (mode === 'design') ctx.globalAlpha = drop || panel.hidden || done ? 1 : 0.5; // the wall steps back while you design
  for (const b of wall.blanks) if (seen(-(b.row + 1) * H, H)) blank(ctx, (b.col + shift(b.row)) * W, -(b.row + 1) * H);
  for (let r = 0; r < wall.top; r++) {
    if (!seen(-(r + 1) * H, H) || wall.courses.some((c) => c.row === r)) continue;
    const end = r & 1 ? 0 : COLS;
    if (wall.sky[r & 1 ? 0 : COLS - 1] > r) blank(ctx, end * W, -(r + 1) * H, W / 2);
  }
  for (const c of wall.courses) if (seen(-(c.row + 1) * H, H)) course(ctx, -(c.row + 1) * H, FULL, c.label);
  const dim = ctx.globalAlpha;
  for (const it of wall.items) {
    const o = origin(it), s = sizeOf(it.piece);
    if (!seen(o.y, s.h) || drop?.it.piece.id === it.piece.id) continue;
    const c = artOf(it);
    ctx.globalAlpha = dim; ctx.drawImage(c, o.x, o.y, s.w, s.h);
    const a = glow(it, now);
    if (a > 0.01) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * 0.62 * dim; ctx.drawImage(c, o.x, o.y, s.w, s.h); ctx.globalCompositeOperation = 'source-over'; }
  }
  ctx.globalAlpha = 1;

  if (mode !== 'design') drawSlot();
  if (mode === 'design' && !panel.hidden && !done) { drawDraft(now); if (!held) placeGrip(); }
  if (drop) drawFalling(now);
  for (const r of runs) { const o = origin(r.it); ctx.save(); ctx.translate(o.x, o.y); drawRun(ctx, r.it.piece, now - r.t0); ctx.restore(); }
  ctx.fillStyle = '#fffbd6';
  for (const s of sparks) { const d = (now - s.t0) / 1000; ctx.globalAlpha = 1 - d / 0.52; ctx.beginPath(); ctx.arc(s.x + s.vx * d, s.y + s.vy * d + 260 * d * d, 1.3, 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1;
}

/** Where the next piece goes: an open place on top of the wall. */
const slot = () => spot(wall.sky, 3);
function drawSlot() {
  const s = slot(), x = (s.col + shift(s.row)) * W, y = -(s.row + 1) * H;
  ctx.save();
  ctx.shadowColor = '#ffec17'; ctx.shadowBlur = 16 * dpr; ctx.strokeStyle = '#ffec17'; ctx.lineWidth = Math.max(1.6, 1.5 / cam.z); ctx.fillStyle = 'rgb(255 236 23 / 0.1)';
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.roundRect(x + i * W + 2, y + 2, W - 4, H - 4, 3.6); ctx.fill(); ctx.stroke(); }
  ctx.restore();
}
function drawFalling(now: number) {
  const d = drop!, p = d.it.piece, o = origin(d.it), ms = now - d.t0;
  if (ms < 0) return;
  ctx.save(); ctx.translate(o.x, o.y);
  const landed = drawDrop(ctx, artOf(d.it), p, d.it.row, ms, d.from);
  ctx.restore();
  for (; d.landed < landed; d.landed++) {
    const { c, r } = brickAt(p, d.landed), b = cell(p, d.it.row, c, r);
    for (let i = 0; i < 7; i++) sparks.push({ x: o.x + b.x + Math.random() * W, y: o.y + b.y + H, vx: (Math.random() - 0.5) * 210, vy: -40 - Math.random() * 110, t0: now });
  }
  if (landed === p.cols * p.rows) { const end = d.done; drop = null; end(); }
}

/* ───────── pointing at the wall ───────── */

const pts = new Map<number, { x: number; y: number }>();
let press = { x: 0, y: 0, t: 0, moved: false, id: -1 }, speed = { x: 0, y: 0, t: 0 };
const local = (e: PointerEvent | WheelEvent) => { const b = canvas.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
const brickUnder = (p: { x: number; y: number }) => { const r = Math.floor(-wy(p.y) / H); return { r, c: Math.floor(wx(p.x) / W - shift(r)) }; };

canvas.addEventListener('pointerdown', (e) => {
  if (e.button) return;
  const p = local(e);
  canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, p);
  if (pts.size === 1) { press = { ...p, t: e.timeStamp, moved: false, id: e.pointerId }; speed = { x: 0, y: 0, t: e.timeStamp }; if (mode !== 'design') goal = { ...cam }; } else press.moved = true;
});
canvas.addEventListener('pointermove', (e) => {
  const p = local(e), was = pts.get(e.pointerId);
  if (!was) { if (mode !== 'design') { const b = brickUnder(p); canvas.classList.toggle('is-over', at.has(`${b.c},${b.r}`) || onSlot(p)); } return; }
  if (mode === 'design') return;
  if (pts.size === 2) {
    const other = [...pts].find(([id]) => id !== e.pointerId)![1];
    const d0 = Math.hypot(was.x - other.x, was.y - other.y), d1 = Math.hypot(p.x - other.x, p.y - other.y);
    pts.set(e.pointerId, p);
    const mid = { x: (p.x + other.x) / 2, y: (p.y + other.y) / 2 };
    goal = { ...cam, x: cam.x - (p.x - was.x) / 2 / cam.z, y: cam.y - (p.y - was.y) / 2 / cam.z };
    if (d0 > 0) zoomAt(d1 / d0, mid.x, mid.y, true);
    return;
  }
  pts.set(e.pointerId, p);
  if (!press.moved && Math.hypot(p.x - press.x, p.y - press.y) < 8) return;
  if (!press.moved) { press.moved = true; explore(); canvas.classList.add('is-drag'); }
  const dx = (p.x - was.x) / cam.z, dy = (p.y - was.y) / cam.z, dt = Math.max(1, e.timeStamp - speed.t);
  speed = { x: speed.x * 0.6 + (dx / dt) * 0.4, y: speed.y * 0.6 + (dy / dt) * 0.4, t: e.timeStamp };
  go(hold({ x: cam.x - dx, y: cam.y - dy, z: cam.z }), true);
});
function lift(e: PointerEvent) {
  if (!pts.delete(e.pointerId)) return;
  canvas.classList.remove('is-drag');
  if (pts.size) return;
  if (press.moved) { if (mode === 'explore' && !still.matches && e.timeStamp - speed.t < 60) go(hold({ x: cam.x - speed.x * 190, y: cam.y - speed.y * 190, z: cam.z })); return; }
  if (e.type === 'pointerup') tap(local(e));
}
canvas.addEventListener('pointerup', lift);
canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  if (mode === 'design') return;
  const p = local(e), unit = e.deltaMode ? 30 : 1;
  if (e.ctrlKey || e.metaKey) return zoomAt(Math.exp(-e.deltaY * unit * 0.008), p.x, p.y, true);
  explore();
  go(hold({ ...goal, x: goal.x + (e.deltaX * unit) / cam.z, y: goal.y + (e.deltaY * unit) / cam.z }));
}, { passive: false });
canvas.addEventListener('keydown', (e) => {
  if (mode === 'design') return;
  const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (step) { explore(); go(hold({ ...goal, x: goal.x + (step[0] * 90) / cam.z, y: goal.y + (step[1] * 90) / cam.z })); }
  else if (e.key === '+' || e.key === '=') zoomAt(1.5, vw / 2, vh / 2);
  else if (e.key === '-') zoomAt(1 / 1.5, vw / 2, vh / 2);
  else if (e.key === 'Escape') goHome();
  else return;
  e.preventDefault();
});

function onSlot(p: { x: number; y: number }) {
  const s = slot(), x = sx((s.col + shift(s.row)) * W), y = sy(-(s.row + 1) * H), pad = Math.max(0, (48 - H * cam.z) / 2);
  return p.x > x && p.x < x + 3 * W * cam.z && p.y > y - pad && p.y < y + H * cam.z + pad / 2;
}
function tap(p: { x: number; y: number }) {
  const b = brickUnder(p);
  if (mode === 'design') {
    const c = b.c - ANCHOR, r = b.r - base;
    if ($('design').hidden || panel.hidden || c < 0 || r < 0 || c >= view || r >= MAX_ROWS) return;
    if (c >= draft.cols || r >= draft.rows) resize(Math.max(draft.cols, c + 1), Math.max(draft.rows, r + 1));
    return;
  }
  if (onSlot(p)) return openDesigner();
  const it = at.get(`${b.c},${b.r}`);
  if (it) show(it); else who.hidden = true;
}
function show(it: Placed) {
  if (W * cam.z < 44) { explore(); go(hold(focusOn(it, 74))); }
  const p = it.piece;
  who.replaceChildren(Object.assign(document.createElement('b'), { textContent: p.name || t.anon }), ...(p.msg ? [Object.assign(document.createElement('q'), { textContent: p.msg })] : []), Object.assign(document.createElement('span'), { textContent: t.bricks(p.cols * p.rows) }));
  who.hidden = false;
  light(it);
}
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-zoom]')) b.addEventListener('click', () => (b.dataset.zoom === 'home' ? goHome() : zoomAt(b.dataset.zoom === 'in' ? 1.6 : 1 / 1.6, vw / 2, vh / 2)));

/* ───────── the designer ───────── */

let done: Placed | null = null; // the piece just placed, while its panel is open
let back: HTMLElement | null = null;
function step(id: 'design' | 'details' | 'done' | null) {
  panel.hidden = !id;
  for (const s of ['design', 'details', 'done']) $(s).hidden = s !== id;
  grip.hidden = id !== 'design';
  if (id) { $(id).querySelector<HTMLElement>('h2')!.focus({ preventScroll: true }); panel.scrollTop = 0; }
}
function openDesigner() {
  back = document.activeElement as HTMLElement;
  done = null; who.hidden = true;
  base = wall.top + 1; base += base & 1; // an even course, so the bond is always the same
  setMode('design'); step('design'); update(false);
}
function closeDesigner() { step(null); done = null; goHome(); (back?.isConnected ? back : $('cta')).focus({ preventScroll: true }); }

$('cta').addEventListener('click', openDesigner);
for (const b of document.querySelectorAll('[data-close]')) b.addEventListener('click', closeDesigner);
panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDesigner(); });
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-step]')) b.addEventListener('click', () => { const by = Number(b.dataset.by); resize(draft.cols + (b.dataset.step === 'cols' ? by : 0), draft.rows + (b.dataset.step === 'rows' ? by : 0)); });

const text = $<HTMLInputElement>('text');
text.addEventListener('input', (e) => {
  if ((e as InputEvent).isComposing) return;
  const v = cleanText(text.value);
  if (text.value.toLocaleUpperCase('ro') !== v) text.value = v;
  if (!touched) want = { cols: 1, rows: 1 }; // letters set the size until the person drags it
  draft.text = v.trimEnd();
  update();
});
text.addEventListener('compositionend', () => text.dispatchEvent(new Event('input')));
if (matchMedia('(pointer: coarse)').matches) for (const [ev, on] of [['focus', true], ['blur', false]] as const) text.addEventListener(ev, () => { document.documentElement.classList.toggle('is-typing', on); if (mode === 'design') go(designView()); });
text.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); text.blur(); } });
visualViewport?.addEventListener('resize', () => { const v = visualViewport!; keyboard = v.scale > 1.01 ? 0 : Math.max(0, Math.round(innerHeight - v.height - v.offsetTop)); panel.style.setProperty('--kb', `${-keyboard}px`); if (mode === 'design') go(designView()); });

for (const name of ['pattern', 'palette'] as const) for (const i of document.querySelectorAll<HTMLInputElement>(`input[name='${name}']`)) {
  i.checked = i.value === draft[name];
  i.addEventListener('change', () => { if (name === 'pattern') draft.pattern = i.value as Pattern; else draft.palette = i.value as Palette; swatches(); update(); });
}
function swatches() {
  const paint = (c: HTMLCanvasElement, p: Partial<Piece>) => {
    const w = c.clientWidth || 46, h = c.clientHeight || 44, q: Piece = { ...draft, text: '', name: '', cols: 2, rows: 3, ...p };
    const s = sizeOf(q), k = Math.max((w * dpr) / s.w, (h * dpr) / s.h), b = bitmap(q, 0, k);
    c.width = w * dpr; c.height = h * dpr;
    c.getContext('2d')!.drawImage(b, (c.width - b.width) / 2, (c.height - b.height) / 2);
  };
  for (const p of PATTERNS) paint(document.querySelector(`[data-pattern='${p}']`)!, { pattern: p });
  for (const p of PALETTES) paint(document.querySelector(`[data-palette='${p}']`)!, { palette: p, pattern: 'plain', text: 'A', cols: 1, rows: 1 });
}

/* the grip: the corner of the piece, dragged */
let hand = { x: 0, y: 0 };
grip.addEventListener('pointerdown', (e) => {
  if (e.button) return;
  grip.setPointerCapture(e.pointerId);
  const g = grip.getBoundingClientRect();
  hand = { x: e.clientX - g.left - g.width / 2, y: e.clientY - g.top - g.height / 2 };
  held = true; grip.classList.add('is-held'); wake();
});
grip.addEventListener('pointermove', (e) => {
  if (!held) return;
  const b = stage.getBoundingClientRect();
  const x = Math.min(vw - 20, Math.max(20, e.clientX - b.left - hand.x)), y = Math.min(vh, Math.max(20, e.clientY - b.top - hand.y));
  placeGrip(x, y);
  const rows = Math.min(MAX_ROWS, Math.max(1, Math.round(-wy(y + OUT) / H - base)));
  const cols = Math.min(view, Math.max(1, Math.round(wx(x - OUT) / W - ANCHOR - (rows > 1 ? 0.5 : 0))));
  if (cols !== want.cols || rows !== want.rows) resize(cols, rows);
});
const release = () => { if (!held) return; held = false; grip.classList.remove('is-held'); update(); };
grip.addEventListener('pointerup', release);
grip.addEventListener('pointercancel', release);
grip.addEventListener('keydown', (e) => {
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
  if (d) { e.preventDefault(); resize(draft.cols + d[0], draft.rows + d[1]); }
});

const name = $<HTMLInputElement>('name'), msg = $<HTMLInputElement>('msg');
name.addEventListener('input', () => { draft.name = name.value.trim(); wake(); });
$('design').addEventListener('submit', (e) => { e.preventDefault(); step('details'); go(designView()); });
$('back').addEventListener('click', () => { step('design'); go(designView()); });

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
$('details').addEventListener('submit', async (e) => {
  e.preventDefault();
  // shortcut: no payment, no backend; the piece stays in this browser until Stripe and storage exist
  const p = toPiece({ ...draft, name: name.value, msg: msg.value, id: `m${Date.now().toString(36)}`, seed: 1 + Math.floor(Math.random() * 1e6) })!;
  mine.push(p);
  try { localStorage.setItem(KEY, JSON.stringify(mine)); } catch { /* the wall still works for this visit */ }
  rebuild();
  const it = wall.items.find((i) => i.piece.id === p.id)!;
  step(null);
  const shown = () => {
    light(it);
    setTimeout(() => finish(it), still.matches ? 0 : runTime(p) + 350);
  };
  if (still.matches) { go(focusOn(it)); return shown(); }
  drop = { it, t0: Infinity, from: 0, landed: 0, done: shown };
  go(focusOn(it));
  await wait(620);
  drop.from = (vh / goal.z) * 0.7;
  drop.t0 = performance.now();
  wake();
  // a hidden tab draws no frames; the end must still come
  setTimeout(() => { if (drop?.it === it && document.hidden) { drop = null; shown(); } }, dropTime(p) + 400);
});

let clip: File | null = null;
async function finish(it: Placed) {
  const p = it.piece, n = p.cols * p.rows, btn = $<HTMLButtonElement>('clip');
  done = it; clip = null;
  $('done-p').textContent = t.doneP(n, money(n, locale));
  btn.disabled = true; btn.textContent = t.clipWait; $('link').textContent = t.link; $('link-out').hidden = true;
  step('done'); go(focusOn(it));
  const made = await record(p, t.clipBy(p.name)).catch(() => null);
  if (done !== it) return;
  clip = made;
  btn.disabled = !clip;
  btn.textContent = !clip ? t.clipNone : canShare(clip) ? t.clipShare : t.clipSave;
}
// a phone gets the share sheet, a computer gets the file
const canShare = (f: File) => matchMedia('(pointer: coarse)').matches && !!navigator.canShare?.({ files: [f] });
$('clip').addEventListener('click', async () => {
  if (!clip) return;
  if (canShare(clip)) { await navigator.share({ files: [clip] }).catch(() => {}); return; }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(clip), download: clip.name });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
});
$('link').addEventListener('click', async () => {
  const url = `${location.origin}${location.pathname}#${encode(done!.piece)}`;
  try { await navigator.clipboard.writeText(url); $('link').textContent = t.copied; } catch { $('link-out').textContent = `${t.copyFail} ${url}`; $('link-out').hidden = false; }
});
$('again').addEventListener('click', () => {
  Object.assign(draft, { text: '', seed: 1 + Math.floor(Math.random() * 1e6) }); text.value = ''; msg.value = '';
  want = { cols: 3, rows: 1 }; touched = false;
  openDesigner();
});

const how = $<HTMLDialogElement>('how');
document.querySelector('[data-how]')!.addEventListener('click', () => how.showModal());
if (!('closedBy' in HTMLDialogElement.prototype)) how.addEventListener('pointerup', (e) => { const r = how.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) how.close(); });

/* ───────── start ───────── */

function measure() {
  vw = stage.clientWidth; vh = stage.clientHeight; dpr = Math.min(2.5, devicePixelRatio || 1);
  canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
  if (mode === 'home') go(home(), true);
  else if (mode === 'design') { fitView(); go(done ? focusOn(done) : designView(), true); }
  else go(hold(goal), true);
  draw(performance.now()); // resizing clears the canvas: redraw before the browser paints
}
rebuild();
// canvas text needs the font loaded first, both files
await Promise.allSettled([document.fonts.load('800 expanded 20px "Anek Latin"', 'AȘ'), document.fonts.load('700 semi-condensed 20px "Anek Latin"', 'aș')]);
new ResizeObserver(measure).observe(stage);
new ResizeObserver(() => { if (mode === 'design' && !panel.hidden) go(done ? focusOn(done) : designView()); }).observe(panel);
measure(); swatches(); update(false);
const target = linked && wall.items.find((i) => i.piece.id === (guest?.id ?? linked.id));
if (target) { setMode('explore'); go(hold(focusOn(target, 74)), true); show(target); } else {
  // opening: the light goes on from the open place outwards, once
  const s = slot();
  if (!still.matches) waves.push({ x: (s.col + 1.5) * W, y: -s.row * H, t0: performance.now() + 250, reach: 2200, power: 0.8 });
  wake();
}
