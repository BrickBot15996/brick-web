/** The donor's clip: their piece being built and switched on, 1080 × 1920 for Stories. Recorded in real time in the browser. */
import { bitmap, blank, COLOURS, drawDrop, drawRun, dropTime, font, H, PULSE_TAIL, runTime, sizeOf, W } from '../lib/draw';
import type { Piece } from '../lib/design';

const TYPES = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];

export async function record(p: Piece, line: string): Promise<File | null> {
  const type = 'MediaRecorder' in window ? TYPES.find((t) => MediaRecorder.isTypeSupported(t)) : undefined;
  const c = document.createElement('canvas');
  if (!type || !c.captureStream) return null;
  c.width = 1080; c.height = 1920;
  const ctx = c.getContext('2d')!;
  const { w, h } = sizeOf(p);
  const z = Math.min(920 / w, 700 / h, 5.4);
  const art = bitmap(p, 0, z);
  const x = (1080 - w * z) / 2, y = 1180 - h * z;
  const built = 500 + dropTime(p), total = built + 250 + runTime(p) * 2 + PULSE_TAIL + 900;

  // the wall it lands on, fading into the dark
  const ground = document.createElement('canvas');
  ground.width = 1080; ground.height = 1920;
  const g = ground.getContext('2d')!;
  g.translate(x, y + h * z); g.scale(z, z);
  for (let r = 0; r * H * z < 1920 - y; r++) for (let i = -Math.ceil(x / z / W) - 1; i * W < 1080 / z; i++) blank(g, (i + (r & 1 ? 0 : 0.5)) * W, r * H);
  g.setTransform(1, 0, 0, 1, 0, 0);
  const dark = g.createLinearGradient(0, 1180, 0, 1920);
  dark.addColorStop(0, 'rgb(0 0 0 / 0)'); dark.addColorStop(1, 'rgb(0 0 0 / 0.92)');
  g.fillStyle = dark; g.fillRect(0, 1180, 1080, 740);

  const draw = (ms: number) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 1080, 1920);
    ctx.drawImage(ground, 0, 0);
    ctx.save(); ctx.translate(x, y); ctx.scale(z, z);
    drawDrop(ctx, art, p, 0, ms - 500, y / z + h);
    const run = ms - built - 250;
    if (run > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5 * Math.max(0, 1 - run / (runTime(p) + PULSE_TAIL)); ctx.drawImage(art, 0, 0, w, h); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; drawRun(ctx, p, run / 1.6); }
    ctx.restore();
    const a = Math.min(1, Math.max(0, (ms - built - 200) / 500));
    ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.fillStyle = '#f4f1e8'; ctx.font = font(64); ctx.fillText(line, 540, 330 + (1 - a) * 24, 960);
    ctx.fillStyle = COLOURS.night.fg; ctx.font = font(44, 'semi-expanded', 700); ctx.fillText('brickbot.ro · FTC 15996', 540, 412, 960);
    ctx.globalAlpha = 1;
  };

  draw(0);
  const rec = new MediaRecorder(c.captureStream(30), { mimeType: type, videoBitsPerSecond: 6_000_000 });
  const parts: Blob[] = [];
  rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
  const stopped = new Promise<boolean>((done) => { rec.onstop = () => done(true); rec.onerror = () => done(false); });
  rec.start();
  const t0 = performance.now();
  // a timer, not animation frames, so a hidden tab still finishes the clip
  const timer = setInterval(() => { const ms = performance.now() - t0; draw(ms); if (ms >= total) { clearInterval(timer); if (rec.state !== 'inactive') rec.stop(); } }, 33);
  const ok = await stopped;
  clearInterval(timer);
  const mime = type.split(';')[0];
  return ok && parts.length ? new File(parts, `brickbot-${p.id}.${mime.endsWith('mp4') ? 'mp4' : 'webm'}`, { type: mime }) : null;
}
