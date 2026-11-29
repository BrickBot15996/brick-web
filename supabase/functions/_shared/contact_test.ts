import { assert, assertEquals } from 'jsr:@std/assert@1';
import { buildContactMail, ccFor, clientIp, contactOrigins, escapeHtml, originAllowed, parseContact } from './contact.ts';

const ok = { name: ' Ana ', email: 'ana@example.com', department: 'pr', subject: 'Hi', message: 'Hello\nthere', token: 'tok' };

Deno.test('parseContact trims and accepts a valid body', () => {
  const r = parseContact(ok);
  assert(r.ok);
  if (r.ok) { assertEquals(r.value.name, 'Ana'); assertEquals(r.value.message, 'Hello\nthere'); assertEquals(r.value.department, 'pr'); }
});
Deno.test('parseContact accepts the widget field as the token', () => {
  const { token: _t, ...rest } = ok;
  const r = parseContact({ ...rest, 'cf-turnstile-response': 'abc' });
  assert(r.ok && r.value.token === 'abc');
});
Deno.test('parseContact strips CR/LF from name, subject and email', () => {
  const r = parseContact({ ...ok, name: 'A\r\nBcc: x@y.z', subject: 'S\nBcc: x', email: 'a@b.co\r\n' });
  assert(r.ok);
  if (r.ok) { assert(!/[\r\n]/.test(r.value.name + r.value.subject + r.value.email)); assertEquals(r.value.email, 'a@b.co'); }
});
Deno.test('parseContact rejects bad input', () => {
  const bad = [
    null, [], 'x', {}, { ...ok, name: 1 }, { ...ok, name: '   ' }, { ...ok, name: 'a'.repeat(121) },
    { ...ok, email: 'nope' }, { ...ok, email: 'a b@c.de' }, { ...ok, email: 'a@b' }, { ...ok, email: `${'a'.repeat(200)}@b.co` },
    { ...ok, subject: 'a'.repeat(161) }, { ...ok, message: 'a'.repeat(5001) }, { ...ok, message: '' },
    { ...ok, department: 'finance' }, { ...ok, department: undefined },
  ];
  for (const b of bad) assertEquals(parseContact(b).ok, false, JSON.stringify(b)?.slice(0, 60));
});
Deno.test('parseContact allows the limits exactly', () => {
  assert(parseContact({ ...ok, name: 'a'.repeat(120), subject: 'a'.repeat(160), message: 'a'.repeat(5000) }).ok);
});
Deno.test('ccFor follows CLAUDE.md', () => {
  assertEquals(ccFor('general'), []);
  assertEquals(ccFor('pr'), ['pr@brickbot.ro']);
  assertEquals(ccFor('design'), ['design@brickbot.ro']);
  assertEquals(ccFor('engineering'), ['engineering@brickbot.ro']);
  assertEquals(ccFor('programming'), ['programming@brickbot.ro']);
  assertEquals(ccFor('sponsorships'), ['sponsorships@brickbot.ro']);
});
Deno.test('origin allowlist is explicit', () => {
  const a = contactOrigins('https://staging.example.org/path', 'https://x.test, not a url ,http://y.test:3000/');
  for (const o of ['https://brickbot.ro', 'https://dev.brickbot.ro', 'http://localhost:4321', 'http://127.0.0.1:4321', 'https://staging.example.org', 'https://x.test', 'http://y.test:3000']) assert(originAllowed(o, a), o);
  for (const o of ['https://evil.com', 'https://brickbot.ro.evil.com', 'http://brickbot.ro', 'https://www.brickbot.ro', '', null]) assert(!originAllowed(o, a), String(o));
  assertEquals(contactOrigins().length, 4);
});
Deno.test('escapeHtml escapes markup', () => {
  assertEquals(escapeHtml(`<img src="x" onerror='a'>&`), '&lt;img src=&quot;x&quot; onerror=&#39;a&#39;&gt;&amp;');
});
Deno.test('clientIp takes the first entry', () => {
  assertEquals(clientIp(new Headers({ 'x-forwarded-for': '1.2.3.4, 5.6.7.8' })), '1.2.3.4');
  assertEquals(clientIp(new Headers({ 'cf-connecting-ip': '9.9.9.9', 'x-forwarded-for': '1.1.1.1' })), '9.9.9.9');
  assertEquals(clientIp(new Headers()), null);
});
Deno.test('buildContactMail escapes every user value and sets headers', () => {
  const r = parseContact({ ...ok, name: '<b>A</b>', subject: '<s>', message: '<script>x</script>', department: 'sponsorships' });
  assert(r.ok);
  if (!r.ok) return;
  const m = buildContactMail(r.value);
  assertEquals(m.subject, '[Website · Sponsorships] <s>');
  assertEquals(m.cc, ['sponsorships@brickbot.ro']);
  assertEquals(m.replyTo, 'ana@example.com');
  assert(!m.html.includes('<script>') && !m.html.includes('<b>A') && !m.html.includes('<s>'));
  assert(m.html.includes('&lt;script&gt;x&lt;/script&gt;'));
  assert(m.text.includes('<script>x</script>'));
});
