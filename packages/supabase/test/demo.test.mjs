// The demo apps live under /cms/ and so on: paths must lose the prefix on the way in and get it back on the way out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { historyUnder } from '../src/demo.ts';

const at = (base, pathname) => {
  globalThis.window = { location: { pathname, search: '?q=1', hash: '#a' }, history: { state: null } };
  return historyUnder(base).parseLocation();
};

test('paths under a base', () => {
  assert.equal(at('/cms/', '/cms/blog/posts').pathname, '/blog/posts');
  assert.equal(at('/cms/', '/cms/').href, '/?q=1#a');
  assert.equal(at('/cms/', '/cms').pathname, '/');
  assert.equal(at('/cms/', '/cmsx').pathname, '/cmsx');
  assert.equal(historyUnder('/cms/').createHref('/blog?q=1'), '/cms/blog?q=1');
});

test('an app at the root is unchanged', () => {
  assert.equal(at('/', '/blog').pathname, '/blog');
  assert.equal(historyUnder('/').createHref('/blog'), '/blog');
});
