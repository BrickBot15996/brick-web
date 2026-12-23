/** Made-up donors for the prototype. The same count always gives the same wall. */
import { PALETTES, PATTERNS, type Palette, type Pattern, type Piece } from './design.ts';
import type { Season } from './pack.ts';

const NAMES = ['Ana', 'Andrei', 'Ioana', 'Matei', 'Elena', 'Radu', 'Maria', 'Vlad', 'Ilinca', 'Tudor', 'Bunica', 'Mihai', 'Daria', 'Luca', 'Sofia', 'Ștefan', 'Irina', 'Paul', 'Teo', 'Alex', 'Bianca', 'Victor', 'Oana', 'Dan', 'Clasa 11B', 'Ema', 'Rareș', 'Nelu', 'Carmen', 'David'];
const MSGS = ['', '', '', 'Go BrickBot!', 'Hai la Houston!', 'For the next world record', 'Mândri de voi', 'From a former member', 'Pentru Andrei și echipa lui', 'Keep building'];

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function sample(count: number): Season[] {
  const r = rng(15996);
  const pick = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)];
  const pieces = Array.from({ length: count }, (_, i): Piece => {
    const name = pick(NAMES);
    const big = name.toLocaleUpperCase('ro');
    const kind = r();
    const pattern: Pattern = pick(PATTERNS.slice(0, 6));
    const palette: Palette = r() < 0.3 ? 'night' : pick(PALETTES);
    const base = { id: `s${i}`, seed: 1 + Math.floor(r() * 1e6), name, msg: pick(MSGS), pattern, palette };
    if (kind < 0.46) return { ...base, text: '', cols: 1 + Math.floor(r() * 2.4), rows: 1 };
    if (kind < 0.86) return { ...base, text: big, cols: big.length, rows: 1 };
    if (kind < 0.94) return { ...base, text: big, cols: Math.min(12, big.length + 2), rows: 3 };
    return { ...base, text: '', cols: 4 + Math.floor(r() * 4), rows: 2 + Math.floor(r() * 2) };
  });
  // A young wall has one season; a bigger one shows how the layers stack.
  const cut = count > 40 ? Math.round(count * 0.5) : 0;
  const now = { label: 'BIOBUZZ 2026–27', pieces: pieces.slice(cut) };
  return cut ? [{ label: 'DECODE 2025–26', pieces: pieces.slice(0, cut) }, now] : [now];
}
