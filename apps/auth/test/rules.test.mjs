import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bodyProblem, missingLanguage } from '../worker/rules.ts';

test('missingLanguage: names the empty side, at any depth', () => {
  assert.deepEqual(missingLanguage({ name: { en: 'A', ro: 'B' }, summary: { en: '', ro: ' ' } }), []);
  assert.deepEqual(missingLanguage({ name: { en: 'A', ro: '' }, facts: [{ label: { en: '', ro: 'x' } }], body: { en: ['p'], ro: [] } }), ['name.ro', 'facts.0.label.en', 'body.ro']);
});

test('bodyProblem: only what the CMS editor can open', () => {
  const doc = (...content) => ({ type: 'doc', content });
  const p = (text, marks) => ({ type: 'paragraph', content: [{ type: 'text', text, marks }] });
  assert.equal(bodyProblem(doc(p('Hi', [{ type: 'bold' }]), { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'T' }] }, { type: 'paragraph' })), null);
  assert.match(bodyProblem(doc({ type: 'table' })), /"table"/);
  assert.match(bodyProblem(doc(p('x', [{ type: 'underline' }]))), /"underline"/);
  assert.match(bodyProblem(doc({ type: 'heading', attrs: { level: 1 } })), /level 2 or 3/);
  assert.match(bodyProblem(doc(p(''))), /non-empty/);
});
