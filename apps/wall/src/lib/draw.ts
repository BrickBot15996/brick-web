/** Everything drawn on a canvas: bricks, patterns, letters, lightning and the drop. World units: one brick is W × H. */
import { lines, type Palette, type Piece } from './design.ts';
import { rng } from './sample.ts';

export const W = 56;
export const H = 32;
const JOINT = 2.2;
const R = 3.6;
type Ctx = CanvasRenderingContext2D;

/** bg: the brick; fg: letters and pattern. Brand colours only: exact yellow, burgundy (and its lit tone), ink, blacks. */
export const COLOURS: Record<Palette, { bg: string; fg: string }> = {
  night: { bg: '#24221d', fg: '#ffec17' },
  sun: { bg: '#ffec17', fg: '#000000' },
  wine: { bg: '#740c26', fg: '#f4f1e8' },
  chalk: { bg: '#f4f1e8', fg: '#4c0414' },
  ember: { bg: '#4c0414', fg: '#ffec17' },
  steel: { bg: '#4a463d', fg: '#f4f1e8' },
};
export const font = (px: number, width = 'expanded', weight = 800) => `${weight} ${width} ${px}px "Anek Latin", "Anek Latin Fallback", sans-serif`;

/** Running bond: every other course sits half a brick to the right. */
export const shift = (row: number) => (row & 1) / 2;
export const leftOf = (p: Piece, base: number) => (p.rows > 1 ? 0 : shift(base));
export const sizeOf = (p: Piece) => ({ w: (p.cols + (p.rows > 1 ? 0.5 : 0)) * W, h: p.rows * H });
/** A brick inside its piece; r counts from the bottom. */
export const cell = (p: Piece, base: number, c: number, r: number) => ({ x: (c + shift(base + r) - leftOf(p, base)) * W, y: (p.rows - 1 - r) * H });

const noise = (a: number, b: number, c: number) => { const s = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return s - Math.floor(s); };

function face(path: Path2D | Ctx, x: number, y: number, w = W) { path.roundRect(x + JOINT / 2, y + JOINT / 2, w - JOINT, H - JOINT, R); }

/** Light and wear on one brick, over whatever it carries. */
function bevel(ctx: Ctx, x: number, y: number, tone: number, w = W) {
  const g = ctx.createLinearGradient(0, y, 0, y + H);
  g.addColorStop(0, 'rgb(255 255 255 / 0.13)'); g.addColorStop(0.45, 'rgb(255 255 255 / 0)'); g.addColorStop(1, 'rgb(0 0 0 / 0.26)');
  ctx.fillStyle = g; ctx.beginPath(); face(ctx, x, y, w); ctx.fill();
  if (tone > 0) { ctx.fillStyle = `rgb(0 0 0 / ${tone})`; ctx.beginPath(); face(ctx, x, y, w); ctx.fill(); }
  ctx.lineWidth = 1; ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgb(255 255 255 / 0.3)'; ctx.beginPath(); ctx.moveTo(x + R + 1, y + JOINT / 2 + 0.6); ctx.lineTo(x + w - R - 1, y + JOINT / 2 + 0.6); ctx.stroke();
  ctx.strokeStyle = 'rgb(0 0 0 / 0.4)'; ctx.beginPath(); ctx.moveTo(x + R + 1, y + H - JOINT / 2 - 0.6); ctx.lineTo(x + w - R - 1, y + H - JOINT / 2 - 0.6); ctx.stroke();
}

/** The wall's own bricks: under overhangs and at the ends of the shifted courses. */
export function blank(ctx: Ctx, x: number, y: number, w = W) {
  ctx.fillStyle = '#141310'; ctx.beginPath(); face(ctx, x, y, w); ctx.fill();
  bevel(ctx, x, y, noise(x, y, 3) * 0.3, w);
}

export function course(ctx: Ctx, y: number, w: number, label: string) {
  ctx.fillStyle = COLOURS.ember.bg; ctx.beginPath(); face(ctx, 0, y, w); ctx.fill();
  bevel(ctx, 0, y, 0, w);
  ctx.font = font(15); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = COLOURS.ember.fg;
  ctx.fillText(label, w / 2, y + H / 2 + 5.4);
}

/* ───────── patterns: one drawing across the whole piece ───────── */

