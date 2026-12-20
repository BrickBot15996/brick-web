import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseEurRate } from './index.ts';

test('parses the EUR rate and date', () => {
  const xml = '<Cube date="2026-12-18"><Rate currency="AUD">3.5</Rate><Rate currency="EUR">5.3491</Rate></Cube>';
  assert.deepEqual(parseEurRate(xml), { rate: 5.3491, date: '2026-12-18' });
});
test('null on unexpected shape', () => {
  assert.equal(parseEurRate('<html>nope</html>'), null);
  assert.equal(parseEurRate('<Cube date="2026-12-18"><Rate currency="USD">4</Rate></Cube>'), null);
});
test('null on an implausible rate', () => {
  assert.equal(parseEurRate('<Cube date="2026-12-18"><Rate currency="EUR">0.0001</Rate></Cube>'), null);
  assert.equal(parseEurRate('<Cube date="2026-12-18"><Rate currency="EUR">53491</Rate></Cube>'), null);
});
