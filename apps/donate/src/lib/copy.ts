/** UI copy of the donate site, EN + RO. Catalogue content comes from Supabase; routes and these strings stay in the repo. */
import type { Locale } from './money';

export const routes = {
  home: { en: '/en/', ro: '/ro/' },
  thanks: { en: '/en/thank-you/', ro: '/ro/multumim/' },
} as const;
/** The website's pages, on SITE_URL. */
export const siteRoutes = {
  partners: { en: '/en/partners/', ro: '/ro/parteneri/' },
  terms: { en: '/en/terms/', ro: '/ro/termeni-si-conditii/' },
  privacy: { en: '/en/privacy/', ro: '/ro/politica-de-confidentialitate/' },
} as const;

const en = {
  skip: 'Skip to content',
  meta: { title: 'Donate to BrickBot, FTC Team 15996 · Catalogue', description: 'Help the FTC team BrickBot from Focșani build its season. Pick an item from the catalogue or give for the season; every euro is accounted for.' },
  thanksMeta: { title: 'Thank you · BrickBot', description: 'Thank you for supporting BrickBot.' },
  langSwitch: { short: 'RO', label: 'Română' },
  nav: { home: 'BrickBot donations home', catalogue: 'Catalogue', other: 'Other ways to give', companies: 'For companies', donate: 'Donate', menu: 'Menu', lang: 'Language', main: 'Main' },
  hero: {
    title: 'BrickBot <span class="y">Catalogue</span>',
    sub: 'Everything our team needs to build world-class robots and spread STEAM education. The catalogue is updated constantly throughout the season.',
    seasonNote: 'Give for the season and we buy the next item on the list, from the top down.',
    label: 'Donate for the season', amounts: 'Amount', other: 'Other', otherLabel: 'Amount in euros', fxNote: 'BNR rate: 1 EUR = {rate} RON, from {date}',
    donate: 'Donate {amt}', trust: 'Secure online payments via Stripe',
    error: 'We could not start the payment. Please try again, or use a bank transfer below.',
    min: 'The minimum donation is {min}.',
    raised: 'raised', goal: 'of {goal}', pct: '{n}%', donor: '{n} donor', donors: '{n} donors', paid: '{p} of {t} items paid', sample: 'sample figures', progress: 'Season funding',
  },
  cat: {
    h1: 'Everything', h2: 'we need',
    rule: 'Give for the season and <b>we buy from the top down</b>, or pick an item and fund it yourself.',
    all: 'All', filter: 'Categories', grid: 'Items we still need',
    qty: 'Quantity for {name}', less: 'One fewer', more: 'One more', amount: 'Amount in euros for {name}',
    donate: 'Donate {amt}', fundedOf: '{u} of {q} funded', of: '{a} of {b}', done: 'Fully funded, we are buying it', error: 'We could not start the payment. Please try again.',
    giveNoJs: 'Donate', sample: 'Sample data',
  },
  bought: { title: 'Already paid for', sub: '{n} items paid for this season.', sub1: '1 item paid for this season.', all: 'Show all {n}', fewer: 'Show fewer', paid: 'Paid' },
  other: {
    title: 'Other ways to give', sub: 'Prefer not to use a card? There are two more ways.',
    f230Title: 'Redirect 3.5% of your income tax',
    f230Text: 'If you pay income tax in Romania, you can send 3.5% of it to Asociația BrickBot. It costs you nothing and takes a few minutes online.',
    f230Link: 'Fill in Form 230', f230Until: 'Open until 25 May.',
    bankTitle: 'Bank transfer', bankText: 'Send any amount to our association account.',
    name: 'Name', cif: 'CIF', bank: 'Bank', iban: 'IBAN', copy: 'Copy IBAN', copied: 'Copied',
    desc: 'Description', descWord: 'Sponsorship',
  },
  companies: { title: 'For companies', text: 'Companies can sponsor the team for a season, with your logo where people see us. Sponsorship is agreed by contract, separate from the donations on this page.', cta: 'Partner with us' },
  faq: {
    title: 'Frequently asked questions',
    items: [
      ['Where does the money go?', 'Into the items in the catalogue. If you give for the season, we spend it from the top of the list down; if you pick an item, it goes to that item. An item moves to the paid list as soon as it is fully funded.'],
      ['What if an item gets more than it needs?', 'It can happen when several donations arrive at once. Anything extra goes to the next open item on the list.'],
      ['Is it secure?', 'Yes. Payments are handled by Stripe, so we never see or store your card details.'],
      ['Do I own what I fund?', 'No. Choosing an item only tells us where you would like your donation to go. It is a donation to Asociația BrickBot, not a purchase: you do not own the item and you do not receive anything in return. We buy it and use it for the team.'],
      ['Can I get a receipt?', 'Yes. Stripe emails you a receipt right after your payment.'],
    ],
  },
  footer: { home: 'BrickBot website', site: 'brickbot.ro', terms: 'Terms', privacy: 'Privacy', note: 'Donations go to Asociația BrickBot. Choosing an item shows where you would like the money to go; it is not a purchase, and you receive nothing in return.', sal: 'ANPC: alternative dispute resolution (SAL)', sol: 'EU online dispute resolution (SOL)', nav: 'Footer' },
  sticky: { donate: 'Donate', close: 'Close' },
  thanks: {
    title: 'Thank you.', lede: 'Your donation is on its way to the team. Stripe is emailing you a receipt.',
    nextTitle: 'What happens next',
    next: ['Stripe emails you a receipt within a few minutes.', 'Your money goes to the season, and we buy the next item on the list.', 'When an item is fully funded, it moves to the paid list in the catalogue.'],
    shareTitle: 'Tell a friend', shareText: 'We are helping the FTC team BrickBot build its season. Have a look:', whatsapp: 'Share on WhatsApp', copy: 'Copy link', copied: 'Copied', back: 'Back to the catalogue',
  },
  dev: 'Donations here may be test payments.',
};

