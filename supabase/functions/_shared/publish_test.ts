import { assert, assertEquals } from 'jsr:@std/assert@1';
import { callbackAuthorized, hookUrl, missingPermissions, parseTargets } from './publish.ts';

Deno.test('parseTargets accepts known targets, dedupes and orders them', () => {
  assertEquals(parseTargets(['links', 'website', 'links']), ['website', 'links']);
  assertEquals(parseTargets(['links']), ['links']);
});
Deno.test('parseTargets knows the donation site', () => {
  assertEquals(parseTargets(['donate', 'website']), ['website', 'donate']);
});
Deno.test('parseTargets rejects everything else', () => {
  for (const v of [[], ['blog'], ['website', 1], 'website', null, undefined, {}]) assertEquals(parseTargets(v), null);
});
Deno.test('missingPermissions names the sites the caller may not publish', () => {
  const held = (p: string) => p === 'cms.website';
  assertEquals(missingPermissions(['website', 'links'], held), ['links']);
  assertEquals(missingPermissions(['website'], held), []);
  assertEquals(missingPermissions(['website', 'links'], () => false), ['website', 'links']);
});
Deno.test('the donation site needs cms.donate, not cms.website', () => {
  assertEquals(missingPermissions(['donate'], p => p === 'cms.website'), ['donate']);
  assertEquals(missingPermissions(['donate'], p => p === 'cms.donate'), []);
});
Deno.test('the donation site needs cms.donate, not cms.website', () => {
  assertEquals(missingPermissions(['donate'], (p) => p === 'cms.website'), ['donate']);
  assertEquals(missingPermissions(['donate'], (p) => p === 'cms.donate'), []);
});
Deno.test('callbackAuthorized is exact and fails closed', () => {
  assert(callbackAuthorized('s3cret', 's3cret'));
  assert(!callbackAuthorized('s3cret', 's3cre'));
  assert(!callbackAuthorized('s3cret', 's3cret '));
  assert(!callbackAuthorized('s3cret', null));
  assert(!callbackAuthorized('', ''));
  assert(!callbackAuthorized(undefined, ''));
  assert(!callbackAuthorized(undefined, 'x'));
});
Deno.test('hookUrl needs an absolute http(s) URL', () => {
  assertEquals(hookUrl('https://api.cloudflare.com/client/v4/hook/abc')?.hostname, 'api.cloudflare.com');
  assertEquals(hookUrl(' http://host.docker.internal:8787/h ')?.port, '8787');
  for (const v of [undefined, null, '', 'not a url', 'ftp://x/y', 'javascript:alert(1)']) assertEquals(hookUrl(v), null);
});
