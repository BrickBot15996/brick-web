import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allianceOf } from './ftcevents.ts';

test('alliance results from FTC Events award names', () => {
  assert.equal(allianceOf(['Winning Alliance - Captain'], false), 'winner');
  assert.equal(allianceOf(['Finalist Alliance - Captain', 'Design Award 2nd Place'], true), 'division-finalist');
  // the event's own result beats a division result won on the way
  assert.equal(allianceOf(['COANDA Division Winning Alliance - 1st Team Selected', 'Finalist Alliance - 1st Team Selected'], false), 'finalist');
  assert.equal(allianceOf(['COANDA Division Winning Alliance - 1st Team Selected'], false), 'division-winner');
  assert.equal(allianceOf(['Think Award 2nd Place', 'Top Ranked'], false), null);
});
