// node --test apps/website/src/lib/amount.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseAmount } from './amount.ts';

test('typed donations become exact minor units or are refused', () => {
  for (const [raw, minor] of [['12', 1200], ['12.50', 1250], ['12,5', 1250], [' 19.99 ', 1999], ['0.29', 29], ['1.15', 115]]) assert.equal(parseAmount(raw), minor, raw);
  for (const raw of ['', '12.', '.5', '1.000', '1,000', '1.000,50', '12.505', '10 000', '-5', '1e3', 'abc']) assert.equal(parseAmount(raw), null, raw);
});
