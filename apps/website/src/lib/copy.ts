/**
 * Interface and home page copy, EN + RO. The hero tagline and intro, the FAQ and the Form 230 callout come from the CMS
 * ("Home & FAQ"); the editorial copy here stays in code.
 */
import type { Locale } from './site';
import { withDe } from './ro';

const en = {
  meta: {
    title: 'BrickBot · FTC Robotics Team #15996, Focșani, Romania',
    description:
      'BrickBot is FTC robotics team #15996 from Focșani, Romania: high-school students in the world’s top 10 in 2025–26. Sponsor or partner with our season.',
  },
  skip: 'Skip to content',
  menu: { open: 'Open menu', close: 'Close menu', back: 'Back' },
  langSwitch: { short: 'RO', label: 'Română' },
  school: '“Unirea” National College, Focșani',
  nav: {
    about: 'About',
    story: 'Our story',
    team: 'The team',
    gallery: 'Gallery',
    seasons: 'Seasons',
    projects: 'Projects',
    blog: 'BrickLog',
    join: 'Join',
    support: 'Support Us',
    partners: 'Partner with us',
    donate: 'Donate',
    sponsors: 'Our sponsors',
    press: 'Press kit',
    coverage: 'In the press',
    contact: 'Contact',
    cta: 'Support us',
  },
  hero: {
    name: 'BrickBot',
    primary: 'Support us',
    secondary: 'Contact us',
    strip: [
      { hi: '', text: 'From Focșani, Romania' },
      { hi: 'Top 10 in the world', text: 'in the 2025⁠–⁠26 season' },
      { hi: '', text: 'FIRST Tech Challenge team #15996' },
    ],
    stripPlain: 'FIRST Tech Challenge team #15996 from Focșani, Romania. Top 10 in the world in the 2025⁠–⁠26 season.',
    photoAlt: 'BrickBot students in yellow team shirts cheering with their arms up at the 2026 Romania Championship',
    robot: {
      launch: 'Launch',
      season: 'Our 2025⁠–⁠26 season robot',
      drag: 'Drag to turn it around',
      hintDrag: 'Drag to rotate',
      hintShoot: 'Click to shoot',
      label: 'Our 2025⁠–⁠26 season robot in 3D. Turn it with the arrow keys.',
    },
  },
  intro: {
    heading: 'Putting *Focșani* on the *World Map*',
    ftcQ: 'What’s FIRST Tech Challenge?',
    ftcA: 'A worldwide robotics competition for students aged 12 to 18. Each September a new game is announced, and teams get a few months to build a robot that plays it. In Romania, it’s run by Nație prin Educație.',
    facts: [
      { k: 'Team', v: '#15996' },
      { k: 'Competing since', v: '2016' },
      { k: 'Based in', v: 'Focșani, Vrancea' },
    ],
    photoAlt: 'The BrickBot team and their alliance partners with their robots and a Romanian flag in front of the FIRST Tech Challenge stage at the 2026 FIRST Championship',
  },
  season: {
    heading: '2025⁠–⁠26, our best season *yet*',
    body: 'Our DECODE robot took us all the way to the FIRST Championship, where we reached our division’s final and our engineering portfolio won 2nd place for the Design Award. We ended the season in the world’s top 10.',
    cols: { event: 'Event', result: 'Result' },
    rows: [
      { event: 'FTCScout world ranking, 2025⁠–⁠26, out of 8,000+ teams', result: 'Top 10 in the world', hi: true },
      { event: 'FIRST Championship', result: 'Division finalists' },
      { event: 'FIRST Championship', result: 'Design Award, 2nd place' },
      { event: 'Romania Championship', result: 'Finalist alliance' },
      { event: 'East League Tournament', result: 'Think Award, 2nd place' },
      { event: 'Bucharest Twin Cup', result: 'Finalist alliance' },
    ],
    highlights: [
      { key: 'gallery/decode/img-20260315-wa0044.dpfe6r', t: 'We broke the world record', d: 'Together with AiCitizens, at the Romania Championship. It was the world record at the time.', alt: 'BrickBot and AiCitizens drivers celebrating at the edge of the field after breaking the world record' },
      { key: 'gallery/decode/dsc05774.mt6oe0', t: 'We won our division at Nationals', d: 'The Coandă Division of the Romania Championship.', alt: 'BrickBot and their alliance partners on stage at the Romania Championship, holding the team banner' },
      { key: 'gallery/decode/img-20260408-111111-051.gyecyn', t: 'We met the President', d: 'We showed our robot to Nicușor Dan, the President of Romania.', alt: 'BrickBot members holding their robot next to Nicușor Dan, the President of Romania' },
    ],
    link: 'See the full season',
    photoAlt: 'The BrickBot robot on the field at the 2026 FIRST Championship',
  },
  outreach: {
    heading: '*More* than robots',
    body: 'We also take robotics to schools and public events, so more people can discover it.',
    items: [
      { t: 'Public events', d: 'Stands at fairs and festivals, where anyone can learn about us and our robots.' },
      { t: 'BrickBot in Schools', project: 'brickbot-caravan', d: 'We visit schools and teach kids the basics of robotics.' },
      { t: 'Working with Professionals', project: 'industry-connections', d: 'Our members and volunteers visit companies and learn from the people who work there.' },
    ],
    ask: 'Running a school program, a fair or a company event? Bring us along.',
    cta: 'Plan something with us',
    photoA: 'Children interacting with BrickBot at the team’s stand during a public event in Focșani',
    photoB: 'Students and visitors gathered around a red game element at Bălcescu Park, some in BrickBot yellow shirts',
  },
  support: {
    heading: '*Power* our season',
    lede: 'A season costs parts, field elements, and travel and accommodation for competitions abroad. Here’s how you can be part of our season.',
    board: 'Your logo here',
    sponsor: {
      title: 'Sponsor a season',
      body: 'Sponsorships are contracts with Asociația BrickBot. The amount you give places you in a sponsorship package, and the package sets your benefits.',
      cta: 'See sponsorship packages',
    },
    donate: {
      title: 'Donate',
      body: 'Give once through Stripe. Paying income tax in Romania? Redirect 3.5% of it to us with Form 230, from the start of the year until late May.',
      cta: 'Ways to donate',
    },
    collab: {
      title: 'Partner without money',
      body: 'You can offer products or services, hold a workshop for our team or invite our robot to your event.',
      cta: 'Get in touch',
    },
  },
  sponsors: {
    heading: (n: number, years: string) => `*${n}* partners powered our ${years} season`,
    link: 'Meet our sponsors',
  },
  faq: {
    heading: 'Frequently asked questions',
  },
  close: {
    heading: 'Got an idea? We’re one email away',
    cta: 'Write to us',
  },
  footer: {
    lede: 'FIRST Tech Challenge team #15996\n“Unirea” National College',
    cols: { about: 'About', team: 'Team', support: 'Support Us', contact: 'Contact' },
    form: 'Contact form',
    terms: 'Terms',
    privacy: 'Privacy',
    natie: 'FIRST Tech Challenge Romania, run by Nație prin Educație',
    sal: 'ANPC: alternative dispute resolution (SAL)',
  },
};

