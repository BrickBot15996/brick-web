/** SAMPLE DATA for the preview: the placeholder catalogue of supabase/seed.sql. Not real needs, prices or donors. */
import { daysAgo } from '../../../lib/data/preview-kit';
import type { Donation, FundingCategory, FundingItem } from './types';

const editor = 'matei.ionescu@brickbot.ro';

export const categories: FundingCategory[] = [
  { id: 'robot', slug: 'robot', name: {"en": "Robot", "ro": "Robot"} },
  { id: 'competitions', slug: 'competitions', name: {"en": "Competitions", "ro": "Competiții"} },
  { id: 'travel', slug: 'travel', name: {"en": "Travel", "ro": "Deplasări"} },
  { id: 'events', slug: 'events', name: {"en": "Events we host", "ro": "Evenimente organizate de noi"} },
  { id: 'outreach', slug: 'outreach', name: {"en": "Outreach", "ro": "Outreach"} },
  { id: 'workshop', slug: 'workshop', name: {"en": "Workshop & team", "ro": "Atelier și echipă"} },
];

export const items: FundingItem[] = [
  { id: 'drive-motors', slug: 'drive-motors', categoryId: 'robot', name: {"en": "Drive motors", "ro": "Motoare de deplasare"}, description: {"en": "Motors for the drivetrain of this season’s robot.", "ro": "Motoare pentru sistemul de deplasare al robotului din acest sezon."}, image: "gallery/decode/worlds-practice-field.webp", kind: 'unit', unitPriceCents: 4500, unitLabel: {"en": "each", "ro": "bucată"}, quantity: 8, priceCents: null, offlineCents: 0, status: 'bought', boughtOn: "2026-10-12", published: true, editedBy: editor, editedAt: daysAgo(2) },
  { id: 'servos', slug: 'servos', categoryId: 'robot', name: {"en": "Servos", "ro": "Servomotoare"}, description: {"en": "Servos for the arm, claw and other mechanisms.", "ro": "Servomotoare pentru braț, gheară și alte mecanisme."}, image: null, kind: 'unit', unitPriceCents: 1800, unitLabel: {"en": "each", "ro": "bucată"}, quantity: 10, priceCents: null, offlineCents: 3000, status: 'open', boughtOn: null, published: true, editedBy: editor, editedAt: daysAgo(3) },
  { id: 'control-hub', slug: 'control-hub', categoryId: 'robot', name: {"en": "Control Hub", "ro": "Control Hub"}, description: {"en": "The robot’s brain: the controller that runs our code.", "ro": "Creierul robotului: controlerul pe care rulează codul nostru."}, image: "gallery/decode/worlds-practice-field.webp", kind: 'single', unitPriceCents: null, unitLabel: { en: '', ro: '' }, quantity: null, priceCents: 62000, offlineCents: 0, status: 'bought', boughtOn: "2026-11-03", published: true, editedBy: editor, editedAt: daysAgo(4) },
  { id: 'battery-packs', slug: 'battery-packs', categoryId: 'robot', name: {"en": "Battery packs", "ro": "Baterii"}, description: {"en": "Spare 12 V packs, so the robot never sits out a match.", "ro": "Baterii de rezervă de 12 V, ca robotul să nu piardă niciun meci."}, image: null, kind: 'unit', unitPriceCents: 3500, unitLabel: {"en": "each", "ro": "bucată"}, quantity: 6, priceCents: null, offlineCents: 4000, status: 'open', boughtOn: null, published: true, editedBy: editor, editedAt: daysAgo(5) },
  { id: 'registration', slug: 'registration', categoryId: 'competitions', name: {"en": "Competition registration fees", "ro": "Taxe de înscriere la competiții"}, description: {"en": "Entry fees for this season’s official events.", "ro": "Taxe de participare la evenimentele oficiale din acest sezon."}, image: "gallery/decode/worlds-practice-field.webp", kind: 'single', unitPriceCents: null, unitLabel: { en: '', ro: '' }, quantity: null, priceCents: 60000, offlineCents: 0, status: 'bought', boughtOn: "2026-12-05", published: true, editedBy: editor, editedAt: daysAgo(6) },
  { id: 'spare-parts', slug: 'spare-parts', categoryId: 'competitions', name: {"en": "Spare parts kit for competitions", "ro": "Set de piese de rezervă pentru competiții"}, description: {"en": "Parts we carry to every event for quick repairs in the pits.", "ro": "Piese pe care le luăm la fiecare eveniment pentru reparații rapide în zona de pit."}, image: null, kind: 'single', unitPriceCents: null, unitLabel: { en: '', ro: '' }, quantity: null, priceCents: 90000, offlineCents: 0, status: 'open', boughtOn: null, published: true, editedBy: editor, editedAt: daysAgo(7) },
  { id: 'travel-nationals', slug: 'travel-nationals', categoryId: 'travel', name: {"en": "Travel to the national championship", "ro": "Deplasare la campionatul național"}, description: {"en": "A seat on the bus for a team member or mentor.", "ro": "Un loc în autocar pentru un membru al echipei sau un mentor."}, image: "gallery/decode/worlds-practice-field.webp", kind: 'unit', unitPriceCents: 4000, unitLabel: {"en": "per seat", "ro": "pe loc"}, quantity: 16, priceCents: null, offlineCents: 0, status: 'open', boughtOn: null, published: true, editedBy: editor, editedAt: daysAgo(8) },
  { id: 'accommodation', slug: 'accommodation', categoryId: 'travel', name: {"en": "Accommodation at events", "ro": "Cazare la evenimente"}, description: {"en": "Nights in a hotel or hostel while we compete away from home.", "ro": "Nopți de cazare în timp ce concurăm departe de casă."}, image: null, kind: 'unit', unitPriceCents: 3500, unitLabel: {"en": "per person-night", "ro": "pe persoană-noapte"}, quantity: 24, priceCents: null, offlineCents: 0, status: 'open', boughtOn: null, published: true, editedBy: editor, editedAt: daysAgo(9) },
  { id: 'team-van', slug: 'team-van', categoryId: 'travel', name: {"en": "Van transport for the robot and tools", "ro": "Transport cu microbuz pentru robot și unelte"}, description: {"en": "Moving the robot, the field and the toolboxes to events.", "ro": "Transportul robotului, al terenului și al cutiilor cu unelte la evenimente."}, image: null, kind: 'single', unitPriceCents: null, unitLabel: { en: '', ro: '' }, quantity: null, priceCents: 70000, offlineCents: 0, status: 'open', boughtOn: null, published: true, editedBy: editor, editedAt: daysAgo(10) },
  { id: 'ftc-hosting', slug: 'ftc-hosting', categoryId: 'events', name: {"en": "Hosting Focșani Tech Challenge", "ro": "Organizarea Focșani Tech Challenge"}, description: {"en": "Venue, referees’ materials, refreshments and prizes for the teams we invite.", "ro": "Sala, materialele pentru arbitri, gustări și premii pentru echipele pe care le invităm."}, image: "gallery/decode/worlds-practice-field.webp", kind: 'single', unitPriceCents: null, unitLabel: { en: '', ro: '' }, quantity: null, priceCents: 90000, offlineCents: 20000, status: 'open', boughtOn: null, published: true, editedBy: editor, editedAt: daysAgo(11) },
  { id: 'event-banners', slug: 'event-banners', categoryId: 'events', name: {"en": "Banners and signage", "ro": "Bannere și semnalistică"}, description: {"en": "Roll-ups and signs for our events and stands.", "ro": "Roll-up-uri și indicatoare pentru evenimentele și standurile noastre."}, image: null, kind: 'single', unitPriceCents: null, unitLabel: { en: '', ro: '' }, quantity: null, priceCents: 25000, offlineCents: 0, status: 'open', boughtOn: null, published: true, editedBy: editor, editedAt: daysAgo(12) },
  { id: 'event-medals', slug: 'event-medals', categoryId: 'events', name: {"en": "Medals and certificates", "ro": "Medalii și diplome"}, description: {"en": "A keepsake for every participant of our events.", "ro": "O amintire pentru fiecare participant la evenimentele noastre."}, image: null, kind: 'unit', unitPriceCents: 600, unitLabel: {"en": "each", "ro": "bucată"}, quantity: 50, priceCents: null, offlineCents: 0, status: 'open', boughtOn: null, published: true, editedBy: editor, editedAt: daysAgo(13) },
  { id: 'steam-kits', slug: 'steam-kits', categoryId: 'outreach', name: {"en": "STEAM kits for village schools", "ro": "Truse STEAM pentru școli din mediul rural"}, description: {"en": "A kit so one student can try building and coding hands-on.", "ro": "O trusă cu care un elev poate încerca să construiască și să programeze."}, image: "gallery/decode/worlds-practice-field.webp", kind: 'unit', unitPriceCents: 2500, unitLabel: {"en": "per student", "ro": "pe elev"}, quantity: 40, priceCents: null, offlineCents: 25000, status: 'open', boughtOn: null, published: true, editedBy: editor, editedAt: daysAgo(14) },
  { id: 'caravan-visits', slug: 'caravan-visits', categoryId: 'outreach', name: {"en": "BrickBot Caravan school visits", "ro": "Vizite BrickBot Caravan în școli"}, description: {"en": "Transport and materials for one visit to a school.", "ro": "Transport și materiale pentru o vizită într-o școală."}, image: "gallery/decode/worlds-practice-field.webp", kind: 'unit', unitPriceCents: 1500, unitLabel: {"en": "per visit", "ro": "pe vizită"}, quantity: 20, priceCents: null, offlineCents: 0, status: 'open', boughtOn: null, published: true, editedBy: editor, editedAt: daysAgo(15) },
  { id: 'outreach-materials', slug: 'outreach-materials', categoryId: 'outreach', name: {"en": "Demo materials for workshops", "ro": "Materiale demonstrative pentru ateliere"}, description: {"en": "Props and printed material for our public stands and workshops.", "ro": "Recuzită și materiale tipărite pentru standurile și atelierele noastre publice."}, image: null, kind: 'single', unitPriceCents: null, unitLabel: { en: '', ro: '' }, quantity: null, priceCents: 40000, offlineCents: 0, status: 'open', boughtOn: null, published: true, editedBy: editor, editedAt: daysAgo(16) },
  { id: 'filament', slug: 'filament', categoryId: 'workshop', name: {"en": "3D printer filament", "ro": "Filament pentru imprimanta 3D"}, description: {"en": "Material for prototypes and final robot parts.", "ro": "Material pentru prototipuri și piese finale ale robotului."}, image: null, kind: 'unit', unitPriceCents: 2000, unitLabel: {"en": "per kg", "ro": "pe kg"}, quantity: 25, priceCents: null, offlineCents: 0, status: 'open', boughtOn: null, published: true, editedBy: editor, editedAt: daysAgo(17) },
  { id: 'practice-field', slug: 'practice-field', categoryId: 'workshop', name: {"en": "Practice field elements", "ro": "Elemente pentru terenul de antrenament"}, description: {"en": "The game elements we need to practice on a field like the real one.", "ro": "Elementele de joc de care avem nevoie ca să ne antrenăm pe un teren ca cel real."}, image: "gallery/decode/worlds-practice-field.webp", kind: 'single', unitPriceCents: null, unitLabel: { en: '', ro: '' }, quantity: null, priceCents: 130000, offlineCents: 30000, status: 'open', boughtOn: null, published: true, editedBy: editor, editedAt: daysAgo(18) },
  { id: 'field-tiles', slug: 'field-tiles', categoryId: 'workshop', name: {"en": "Field tiles", "ro": "Plăci pentru teren"}, description: {"en": "Foam tiles for the practice field floor.", "ro": "Plăci din spumă pentru podeaua terenului de antrenament."}, image: null, kind: 'unit', unitPriceCents: 1500, unitLabel: {"en": "per tile", "ro": "pe placă"}, quantity: 24, priceCents: null, offlineCents: 0, status: 'bought', boughtOn: "2026-11-20", published: true, editedBy: editor, editedAt: daysAgo(19) },
  { id: 'team-shirts', slug: 'team-shirts', categoryId: 'workshop', name: {"en": "Team T-shirts", "ro": "Tricouri pentru echipă"}, description: {"en": "One shirt per member, worn at every event.", "ro": "Un tricou pentru fiecare membru, purtat la fiecare eveniment."}, image: null, kind: 'unit', unitPriceCents: 1200, unitLabel: {"en": "each", "ro": "bucată"}, quantity: 30, priceCents: null, offlineCents: 0, status: 'open', boughtOn: null, published: true, editedBy: editor, editedAt: daysAgo(20) },
  { id: 'workshop-tools', slug: 'workshop-tools', categoryId: 'workshop', name: {"en": "Workshop tools and consumables", "ro": "Unelte și consumabile pentru atelier"}, description: {"en": "Hand tools, fasteners and wire for day-to-day building.", "ro": "Unelte de mână, elemente de fixare și cabluri pentru construcția de zi cu zi."}, image: null, kind: 'single', unitPriceCents: null, unitLabel: { en: '', ro: '' }, quantity: null, priceCents: 53000, offlineCents: 0, status: 'open', boughtOn: null, published: true, editedBy: editor, editedAt: daysAgo(21) },
];