type Pt = [number, number];
/** A lightning path from x0 to x1. Seeded by position, so a longer piece continues the same strike. */
export function strike(x0: number, x1: number, y: number, amp: number, seed: number): Pt[] {
  const pts: Pt[] = [[x0, y]];
  const step = 13;
  for (let i = 1; x0 + i * step < x1; i++) pts.push([x0 + i * step + (noise(seed, i, 1) - 0.5) * 9, y + (noise(seed, i, 2) - 0.5) * 2 * amp * (i % 2 ? 1 : 0.5) * (i % 4 < 2 ? 1 : -1)]);
  pts.push([x1, y]);
  return pts;
}
function fork(from: Pt, len: number, dir: number, seed: number): Pt[] {
  const pts: Pt[] = [from];
  for (let i = 1; i <= 4; i++) pts.push([from[0] + (len * i) / 4 + (noise(seed, i, 5) - 0.5) * 8, from[1] + dir * ((len * 0.62 * i) / 4) + (noise(seed, i, 6) - 0.5) * 7]);
  return pts;
}
const trace = (ctx: Ctx, pts: Pt[]) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); };
function current(ctx: Ctx, pts: Pt[], colour: string, k = 1) {
  ctx.lineJoin = 'miter'; ctx.lineCap = 'round'; ctx.strokeStyle = colour;
  for (const [w, a] of [[9, 0.12], [5, 0.25], [2.2, 1]] as const) { ctx.save(); ctx.globalAlpha *= a; ctx.lineWidth = w * k; trace(ctx, pts); ctx.stroke(); ctx.restore(); }
}

const BOLT: Pt[] = [[0.62, 0], [0.12, 0.57], [0.44, 0.57], [0.34, 1], [0.88, 0.4], [0.55, 0.4]];
export function boltIcon(ctx: Ctx, x: number, y: number, s: number) {
  ctx.beginPath(); BOLT.forEach(([a, b], i) => (i ? ctx.lineTo(x + a * s, y + b * s) : ctx.moveTo(x + a * s, y + b * s))); ctx.closePath(); ctx.fill();
}
function heart(ctx: Ctx, cx: number, cy: number, s: number) {
  const k = s / 2;
  ctx.beginPath(); ctx.moveTo(cx, cy + k * 0.95);
  ctx.bezierCurveTo(cx - k * 1.75, cy - k * 0.15, cx - k * 0.95, cy - k * 1.45, cx, cy - k * 0.45);
  ctx.bezierCurveTo(cx + k * 0.95, cy - k * 1.45, cx + k * 1.75, cy - k * 0.15, cx, cy + k * 0.95); ctx.fill();
}
function gear(ctx: Ctx, cx: number, cy: number, r: number, turn: number) {
  const n = Math.max(8, Math.round(r / 3.4));
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * Math.PI * 2, s = (Math.PI * 2) / n;
    for (const [t, q] of [[-0.29, 0.8], [-0.17, 1], [0.17, 1], [0.29, 0.8]] as const) ctx.lineTo(cx + Math.cos(a + s * t) * r * q, cy + Math.sin(a + s * t) * r * q);
  }
  ctx.closePath();
  ctx.moveTo(cx + r * 0.34, cy); ctx.arc(cx, cy, r * 0.34, 0, Math.PI * 2, true); ctx.fill('evenodd');
}

