/** A donor's piece of the wall: what it says, how it looks and how many bricks it takes. Shared by the page, the clip and the tests. */
export type Locale = 'en' | 'ro';
export const PATTERNS = ['current', 'hearts', 'gears', 'wave', 'tape', 'rings', 'plain'] as const;
export const PALETTES = ['night', 'sun', 'wine', 'chalk', 'ember', 'steel'] as const;
export type Pattern = (typeof PATTERNS)[number];
export type Palette = (typeof PALETTES)[number];

export interface Piece {
  id: string; seed: number; cols: number; rows: number;
  text: string; pattern: Pattern; palette: Palette; name: string; msg: string;
}

export const MAX_COLS = 12;
export const MAX_ROWS = 4;
export const MAX_TEXT = 24;
const PRICE = { en: 5, ro: 25 };

export function money(bricks: number, locale: Locale): string {
  const n = (bricks * PRICE[locale]).toLocaleString(locale === 'ro' ? 'ro-RO' : 'en-GB', { useGrouping: 'always' } as Intl.NumberFormatOptions);
  return locale === 'ro' ? `${n}\u00a0RON` : `€${n}`;
}

/** Big letters: capitals the self-hosted font has (CLAUDE.md §12); other accents lose their mark, anything else is dropped. */
export function cleanText(s: string): string {
  return [...s.toLocaleUpperCase('ro').replace(/Ş/g, 'Ș').replace(/Ţ/g, 'Ț')]
    .map((c) => (/[A-Z0-9ĂÂÎȘȚ &!?.+-]/.test(c) ? c : c.normalize('NFD').replace(/[^A-Z]/g, '')))
    .join('').replace(/ {2,}/g, ' ').trimStart().slice(0, MAX_TEXT);
}

/** One letter per brick, words kept whole when they fit, at most MAX_COLS bricks per line. */
export function lines(text: string): string[] {
  const out: string[] = [];
  for (let word of text.trim().split(' ').filter(Boolean)) {
    const last = out.at(-1);
    if (last !== undefined && last.length + 1 + word.length <= MAX_COLS) { out[out.length - 1] = `${last} ${word}`; continue; }
    for (; word.length > MAX_COLS; word = word.slice(MAX_COLS)) out.push(word.slice(0, MAX_COLS));
    out.push(word);
  }
  return out;
}

/** The smallest piece that holds the letters. */
export function need(text: string): { cols: number; rows: number } {
  const l = lines(text);
  return { cols: Math.max(1, ...l.map((x) => x.length)), rows: Math.max(1, l.length) };
}

const clamp = (n: unknown, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(Number(n)) || lo));
const str = (s: unknown, max: number) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, max) : '');

/** Untrusted input (a shared link, localStorage) → a valid piece. */
export function toPiece(x: unknown): Piece | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  const text = cleanText(str(o.text, MAX_TEXT)).trimEnd();
  const min = need(text);
  return {
    id: str(o.id, 40) || 'shared', seed: clamp(o.seed, 1, 1e9),
    cols: clamp(o.cols, min.cols, MAX_COLS), rows: clamp(o.rows, min.rows, MAX_ROWS), text,
    pattern: PATTERNS.find((p) => p === o.pattern) ?? 'plain', palette: PALETTES.find((p) => p === o.palette) ?? 'night',
    name: str(o.name, 24), msg: str(o.msg, 80),
  };
}

export const encode = (p: Piece): string => encodeURIComponent(JSON.stringify(p));
export function decode(s: string): Piece | null {
  try { return toPiece(JSON.parse(decodeURIComponent(s))); } catch { return null; }
}
