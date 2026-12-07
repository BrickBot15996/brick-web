import { assertEquals } from 'jsr:@std/assert@1';
import { describeSource, parseAlt, placeOf, promptFor } from './describe.ts';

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

Deno.test('placeOf reads the season or project from the folder', () => {
  assertEquals(placeOf('gallery/decode/pit.k3f9a2'), { season: 'decode' });
  assertEquals(placeOf('seasons/decode/team-photo.webp'), { season: 'decode' });
  assertEquals(placeOf('projects/focsani-tech-challenge/hall.k3f9a2'), { project: 'focsani-tech-challenge' });
  assertEquals(placeOf('gallery/general/x.webp'), {});
  assertEquals(placeOf('site/home/hero.webp'), {});
  assertEquals(placeOf('gallery/decode'), {});
});

Deno.test('promptFor adds the photo context only when there is some', () => {
  assertEquals(promptFor().includes('About this photo'), false);
  assertEquals(promptFor(['Season: DECODE (2025–26).']).includes('- Season: DECODE (2025–26).'), true);
});
