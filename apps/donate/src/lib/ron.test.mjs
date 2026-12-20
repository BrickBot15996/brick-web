import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ronFromEurCents, eurCentsFromRon, formatRon } from './ron.ts';

test('RON conversion rounds up to 5', () => {
  assert.equal(ronFromEurCents(62000, 5.3491), 3320);
  assert.equal(ronFromEurCents(10000, 5.3491), 535); // 534.91
  assert.equal(ronFromEurCents(10000, 5), 500); // exact multiple stays
  assert.equal(ronFromEurCents(100, 5.3491), 10); // 5.35
  assert.equal(eurCentsFromRon(100, 5.3491), 1869);
  assert.equal(formatRon(3320).replace(/\s/g, ' '), '3.320 RON');
  assert.equal(formatRon(535), '535\u00a0RON');
});
