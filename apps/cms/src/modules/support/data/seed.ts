/** SAMPLE DATA for the preview. Sponsors mirror docs/legacy-content/data/sponsor-data.tsx (2025–26); editors and dates are invented. */
import { daysAgo, minsAgo } from '../../../lib/data/preview-kit';
import type { Benefit, Sponsor, SupportDocs, TierDef } from './types';

const ana = 'ana.popescu@brickbot.ro', matei = 'matei.ionescu@brickbot.ro', ioana = 'ioana.radu@brickbot.ro', vlad = 'vlad.stan@brickbot.ro';

type Row = [slug: string, name: string, website: string, tier: string, file: string];
const rows: Row[] = [
  ['asociatia-uniristii', 'Asociația Uniriștii', 'http://uniristii.lufo.ro/index.php', 'diamond', 'asociatia-uniristii.webp'],
  ['autovip', 'Autovip', 'https://autoviptransfer.ro', 'diamond', 'autovip.webp'],
  ['aviputna', 'Aviputna', 'https://aviputna.ro', 'silver', 'aviputna.webp'],
  ['banca-transilvania', 'Banca Transilvania', 'https://www.bancatransilvania.ro', 'silver', 'banca-transilvania.webp'],
  ['cdp-smart', 'CDP Smart', 'https://cdpsmart.ro', 'bronze', 'cdp-smart.webp'],
  ['ceproinv', 'Ceproinv', 'https://ceproinv.ro', 'silver', 'ceproinv.webp'],
  ['deepserv', 'Deepserv', 'https://deep-serv.ro/wp/', 'silver', 'deepserv.webp'],
  ['dentexcel', 'Dentexcel', 'https://www.hyperclinicadentexcel.ro', 'bronze', 'dentexcel.webp'],
  ['dentrust', 'Dentrust', 'https://dentrust.ro', 'silver', 'dentrust.webp'],
  ['dr-de-zambete', 'Dr. de Zâmbete', 'https://doctordezambete.ro/', 'silver', 'dr-de-zambete.webp'],
  ['electric-srl', 'Electric SRL', 'https://www.electricsrl.ro', 'silver', 'electric-srl.webp'],
  ['gm-extractions', 'GM Extractions', '', 'gold', 'gm-extractions.png'],
  ['il-gusto', 'Il Gusto', 'https://ilgusto.ro', 'bronze', 'il-gusto.webp'],
  ['micromet', 'Micromet', 'https://www.micromet.ro/', 'diamond', 'micromet.svg'],
  ['novagym', 'Nova Gym', 'https://www.novagym.ro/', 'bronze', 'novagym.webp'],
  ['primaria-focsani', 'Primăria Municipiului Focșani', 'https://www.focsani.info', 'ultimate', 'primaria.webp'],
  ['ravenol', 'Ravenol', 'https://www.ravenol.ro/', 'silver', 'ravenol.webp'],
  ['romans', 'Romans', 'https://romans.ro', 'gold', 'romans.png'],
  ['scorpion', 'Scorpion', 'https://scoalascorpion.ro', 'bronze', 'scorpion.webp'],
  ['termofutura', 'Termofutura', 'https://www.termofutura.ro', 'bronze', 'termofutura.webp'],
  ['unior', 'Unior', 'https://sculeserioase.ro', 'diamond', 'unior.png'],
  ['vivacredit', 'Viva Credit', 'https://vivacredit.ro', 'ultimate', 'vivacredit.webp'],
];
const sponsorEdits: Record<string, [string, string]> = {
  'banca-transilvania': [ana, minsAgo(12)], unior: [vlad, daysAgo(2, 17)], 'primaria-focsani': [matei, daysAgo(8, 12)], micromet: [ioana, daysAgo(14, 9)],
};
export const sponsors: Sponsor[] = rows.map(([id, name, website, realTier, file], i) => {
  const [editedBy, editedAt] = sponsorEdits[id] ?? [[ana, matei, ioana, vlad][i % 4], daysAgo(20 + (i % 9), 10 + (i % 6))];
  // The public demo never shows what a real sponsor gave (tiers are internal): there they are made up.
  const tier = import.meta.env.VITE_DEMO === 'true' ? ['bronze', 'silver', 'gold'][i % 3] : realTier;
  return { id, name, website, tier, season: 'decode', logo: `sponsors/${file}`, editedBy, editedAt };
});

/** The five legacy tiers (docs/legacy-content/data/sponsor-tiers-data.tsx and the website's Partners page): amounts, Romanian names and how many benefits each includes. */
export const tierDefs: TierDef[] = [
  { id: 'bronze', name: { en: 'Bronze', ro: 'Bronz' }, amount: 200, benefits: 2 },
  { id: 'silver', name: { en: 'Silver', ro: 'Argint' }, amount: 500, benefits: 3 },
  { id: 'gold', name: { en: 'Gold', ro: 'Aur' }, amount: 1000, benefits: 4 },
  { id: 'diamond', name: { en: 'Diamond', ro: 'Diamant' }, amount: 2000, benefits: 5 },
  { id: 'ultimate', name: { en: 'Ultimate', ro: 'Ultimate' }, amount: 3000, benefits: 7 },
];
/** The seven ordered benefits (the website's Partners page wording, which refines legacy en.json / ro.json). */
export const benefits: Benefit[] = [
  { text: { en: 'Post on our social media', ro: 'Postare pe rețelele noastre' } },
  { text: { en: 'Logo in our engineering portfolio', ro: 'Logo în portofoliul de inginerie' } },
  { text: { en: 'Logo on our website', ro: 'Logo pe site-ul nostru' } },
  { text: { en: 'Logo on our roll-up banner', ro: 'Logo pe roll-up-ul echipei' } },
  { text: { en: 'Logo on the robot', ro: 'Logo pe robot' } },
  { text: { en: 'Logo on our team shirts', ro: 'Logo pe tricourile echipei' } },
  { text: { en: 'Merch with your logo', ro: 'Merch cu logo-ul tău' } },
];
export const tierPlanEdit = { editedBy: 'matei.ionescu@brickbot.ro', editedAt: daysAgo(31, 11) };

/** The real contract steps. The team has no sponsor deck yet. */
export const docs: SupportDocs = {
  decks: [{ season: 'decode', file: null }],
  contract: 'documents/contract.0ptt64.pdf',
  contractText: {
    en: '1. **Get in touch.** Tell us which package you’re thinking of, or what you’d like to offer instead.\n2. **We send the contract.** A sponsorship contract between your company and Asociația BrickBot, with the benefits written in.\n3. **Sign and transfer.** Payment goes to the association’s bank account.\n4. **We deliver, all season.** Your logo goes on everything your package covers, and we keep you posted from every competition.',
    ro: '1. **Ne scrii.** Spune-ne la ce pachet te gândești sau ce ai vrea să oferi în locul banilor.\n2. **Îți trimitem contractul.** Un contract de sponsorizare între firma ta și Asociația BrickBot, cu beneficiile trecute în el.\n3. **Semnezi și faci transferul.** Plata ajunge în contul bancar al asociației.\n4. **Ne ținem de cuvânt tot sezonul.** Logoul tău apare peste tot unde prevede pachetul, iar noi te ținem la curent de la fiecare competiție.',
  },
  editedBy: 'ioana.radu@brickbot.ro', editedAt: daysAgo(12, 16),
};
