/** Where pieces go: each one rests on the wall at the lowest spot that fits. Gaps under an overhang become plain bricks. */
import type { Piece } from './design.ts';

export const COLS = 16;
export interface Placed { piece: Piece; col: number; row: number }
export interface Season { label: string; pieces: Piece[] }
export interface Wall { items: Placed[]; blanks: { col: number; row: number }[]; courses: { row: number; label: string }[]; sky: number[]; top: number }

export function spot(sky: number[], cols: number): { col: number; row: number } {
  let best = { col: 0, row: 0, score: Infinity };
  for (let col = 0; col + cols <= COLS; col++) {
    const under = sky.slice(col, col + cols);
    const row = Math.max(...under);
    const score = row * 3 + under.reduce((sum, h) => sum + row - h, 0);
    if (score < best.score) best = { col, row, score };
  }
  return { col: best.col, row: best.row };
}

export function build(seasons: Season[]): Wall {
  const wall: Wall = { items: [], blanks: [], courses: [], sky: Array(COLS).fill(0), top: 0 };
  const raise = (col: number, cols: number, row: number, to: number) => {
    for (let c = col; c < col + cols; c++) {
      for (let r = wall.sky[c]; r < row; r++) wall.blanks.push({ col: c, row: r });
      wall.sky[c] = to;
    }
  };
  for (const s of seasons) {
    const level = Math.max(...wall.sky);
    raise(0, COLS, level, level + 1);
    wall.courses.push({ row: level, label: s.label });
    for (const piece of s.pieces) {
      const at = spot(wall.sky, piece.cols);
      raise(at.col, piece.cols, at.row, at.row + piece.rows);
      wall.items.push({ piece, ...at });
    }
  }
  wall.top = Math.max(...wall.sky);
  return wall;
}
