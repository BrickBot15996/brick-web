/** Sample data for the preview: real content of the CMS, copied on 2026-12-29 (a selection); editors and edit times are invented. */
import { addPreviewMedia, daysAgo, PREVIEW_ME as ME } from '../../../lib/data/preview-kit';
import type { Faq, Form230, Hero } from './types';

const matei = 'matei.ionescu@brickbot.ro', ioana = 'ioana.radu@brickbot.ro';

export const hero: Hero = {
  editedBy: ME, editedAt: daysAgo(2),
  tagline: { en: 'We build our future Brick by Brick!', ro: 'Ne construim viitorul Cărămidă cu Cărămidă!' },
  intro: {
    en: 'BrickBot is the robotics team of “Unirea” National College in Focșani, and the first FIRST Tech Challenge team in Vrancea county. Every season we design, build and program a new robot. We also organize our own events, raise funds and take care of design, photo and video.',
    ro: 'BrickBot este echipa de robotică a Colegiului Național „Unirea” din Focșani și prima echipă FIRST Tech Challenge din județul Vrancea. În fiecare sezon proiectăm, construim și programăm un robot nou. Tot noi ne organizăm evenimentele, strângem fonduri și ne ocupăm de design și foto-video.',
  },
  mediaType: 'image',
  media: 'site/home/hero.webp',
  poster: null,
};

const f = (order: number, id: string, by: string, at: string, qen: string, qro: string, aen: string, aro: string): Faq => ({
  id, order, editedBy: by, editedAt: at, question: { en: qen, ro: qro }, answer: { en: aen, ro: aro },
});
export const faq: Faq[] = [
  f(0, 'faq-1', matei, daysAgo(5), 'What is FIRST Tech Challenge?', 'Ce este FIRST Tech Challenge?',
    'A worldwide robotics competition for students aged 12 to 18. Each September a new game is announced, and teams have a few months to design, build and program a robot to play it. In Romania, FTC is run by Nație prin Educație.',
    'O competiție internațională de robotică pentru elevi între 12 și 18 ani. În fiecare septembrie se anunță un joc nou, iar echipele au câteva luni să proiecteze, să construiască și să programeze un robot care să-l joace. În România, FTC este organizat de Nație prin Educație.'),
  f(1, 'faq-2', ioana, daysAgo(6), 'Who are we signing with?', 'Cu cine semnăm?',
    'Asociația BrickBot, the NGO that runs the team (CIF 50846996). Every sponsorship is a written contract with the association. Donations aren\'t under a contract: they\'re made through Stripe or by bank transfer, straight to the association.',
    'Cu Asociația BrickBot, ONG-ul care administrează echipa (CIF 50846996). Fiecare sponsorizare este un contract scris cu asociația. Pentru donații nu se încheie contract: ele se fac prin Stripe sau prin transfer bancar, direct către asociație.'),
  f(2, 'faq-3', ME, daysAgo(7), 'How does a sponsorship work?', 'Cum funcționează o sponsorizare?',
    'You pick a package, or offer products or services instead, and we sign a sponsorship contract between your company and Asociația BrickBot. Write to contact@brickbot.ro and we’ll send you the details.',
    'Alegi un pachet sau oferi produse ori servicii, iar noi semnăm un contract de sponsorizare între firma ta și Asociația BrickBot. Scrie-ne la contact@brickbot.ro și îți trimitem detaliile.'),
  f(3, 'faq-4', matei, daysAgo(8), 'Where does the money go?', 'Pe ce se duc banii?',
    'Into the season: robot parts and tools, field elements to practice with, and travel and accommodation for events in Romania and abroad.',
    'Pe tot ce cere un sezon: piese și scule pentru robot, elemente de teren pentru antrenamente, drumuri și cazări la evenimente din țară și din străinătate.'),
  f(4, 'faq-5', ioana, daysAgo(9), 'Can we help without money?', 'Putem ajuta și fără bani?',
    'Yes. You can sponsor with products or services, host a workshop for our team, or invite us and the robot to your school or event.',
    'Da. Poți sponsoriza cu produse sau servicii, poți ține un atelier pentru echipa noastră sau ne poți invita cu robotul la școala ta sau la evenimentul tău.'),
  f(5, 'faq-6', ME, daysAgo(10), 'How can I join the team?', 'Cum pot intra în echipă?',
    'The team is open to students of “Unirea” National College aged 13 or over. Apply through the form on the Join page, which opens during our recruitment rounds. Next come an interview, Brick By Brick School (our training program for recruits) and a trial period. How soon you become a full member depends on how you do and what the team needs.',
    'Echipa este deschisă elevilor Colegiului Național „Unirea” care au cel puțin 13 ani. Aplici prin formularul de pe pagina Alătură-te, care se deschide în perioadele de recrutare. Urmează un interviu, Brick By Brick School (programul nostru de pregătire pentru recruți) și o perioadă de probă. Cât de repede devii membru cu drepturi depline depinde de cum te descurci și de nevoile echipei.'),
  f(6, 'faq-7', matei, daysAgo(11), 'Do I need experience to join the team?', 'Am nevoie de experiență ca să intru în echipă?',
    'No. You start as a recruit, and older members teach you what you need in the area you choose.',
    'Nu. Începi ca recrut, iar membrii mai vechi te învață tot ce trebuie să știi în domeniul pe care îl alegi.'),
  f(7, 'faq-8', ioana, daysAgo(12), 'How much time do team members put in?', 'Cât timp dedică echipei un membru?',
    'About 12 hours a week on average. It varies with the competition calendar and can be much more before an event.',
    'În medie, cam 12 ore pe săptămână. Depinde de calendarul competițiilor și poate fi mult mai mult înaintea unui eveniment.'),
];

export const form230: Form230 = {
  editedBy: ioana, editedAt: daysAgo(20),
  start: '2027-01-01',
  end: '2027-05-25',
  text: {
    en: 'Redirect 3.5% of your income tax to BrickBot with Form 230, until 25 May.',
    ro: 'Redirecționează 3,5% din impozitul pe venit către BrickBot prin Formularul 230, până pe 25 mai.',
  },
  link: 'https://formular230.ro/asociatia-brickbot',
};

addPreviewMedia([hero.media]);
