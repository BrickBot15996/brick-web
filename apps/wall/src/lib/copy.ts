/** UI copy, EN + RO. */
import type { Locale } from './design.ts';

const n = (count: number, one: string, many: string) => (count === 1 ? `1 ${one}` : `${count} ${many}`);
/** Romanian: 1 cărămidă, 2–19 cărămizi, 20 de cărămizi. */
const ro = (count: number, one: string, many: string) => (count === 1 ? `1 ${one}` : `${count} ${count % 100 >= 20 || (count % 100 === 0 && count) ? 'de ' : ''}${many}`);

const en = {
  title: 'BrickBot wall: donate and add your brick', description: 'Every donation to the FTC team BrickBot from Focșani becomes bricks on a public wall. Design yours first.',
  skip: 'Skip to the designer', dev: 'Sample donors, no real payments.',
  home: 'BrickBot website', lang: 'Română', langShort: 'RO', how: 'How it works',
  h1: 'Add your brick to our wall', lede: 'Every donation to our robotics team becomes bricks up here. Design yours first, then decide.',
  cta: 'Design your brick', wallLabel: 'The donation wall. Drag to move, scroll or pinch to zoom, tap a brick to light it.',
  count: (b: number, p: number) => !b ? 'Be the first on the wall' : `${n(b, 'brick', 'bricks')} from ${n(p, 'person', 'people')}`,
  zoomIn: 'Zoom in', zoomOut: 'Zoom out', whole: 'Back to the top', close: 'Close', yours: 'Your spot', anon: 'A friend of BrickBot', donors: 'Everyone on the wall',
  bricks: (b: number) => n(b, 'brick', 'bricks'),
  designer: 'Design your bricks', letters: 'Big letters', lettersHint: 'One brick each', lettersPh: 'ANA',
  pattern: 'Pattern', colour: 'Colour', width: 'Width', rows: 'Rows', less: 'Fewer', more: 'More',
  patterns: { current: 'Lightning', hearts: 'Hearts', gears: 'Gears', wave: 'Waves', tape: 'Field tape', rings: 'Rings', plain: 'Plain' },
  palettes: { night: 'Black and yellow', sun: 'Yellow and black', wine: 'Red and white', chalk: 'White and burgundy', ember: 'Burgundy and yellow', steel: 'Grey and white' },
  resize: 'Drag to resize. Arrow keys also work.', drag: 'Drag', held: (b: number) => `Your letters need ${n(b, 'brick', 'bricks')}`,
  next: 'Continue', last: 'Last step', name: 'Your name', msg: 'A message', optional: 'optional', msgHint: 'Shown when someone taps your bricks.',
  fine: 'This is a donation to Asociația BrickBot. The bricks are our way of saying thank you; you do not own them. We check names, letters and messages before others see them.',
  test: 'This is a prototype. Nothing is charged or sent.', back: 'Back', pay: (m: string) => `Donate ${m}`,
  doneH: 'You’re on the wall', doneP: (b: number, m: string) => `Your ${m} donation appears as ${n(b, 'brick', 'bricks')}.`,
  clipWait: 'Making your clip…', clipShare: 'Share the clip', clipSave: 'Save the clip', clipNone: 'This browser can’t record the clip', link: 'Copy link', copied: 'Link copied', copyFail: 'Copy this link:', again: 'Add more bricks',
  clipBy: (name: string) => (name ? `${name} helped build BrickBot` : 'I helped build BrickBot'),
  howH: 'How it works',
  howL: [
    ['One price for every brick', (m: string) => `A brick is ${m}. More bricks give you more room: big letters take one each, and patterns stretch across all of them.`],
    ['Where the money goes', () => 'Robot parts, field elements and travel for our team of high school students in Focșani, Romania.'],
    ['It stays up', () => 'The wall never resets. Each season is built on top of the last one.'],
    ['It’s a donation', () => 'You give to Asociația BrickBot. The bricks are a symbolic thank-you, not something you buy or own.'],
  ] as [string, (m: string) => string][],
};
const roCopy: typeof en = {
  title: 'Zidul BrickBot: donează și pune-ți cărămida', description: 'Fiecare donație pentru echipa FTC BrickBot din Focșani devine cărămizi pe un zid public. Întâi o desenezi pe a ta.',
  skip: 'Sari la editor', dev: 'Donatori de probă, fără plăți reale.',
  home: 'Site-ul BrickBot', lang: 'English', langShort: 'EN', how: 'Cum funcționează',
  h1: 'Pune-ți cărămida în zidul nostru', lede: 'Fiecare donație pentru echipa noastră de robotică devine cărămizi aici. Întâi o desenezi pe a ta, apoi te decizi.',
  cta: 'Desenează-ți cărămida', wallLabel: 'Zidul donațiilor. Trage ca să te miști, derulează sau ciupește pentru zoom, atinge o cărămidă ca s-o aprinzi.',
  count: (b, p) => !b ? 'Fii primul om de pe zid' : `${ro(b, 'cărămidă', 'cărămizi')} de la ${ro(p, 'om', 'oameni')}`,
  zoomIn: 'Mărește', zoomOut: 'Micșorează', whole: 'Înapoi sus', close: 'Închide', yours: 'Locul tău', anon: 'Un prieten BrickBot', donors: 'Toți cei de pe zid',
  bricks: (b) => ro(b, 'cărămidă', 'cărămizi'),
  designer: 'Desenează-ți cărămizile', letters: 'Litere mari', lettersHint: 'Câte o cărămidă fiecare', lettersPh: 'ANA',
  pattern: 'Model', colour: 'Culoare', width: 'Lățime', rows: 'Rânduri', less: 'Mai puține', more: 'Mai multe',
  patterns: { current: 'Fulger', hearts: 'Inimi', gears: 'Roți dințate', wave: 'Valuri', tape: 'Bandă de teren', rings: 'Cercuri', plain: 'Simplu' },
  palettes: { night: 'Negru cu galben', sun: 'Galben cu negru', wine: 'Roșu cu alb', chalk: 'Alb cu vișiniu', ember: 'Vișiniu cu galben', steel: 'Gri cu alb' },
  resize: 'Trage ca să schimbi mărimea. Merg și tastele săgeți.', drag: 'Trage', held: (b) => `Literele tale au nevoie de ${ro(b, 'cărămidă', 'cărămizi')}`,
  next: 'Continuă', last: 'Ultimul pas', name: 'Numele tău', msg: 'Un mesaj', optional: 'opțional', msgHint: 'Apare când cineva îți atinge cărămizile.',
  fine: 'Este o donație către Asociația BrickBot. Cărămizile sunt felul nostru de a-ți mulțumi; nu devii proprietarul lor. Verificăm numele, literele și mesajele înainte să le vadă alții.',
  test: 'Acesta este un prototip. Nu se încasează și nu se trimite nimic.', back: 'Înapoi', pay: (m) => `Donează ${m}`,
  doneH: 'Ești pe zid', doneP: (b, m) => `Donația ta de ${m} apare ca ${ro(b, 'cărămidă', 'cărămizi')}.`,
  clipWait: 'Pregătim clipul…', clipShare: 'Distribuie clipul', clipSave: 'Salvează clipul', clipNone: 'Browserul nu poate înregistra clipul', link: 'Copiază linkul', copied: 'Link copiat', copyFail: 'Copiază acest link:', again: 'Mai pune cărămizi',
  clipBy: (name) => (name ? `${name} a pus umărul la BrickBot` : 'Am pus umărul la BrickBot'),
  howH: 'Cum funcționează',
  howL: [
    ['Același preț pentru fiecare cărămidă', (m) => `O cărămidă înseamnă ${m}. Cu mai multe ai mai mult loc: literele mari ocupă câte una, iar modelele se întind peste toate.`],
    ['Unde ajung banii', () => 'La piese pentru robot, elemente de teren și drumurile echipei noastre de liceeni din Focșani.'],
    ['Rămâne acolo', () => 'Zidul nu se resetează niciodată. Fiecare sezon se construiește peste cel dinainte.'],
    ['Este o donație', () => 'Donezi Asociației BrickBot. Cărămizile sunt un mulțumesc simbolic, nu ceva ce cumperi sau deții.'],
  ],
};
export const copy: Record<Locale, typeof en> = { en, ro: roCopy };