/** [amount cents, earmarked item slug, public name, locale, days ago] */
const rows: [number, string | null, string | null, 'en' | 'ro', number][] = [
  [10000, null, "Andrei", 'ro', 60],
  [4000, null, null, 'en', 58],
  [20000, null, "Ioana", 'ro', 56],
  [5000, null, "Radu", 'en', 54],
  [3000, null, null, 'ro', 52],
  [40000, null, "Vlad", 'en', 50],
  [6000, null, "Daniela", 'ro', 48],
  [8000, null, null, 'en', 46],
  [2000, null, "Andrei", 'ro', 44],
  [15000, "servos", "Maria", 'en', 42],
  [9000, "servos", null, 'ro', 40],
  [10000, "travel-nationals", "Radu", 'en', 38],
  [16000, "travel-nationals", "Elena", 'ro', 36],
  [25000, "steam-kits", null, 'en', 34],
  [5000, "steam-kits", "Daniela", 'ro', 32],
  [3000, "caravan-visits", "Tudor", 'en', 30],
  [30000, "filament", null, 'ro', 28],
  [6000, "practice-field", "Maria", 'en', 26],
  [10000, "practice-field", "Ioana", 'ro', 24],
  [50000, "ftc-hosting", null, 'en', 22],
  [12000, "drive-motors", "Elena", 'ro', 20],
  [20000, "control-hub", "Vlad", 'en', 18],
  [9000, "team-shirts", null, 'ro', 16],
  [24000, "battery-packs", "Tudor", 'en', 14],
  [4000, "spare-parts", "Andrei", 'ro', 12],
];

export const donations: Donation[] = rows.map(([amountCents, itemId, donorName, locale, days], i) => ({ id: `d${i + 1}`, createdAt: daysAgo(days), amountCents, itemId, donorName, locale })).reverse();