type Copy = typeof en;

const ro: Copy = {
  meta: {
    title: 'Echipa de robotică BrickBot din Focșani · FTC #15996',
    description:
      'BrickBot, echipa de robotică FTC #15996 din Focșani: elevi de liceu în top 10 mondial în 2025–26. Sponsorizează-ne sau devino partenerul nostru în acest sezon.',
  },
  skip: 'Sari la conținut',
  menu: { open: 'Deschide meniul', close: 'Închide meniul', back: 'Înapoi' },
  langSwitch: { short: 'EN', label: 'English' },
  school: 'Colegiul Național „Unirea”, Focșani',
  nav: {
    about: 'Despre',
    story: 'Povestea noastră',
    team: 'Echipa',
    gallery: 'Galerie',
    seasons: 'Sezoane',
    projects: 'Proiecte',
    blog: 'BrickLog',
    join: 'Alătură-te',
    support: 'Susține-ne',
    partners: 'Devino partener',
    donate: 'Donează',
    sponsors: 'Sponsorii noștri',
    press: 'Kit de presă',
    coverage: 'Apariții în presă',
    contact: 'Contact',
    cta: 'Susține-ne',
  },
  hero: {
    name: 'BrickBot',
    primary: 'Susține-ne',
    secondary: 'Contactează-ne',
    strip: [
      { hi: '', text: 'Din Focșani, România' },
      { hi: 'Top 10 mondial', text: 'în sezonul 2025⁠–⁠26' },
      { hi: '', text: 'Echipa FIRST Tech Challenge #15996' },
    ],
    stripPlain: 'Echipa FIRST Tech Challenge #15996 din Focșani, România. Top 10 mondial în sezonul 2025⁠–⁠26.',
    photoAlt: 'Elevii BrickBot în tricouri galbene, strigând de bucurie, cu brațele ridicate, la Campionatul Național de Robotică 2026',
    robot: {
      launch: 'Lansează',
      season: 'Robotul nostru din 2025⁠–⁠26',
      drag: 'Trage de el ca să-l rotești',
      hintDrag: 'Trage ca să rotești',
      hintShoot: 'Apasă ca să lansezi',
      label: 'Robotul nostru din sezonul 2025⁠–⁠26, în 3D. Rotește-l cu tastele săgeată.',
    },
  },
  intro: {
    heading: 'Punem *Focșaniul* pe *harta lumii*',
    ftcQ: 'Ce este FIRST Tech Challenge?',
    ftcA: 'O competiție internațională de robotică pentru elevi între 12 și 18 ani. În fiecare septembrie se anunță un joc nou, iar echipele au câteva luni să construiască un robot care să-l joace. În România, competiția este organizată de Nație prin Educație.',
    facts: [
      { k: 'Echipa', v: '#15996' },
      { k: 'Concurăm din', v: '2016' },
      { k: 'Suntem din', v: 'Focșani, Vrancea' },
    ],
    photoAlt: 'Echipa BrickBot și partenerii lor de alianță, cu roboții și un steag al României, în fața scenei FIRST Tech Challenge, la Campionatul Mondial FIRST 2026',
  },
  season: {
    heading: '2025⁠–⁠26, cel mai bun sezon al nostru *de până acum*',
    body: 'Robotul nostru DECODE ne-a dus până la Campionatul Mondial FIRST, unde am ajuns în finala diviziei, iar portofoliul nostru de inginerie a luat locul 2 la Design Award. Am încheiat sezonul în top 10 mondial.',
    cols: { event: 'Competiție', result: 'Rezultat' },
    rows: [
      { event: 'Clasamentul mondial FTCScout, 2025⁠–⁠26, din peste 8.000 de echipe', result: 'Top 10 mondial', hi: true },
      { event: 'Campionatul Mondial FIRST', result: 'Finaliști de divizie' },
      { event: 'Campionatul Mondial FIRST', result: 'Design Award, locul 2' },
      { event: 'Campionatul Național al României', result: 'Alianța finalistă' },
      { event: 'Turneul Ligii Est', result: 'Think Award, locul 2' },
      { event: 'Bucharest Twin Cup', result: 'Alianța finalistă' },
    ],
    highlights: [
      { key: 'gallery/decode/img-20260315-wa0044.dpfe6r', t: 'Am doborât recordul mondial', d: 'Împreună cu AiCitizens, la Campionatul Național al României. Era recordul mondial în acel moment.', alt: 'Driverii BrickBot și AiCitizens sărbătorind la marginea terenului după doborârea recordului mondial' },
      { key: 'gallery/decode/dsc05774.mt6oe0', t: 'Am câștigat divizia la Campionatul Național', d: 'Divizia Coandă, la Campionatul Național al României.', alt: 'BrickBot și partenerii de alianță pe scena Campionatului Național al României, cu bannerul echipei' },
      { key: 'gallery/decode/img-20260408-111111-051.gyecyn', t: 'L-am întâlnit pe Președintele României', d: 'I-am arătat robotul nostru lui Nicușor Dan, Președintele României.', alt: 'Membri BrickBot ținând robotul lângă Nicușor Dan, Președintele României' },
    ],
    link: 'Vezi tot sezonul',
    photoAlt: 'Robotul BrickBot pe teren la Campionatul Mondial FIRST 2026',
  },
  outreach: {
    heading: '*Mai mult* decât roboți',
    body: 'Ducem robotica și în școli și la evenimente publice, ca să o descopere cât mai mulți oameni.',
    items: [
      { t: 'Evenimente publice', d: 'Standuri la târguri și festivaluri, unde oricine poate afla despre noi și despre roboții noștri.' },
      { t: 'BrickBot în școli', project: 'brickbot-caravan', d: 'Mergem în școli și îi învățăm pe copii bazele roboticii.' },
      { t: 'În vizită la profesioniști', project: 'industry-connections', d: 'Membrii și voluntarii noștri vizitează companii și învață de la oamenii care lucrează acolo.' },
    ],
    ask: 'Organizezi un program școlar, un târg sau un eveniment de firmă? Cheamă-ne și pe noi.',
    cta: 'Hai să plănuim ceva',
    photoA: 'Copii care interacționează cu echipa BrickBot la standul nostru, la un eveniment public din Focșani',
    photoB: 'Elevi și vizitatori adunați în jurul unui element de joc roșu, în Parcul Bălcescu, unii în tricouri BrickBot',
  },
  support: {
    heading: '*Susține* sezonul nostru',
    lede: 'Un sezon înseamnă piese, elemente de teren, transport și cazare la competiții în străinătate. Iată cum poți face parte din sezonul nostru.',
    board: 'Logoul tău aici',
    sponsor: {
      title: 'Sponsorizează un sezon',
      body: 'Sponsorizările sunt contracte cu Asociația BrickBot. Suma pe care o dai te încadrează într-un pachet de sponsorizare, iar pachetul stabilește beneficiile.',
      cta: 'Vezi pachetele de sponsorizare',
    },
    donate: {
      title: 'Donează',
      body: 'Fă o donație unică prin Stripe. Plătești impozit pe venit în România? Redirecționează-ne 3,5% din el prin Formularul 230, de la începutul anului până spre sfârșitul lui mai.',
      cta: 'Cum poți dona',
    },
    collab: {
      title: 'Parteneriat fără bani',
      body: 'Poți oferi produse sau servicii, poți ține un atelier pentru echipa noastră sau ne poți invita cu robotul la evenimentul tău.',
      cta: 'Scrie-ne',
    },
  },
  sponsors: {
    heading: (n: number, years: string) => `${withDe(n).replace(String(n), `*${n}*`)} parteneri ne-au susținut în sezonul ${years}`,
    link: 'Vezi sponsorii noștri',
  },
  faq: {
    heading: 'Întrebări frecvente',
  },
  close: {
    heading: 'Ai o idee? Suntem la un e-mail distanță',
    cta: 'Scrie-ne',
  },
  footer: {
    lede: 'Echipa FIRST Tech Challenge #15996\nColegiul Național „Unirea”',
    cols: { about: 'Despre', team: 'Echipă', support: 'Susține-ne', contact: 'Contact' },
    form: 'Formular de contact',
    terms: 'Termeni',
    privacy: 'Confidențialitate',
    natie: 'FIRST Tech Challenge România, organizat de Nație prin Educație',
    sal: 'ANPC: soluționarea alternativă a litigiilor (SAL)',
  },
};

export const copy: Record<Locale, Copy> = { en, ro };
