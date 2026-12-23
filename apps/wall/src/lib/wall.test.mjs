import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanText, decode, encode, lines, money, need, toPiece } from './design.ts';
import { build, COLS } from './pack.ts';
import { sample } from './sample.ts';

test('letters: Romanian marks stay, others are stripped, the rest is dropped', () => {
  assert.equal(cleanText('ștefan şi rené 💛<b>'), 'ȘTEFAN ȘI RENE B');
});
test('one letter per brick, wrapped by word', () => {
  assert.deepEqual(need('ANA'), { cols: 3, rows: 1 });
  assert.deepEqual(lines('FAMILIA POPESCU'), ['FAMILIA', 'POPESCU']);
  assert.ok(need('ABCDEFGHIJKLMNOPQRSTUVWX').rows <= 4);
});
test('price', () => { assert.equal(money(6, 'ro'), '150\u00a0RON'); assert.equal(money(6, 'en'), '€30'); });
test('a shared link survives the round trip, a bad one is clamped or refused', () => {
  const p = sample(3)[0].pieces[1];
  assert.deepEqual(decode(encode(p)), p);
  assert.equal(decode('%%%'), null);
  const bad = toPiece({ cols: 999, rows: -4, text: 'ANA', pattern: 'x', palette: 7 });
  assert.deepEqual([bad.cols, bad.rows, bad.pattern, bad.palette], [12, 1, 'plain', 'night']);
});
test('no overlaps, no holes, nothing outside the wall, at any size', () => {
  for (const n of [0, 1, 15, 80, 600]) {
    const w = build(sample(n));
    const cells = new Set();
    const put = (c, r) => { assert.ok(c >= 0 && c < COLS); const k = `${c},${r}`; assert.ok(!cells.has(k), `overlap at ${k}`); cells.add(k); };
    for (const { piece: p, col, row } of w.items) for (let c = 0; c < p.cols; c++) for (let r = 0; r < p.rows; r++) put(col + c, row + r);
    for (const b of w.blanks) put(b.col, b.row);
    for (const k of w.courses) for (let c = 0; c < COLS; c++) put(c, k.row);
    assert.equal(cells.size, w.sky.reduce((a, b) => a + b, 0));
  }
});