function pattern(ctx: Ctx, p: Piece, w: number, h: number) {
  const { fg } = COLOURS[p.palette];
  const bricks = p.cols * p.rows;
  ctx.fillStyle = fg; ctx.strokeStyle = fg;
  switch (p.pattern) {
    case 'current': {
      if (bricks === 1) { boltIcon(ctx, w / 2 - 12, h / 2 - 12, 24); break; }
      for (let i = 0; i < Math.ceil(p.rows / 2); i++) {
        const y = p.rows < 3 ? h / 2 : h * (0.3 + 0.4 * i);
        const main = strike(-6, w + 6, y, 9 + p.rows * 5, p.seed + i * 77);
        const r = rng(p.seed + i);
        for (let x = 0; p.rows > 1 && x < w; x += 78) {
          const at = main[Math.min(main.length - 2, 1 + Math.floor((x + r() * 60) / 13))];
          current(ctx, fork(at, 26 + r() * p.rows * 14, r() > 0.5 ? 1 : -1, p.seed + x), fg, 0.62);
        }
        current(ctx, main, fg, 0.85 + p.rows * 0.22);
      }
      break;
    }
    case 'hearts': {
      const s = h * (p.rows > 1 ? 0.84 : 0.7), gap = Math.max(W, s * 1.24);
      for (let i = -Math.ceil(w / gap); i <= w / gap; i++) {
        const x = w / 2 + (i + (p.rows === 1 && p.cols % 2 === 0 ? 0.5 : 0)) * gap;
        heart(ctx, x, h / 2, p.rows > 1 && i & 1 ? s * 0.6 : s);
      }
      break;
    }
    case 'gears': {
      const r = p.rows > 1 ? h * 0.47 : 13.2;
      if (p.rows === 1) { for (let c = 0; c < p.cols; c++) gear(ctx, (c + 0.5) * W, h / 2, r, c * 0.3); break; }
      const small = r * 0.62;
      for (let x = r * 0.86, i = 0; x - r < w; i++) { const q = i & 1 ? small : r; gear(ctx, x, i & 1 ? h * 0.66 : h * 0.5, q, i * 0.21); x += (r + small) * 0.9; }
      break;
    }
    case 'wave': {
      const n = p.rows + 1;
      for (let i = 0; i < n; i++) {
        const y0 = h * ((i + 0.75) / (n + 0.35)), amp = 4 + p.rows * 3;
        ctx.globalAlpha = 0.25 + (0.75 * (i + 1)) / n;
        ctx.beginPath(); ctx.moveTo(0, h);
        for (let x = 0; x <= w + 4; x += 4) ctx.lineTo(x, y0 + Math.sin(x / (22 + p.rows * 7) + i * 1.9 + p.seed) * amp);
        ctx.lineTo(w, h); ctx.fill();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'tape':
      for (let x = -h; x < w; x += 34) { ctx.beginPath(); ctx.moveTo(x, h); ctx.lineTo(x + h, 0); ctx.lineTo(x + h + 17, 0); ctx.lineTo(x + 17, h); ctx.fill(); }
      break;
    case 'rings':
      ctx.lineWidth = 4.5;
      for (let r = 5; r < Math.hypot(w, h) / 2; r += 12) { ctx.globalAlpha = Math.max(0.28, 1 - (r / (w + h)) * 1.3); ctx.beginPath(); ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2); ctx.stroke(); }
      ctx.globalAlpha = 1;
      break;
  }
}

/** Which brick carries which letter: "c,r" → letter. The block of letters sits in the middle of the piece. */
export function letters(p: Piece): Map<string, string> {
  const out = new Map<string, string>();
  const ls = lines(p.text);
  const first = Math.floor((p.rows - ls.length) / 2);
  ls.forEach((l, i) => [...l].forEach((ch, j) => { if (ch !== ' ') out.set(`${Math.floor((p.cols - l.length) / 2) + j},${p.rows - 1 - first - i}`, ch); }));
  return out;
}

/** The whole piece at 0,0 in world units. */
export function drawPiece(ctx: Ctx, p: Piece, base: number) {
  const { w, h } = sizeOf(p);
  const { bg, fg } = COLOURS[p.palette];
  const big = letters(p);
  const each = (fn: (x: number, y: number, c: number, r: number) => void) => { for (let r = 0; r < p.rows; r++) for (let c = 0; c < p.cols; c++) { const at = cell(p, base, c, r); fn(at.x, at.y, c, r); } };
  const all = new Path2D();
  each((x, y) => face(all, x, y));
  ctx.fillStyle = bg; ctx.fill(all);
  ctx.save(); ctx.clip(all); pattern(ctx, p, w, h); ctx.restore();
  // letters stand on their own quiet brick, with the pattern only just showing through
  ctx.save(); ctx.globalAlpha = 0.86; ctx.fillStyle = bg; ctx.beginPath();
  each((x, y, c, r) => { if (big.has(`${c},${r}`)) face(ctx, x, y); });
  ctx.fill(); ctx.restore();
  ctx.font = font(27); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  each((x, y, c, r) => {
    const ch = big.get(`${c},${r}`);
    if (!ch) return;
    const mark = /[ĂÂÎ]/.test(ch) ? 9.5 : /[ȘȚ]/.test(ch) ? 4.6 : 0; // smaller, with room for the mark above or below
    if (mark) ctx.font = font(22);
    ctx.fillStyle = fg; ctx.fillText(ch, x + W / 2, y + H / 2 + (mark || 9.2));
    if (mark) ctx.font = font(27);
  });
  each((x, y, c, r) => bevel(ctx, x, y, noise(p.seed, c, r) * 0.13));
  if (!big.size && p.name) {
    ctx.font = font(7.6, 'semi-condensed', 700); ctx.textAlign = 'left';
    const tw = Math.min(ctx.measureText(p.name).width, W - 14), at = cell(p, base, 0, 0);
    ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(at.x + 4, at.y + H - 13.4, tw + 6, 10, 2.4); ctx.fill();
    ctx.fillStyle = fg; ctx.fillText(p.name, at.x + 7, at.y + H - 5.9, W - 14);
  }
}

/** The piece as a bitmap, so the wall can be panned without redrawing every brick. */
export function bitmap(p: Piece, base: number, scale: number): HTMLCanvasElement {
  const { w, h } = sizeOf(p);
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * scale); c.height = Math.ceil(h * scale);
  const ctx = c.getContext('2d')!;
  ctx.scale(scale, scale);
  drawPiece(ctx, p, base);
  return c;
}