const ro: typeof en = {
  skip: 'Sari la conținut',
  meta: { title: 'Donează pentru BrickBot, echipa FTC 15996 · Catalog', description: 'Ajută echipa FTC BrickBot din Focșani să-și construiască sezonul. Alege un articol din catalog sau donează pentru sezon; fiecare euro este contabilizat.' },
  thanksMeta: { title: 'Mulțumim · BrickBot', description: 'Mulțumim că sprijini BrickBot.' },
  langSwitch: { short: 'EN', label: 'English' },
  nav: { home: 'Donații BrickBot, acasă', catalogue: 'Catalog', other: 'Alte moduri de a dona', companies: 'Pentru companii', donate: 'Donează', menu: 'Meniu', lang: 'Limba', main: 'Principal' },
  hero: {
    title: '<span class="y">Catalogul</span> BrickBot',
    sub: 'Tot ce are nevoie echipa noastră pentru a construi roboți de nivel mondial și a răspândi educația STEAM. Catalogul este actualizat constant pe parcursul sezonului.',
    seasonNote: 'Donezi pentru sezon, iar noi cumpărăm următorul articol de pe listă, de sus în jos.',
    label: 'Donează pentru sezon', amounts: 'Suma', other: 'Altă', otherLabel: 'Suma în RON', fxNote: 'Curs BNR: 1 EUR = {rate} RON, din {date}',
    donate: 'Donează {amt}', trust: 'Plăți online securizate prin Stripe',
    error: 'Nu am putut porni plata. Încearcă din nou sau folosește un transfer bancar mai jos.',
    min: 'Donația minimă este de {min}.',
    raised: 'strânși', goal: 'din {goal}', pct: '{n}%', donor: '{n} donator', donors: '{n} donatori', paid: '{p} din {t} articole plătite', sample: 'cifre de probă', progress: 'Finanțarea sezonului',
  },
  cat: {
    h1: 'Tot ce', h2: 'ne trebuie',
    rule: 'Donezi pentru sezon și <b>cumpărăm de sus în jos</b>, sau alegi un articol și îl finanțezi tu.',
    all: 'Toate', filter: 'Categorii', grid: 'Articolele de care mai avem nevoie',
    qty: 'Cantitate pentru {name}', less: 'Unul mai puțin', more: 'Unul în plus', amount: 'Suma în RON pentru {name}',
    donate: 'Donează {amt}', fundedOf: '{u} din {q} finanțate', of: '{a} din {b}', done: 'Finanțat complet, îl cumpărăm', error: 'Nu am putut porni plata. Încearcă din nou.',
    giveNoJs: 'Donează', sample: 'Date de probă',
  },
  bought: { title: 'Deja plătite', sub: '{n} articole plătite în acest sezon.', sub1: '1 articol plătit în acest sezon.', all: 'Arată toate cele {n}', fewer: 'Arată mai puține', paid: 'Plătit' },
  other: {
    title: 'Alte moduri de a dona', sub: 'Nu vrei să folosești cardul? Mai există două variante.',
    f230Title: 'Redirecționează 3,5% din impozitul pe venit',
    f230Text: 'Dacă plătești impozit pe venit în România, poți direcționa 3,5% din el către Asociația BrickBot. Nu te costă nimic și durează câteva minute online.',
    f230Link: 'Completează Formularul 230', f230Until: 'Disponibil până pe 25 mai.',
    bankTitle: 'Transfer bancar', bankText: 'Trimite orice sumă în contul asociației noastre.',
    name: 'Nume', cif: 'CIF', bank: 'Banca', iban: 'IBAN', copy: 'Copiază IBAN-ul', copied: 'Copiat',
    desc: 'Descriere', descWord: 'Sponsorizare',
  },
  companies: { title: 'Pentru companii', text: 'Companiile pot sponsoriza echipa pentru un sezon, cu sigla ta la vedere. Sponsorizarea se stabilește prin contract, separat de donațiile de pe această pagină.', cta: 'Fii partenerul nostru' },
  faq: {
    title: 'Întrebări frecvente',
    items: [
      ['Unde ajung banii?', 'La articolele din catalog. Dacă donezi pentru sezon, îi cheltuim de sus în jos pe listă; dacă alegi un articol, merg la acel articol. Un articol trece în lista celor plătite imediat ce este finanțat complet.'],
      ['Ce se întâmplă dacă un articol primește mai mult decât are nevoie?', 'Se poate întâmpla când sosesc mai multe donații deodată. Surplusul merge la următorul articol deschis de pe listă.'],
      ['Este sigur?', 'Da. Plățile sunt procesate de Stripe, așa că nu vedem și nu stocăm niciodată datele cardului tău.'],
      ['Dețin ceea ce finanțez?', 'Nu. Alegând un articol, ne spui doar unde ai vrea să ajungă donația. Este o donație către Asociația BrickBot, nu o achiziție: nu devii proprietarul articolului și nu primești nimic în schimb. Îl cumpărăm noi și îl folosim pentru echipă.'],
      ['Pot primi o chitanță?', 'Da. Stripe îți trimite pe email o chitanță imediat după plată.'],
    ],
  },
  footer: { home: 'Site-ul BrickBot', site: 'brickbot.ro', terms: 'Termeni', privacy: 'Confidențialitate', note: 'Donațiile merg către Asociația BrickBot. Alegerea unui articol arată unde ai vrea să ajungă banii; nu este o achiziție, iar tu nu primești nimic în schimb.', sal: 'ANPC: soluționarea alternativă a litigiilor (SAL)', sol: 'Soluționarea online a litigiilor în UE (SOL)', nav: 'Subsol' },
  sticky: { donate: 'Donează', close: 'Închide' },
  thanks: {
    title: 'Mulțumim.', lede: 'Donația ta ajunge la echipă. Stripe îți trimite o chitanță pe email.',
    nextTitle: 'Ce urmează',
    next: ['Stripe îți trimite chitanța pe email în câteva minute.', 'Banii merg la sezon, iar noi cumpărăm următorul articol de pe listă.', 'Când un articol este finanțat complet, trece în lista celor plătite din catalog.'],
    shareTitle: 'Spune-le prietenilor', shareText: 'Ajutăm echipa FTC BrickBot să-și construiască sezonul. Aruncă o privire:', whatsapp: 'Trimite pe WhatsApp', copy: 'Copiază linkul', copied: 'Copiat', back: 'Înapoi la catalog',
  },
  dev: 'Donațiile de aici pot fi plăți de test.',
};

export const copy: Record<Locale, typeof en> = { en, ro };
