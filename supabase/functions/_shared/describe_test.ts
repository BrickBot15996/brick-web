import { assertEquals } from 'jsr:@std/assert@1';
import { describeSource, parseAlt } from './describe.ts';

Deno.test('parseAlt reads the JSON even with text around it', () => {
  assertEquals(parseAlt('Sure! {"en": "Students fix a robot.", "ro": "Elevi repară un robot."} Hope it helps'), { en: 'Students fix a robot.', ro: 'Elevi repară un robot.' });
  assertEquals(parseAlt('```json\n{"en":"  A  robot ","ro":"Un robot"}\n```'), { en: 'A robot', ro: 'Un robot' });
});

Deno.test('parseAlt fixes cedilla Romanian letters', () => {
  assertEquals(parseAlt('{"en": "Arms raised", "ro": "Braţele ridicate, şase elevi"}')?.ro, 'Brațele ridicate, șase elevi');
});

Deno.test('parseAlt refuses missing languages and non-JSON', () => {
  assertEquals(parseAlt('{"en": "A robot", "ro": ""}'), null);
  assertEquals(parseAlt('A robot on a field.'), null);
  assertEquals(parseAlt('{"en": "unterminated'), null);
});

Deno.test('describeSource picks the smallest variant, the single file, or nothing', () => {
  assertEquals(describeSource({ key: 'gallery/decode/pit.k3f9a2', kind: 'image', widths: [1600, 480, 960] }), 'gallery/decode/pit.k3f9a2-480.webp');
  assertEquals(describeSource({ key: 'gallery/pit.webp', kind: 'image', widths: null }), 'gallery/pit.webp');
  assertEquals(describeSource({ key: 'projects/x/logo.k3f9a2.svg', kind: 'svg', widths: null }), null);
});