/** One brick cut out of the piece's bitmap, drawn at its place plus dy, scaled around its centre. */
export function drawBrick(ctx: Ctx, art: HTMLCanvasElement, p: Piece, base: number, c: number, r: number, dy = 0, k = 1) {
  const at = cell(p, base, c, r), s = art.width / sizeOf(p).w;
  const w = W * k, h = H * k;
  ctx.drawImage(art, at.x * s, at.y * s, W * s, H * s, at.x + (W - w) / 2, at.y + (H - h) / 2 + dy, w, h);
}

/* ───────── the drop: bricks land one after another ───────── */

const FALL = 380;
const beat = (n: number) => Math.min(95, 1500 / n);
export const dropTime = (p: Piece) => FALL + beat(p.cols * p.rows) * (p.cols * p.rows - 1);
const orderOf = (p: Piece, c: number, r: number) => r * p.cols + (r & 1 ? p.cols - 1 - c : c);
/** Draws the piece `ms` into its drop; returns the bricks that have landed. */
export function drawDrop(ctx: Ctx, art: HTMLCanvasElement, p: Piece, base: number, ms: number, from: number): number {
  let landed = 0;
  for (let r = 0; r < p.rows; r++) for (let c = 0; c < p.cols; c++) {
    const t = (ms - orderOf(p, c, r) * beat(p.cols * p.rows)) / FALL;
    if (t < 0) continue;
    if (t >= 1) landed++;
    drawBrick(ctx, art, p, base, c, r, t >= 1 ? 0 : -from * (1 - t * t));
  }
  return landed;
}
export function brickAt(p: Piece, i: number): { c: number; r: number } {
  const r = Math.floor(i / p.cols), c = i % p.cols;
  return { r, c: r & 1 ? p.cols - 1 - c : c };
}

/* ───────── switching on: lightning runs the length of the piece ───────── */

export const runTime = (p: Piece) => 260 + p.cols * 75;
export const PULSE_TAIL = 620;
/** Lightning `ms` after the piece was switched on, at 0,0. More bricks: a longer run and more branches. */
export function drawRun(ctx: Ctx, p: Piece, ms: number) {
  const { w, h } = sizeOf(p);
  const run = runTime(p);
  if (ms < 0 || ms > run + PULSE_TAIL) return;
  const x = w * Math.min(1, ms / run), fade = ms < run ? 1 : 1 - (ms - run) / PULSE_TAIL;
  const seed = p.seed + Math.floor(ms / 90); // the strike changes shape, its brightness does not flicker
  const main = strike(-4, x + 1, h / 2, 6 + p.rows * 4, seed);
  ctx.save();
  ctx.globalAlpha = fade * fade;
  for (let i = 0; i < Math.floor((p.cols * p.rows) / 3); i++) {
    const at = main[Math.floor(noise(seed, i, 9) * main.length)];
    current(ctx, fork(at, 18 + p.rows * 15 * noise(seed, i, 8), noise(seed, i, 7) > 0.5 ? 1 : -1, seed + i), '#ffec17', 0.6);
  }
  current(ctx, main, '#ffec17', 1.5); current(ctx, main, '#fffbd6', 0.7);
  ctx.restore();
}
