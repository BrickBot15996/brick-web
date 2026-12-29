/** Sample data for the preview: real content of the CMS, copied on 2026-12-29 (a selection); editors and edit times are invented. */
import { addPreviewMedia, daysAgo, PREVIEW_ME as ME } from '../../../lib/data/preview-kit';
import type { Department, Impact, JoinPage, Milestone, Mission } from './types';

const ana = 'ana.popescu@brickbot.ro', matei = 'matei.ionescu@brickbot.ro', ioana = 'ioana.radu@brickbot.ro';

export const milestones: Milestone[] = [
  { id: '2016-team-15996-is-born', when: '2016', editedBy: ana, editedAt: daysAgo(30), image: 'site/story/timeline/2016.4j81fe',
    title: { en: 'Team #15996 is born', ro: 'Se naște echipa #15996' },
    text: { en: 'Students at “Unirea” National College start the first FIRST Tech Challenge team in Vrancea county.', ro: 'Elevi de la Colegiul Național „Unirea” înființează prima echipă FIRST Tech Challenge din județul Vrancea.' } },
  { id: '2019-national-finalists', when: '2019', editedBy: matei, editedAt: daysAgo(26), image: 'site/story/timeline/2019.zaxs2m',
    title: { en: 'National finalists', ro: 'Finaliști la Național' },
    text: { en: 'In Rover Ruckus we reach the final of the Romania National Championship, win the Romania Moldova Regional and have our first Dean’s List finalist.', ro: 'În Rover Ruckus ajungem în finala Campionatului Național, câștigăm Regionala Moldova și avem primul nostru finalist Dean’s List.' } },
  { id: '2021-inspire-award', when: '2021', editedBy: ioana, editedAt: daysAgo(22), image: 'site/story/timeline/2021.ndf5b6',
    title: { en: 'Inspire Award', ro: 'Inspire Award' },
    text: { en: 'The top award in FTC, at a Romanian qualifying tournament, plus the Innovate Award, 2nd place, at the National Championship.', ro: 'Cel mai important premiu din FTC, la un turneu de calificare, plus locul 2 pentru Innovate Award la Campionatul Național.' } },
  { id: '2023-our-second-dean-s-list-finalist', when: '2023', editedBy: ana, editedAt: daysAgo(18), image: 'site/story/timeline/2023.xca4lj',
    title: { en: 'Our second Dean’s List Finalist', ro: 'Al doilea finalist Dean’s List' },
    text: { en: 'In POWERPLAY one of our members becomes a Dean’s List finalist and attends the FIRST Championship in Houston.', ro: 'În POWERPLAY unul dintre membrii noștri devine finalist Dean’s List și participă la Campionatul Mondial din Houston.' } },
  { id: '2025-abroad-in-schools-and-a-cup', when: '2025', editedBy: matei, editedAt: daysAgo(14), image: 'site/story/timeline/2025.wkjnew',
    title: { en: 'Italy and the SparkHope cup', ro: 'Italia și cupa SparkHope' },
    text: { en: 'The Innovate Award, 2nd place, at the Italy Championship, robotics lessons in Focșani secondary schools, and the SparkHope Robotics Cup title.', ro: 'Locul 2 pentru Innovate Award la Campionatul Italiei, lecții de robotică în școlile gimnaziale din Focșani și titlul la SparkHope Robotics Cup.' } },
  { id: '2026-world-championship', when: '2026', editedBy: ioana, editedAt: daysAgo(10), image: 'site/story/timeline/2026.qebe6o',
    title: { en: 'World championship', ro: 'Campionatul Mondial' },
    text: { en: 'DECODE takes us to the FIRST Championship in Houston: division finalists, Design Award 2nd place, and a season in the world’s top 10.', ro: 'DECODE ne duce la Campionatul Mondial FIRST din Houston: finaliști de divizie, locul 2 la Design Award și un sezon în top 10 mondial.' } },
];

export const mission: Mission = {
  editedBy: ME, editedAt: daysAgo(4),
  mission: {
    en: 'We want to build a robot that can compete with anyone, and use it to get more young people in Vrancea into science and engineering.',
    ro: 'Vrem să construim un robot care să poată concura cu oricine și, prin el, să atragem mai mulți tineri din Vrancea spre știință și inginerie.',
  },
  drive: {
    en: 'High-school students from Focșani who build a competition robot every year and run the team around it.',
    ro: 'Liceeni din Focșani care construiesc în fiecare an un robot de competiție și se ocupă de tot ce ține de echipă.',
  },
  studentsDo: {
    en: 'Our members do the technical and non-technical work that keeps the team running:\n\n- Design, machine, 3D print and assemble our robot\n- Write the code that makes the robot work, both driven by a human and autonomously\n- Drive the robot in front of thousands of people\n- Write and design an engineering portfolio about each season\n- Run our social media, shoot photo and video and design everything you see from us\n- Organize events, teach robotics to kids and pitch to sponsors',
    ro: 'Se ocupă și de partea tehnică, și de cea nontehnică a echipei:\n\n- Proiectează, prelucrează, printează 3D și asamblează robotul nostru\n- Scriu codul robotului, atât pentru control manual, cât și pentru modul autonom\n- Conduc robotul în fața a mii de oameni\n- Scriu și realizează grafic un portofoliu de inginerie despre fiecare sezon\n- Se ocupă de social media, fotografie și video și realizează grafic tot ce vezi de la noi\n- Organizează evenimente, predau copiilor robotică și atrag sponsori',
  },
  values: [
    { name: { en: 'Outreach', ro: 'Implicare în comunitate' }, line: { en: 'A robot is the best excuse to get kids curious. We take ours into schools and public events every year.', ro: 'Un robot e cel mai bun prilej ca să le stârnești copiilor curiozitatea. Îl ducem în școli și la evenimente publice în fiecare an.' } },
    { name: { en: 'Pushing limits', ro: 'Autodepășire' }, line: { en: 'Whether we’re working on the robot, a video or an event, we want to see how far we can take it, and go further the next time.', ro: 'Fie că lucrăm la robot, la un clip sau la un eveniment, vrem să vedem cât de departe putem ajunge, iar data viitoare să mergem și mai departe.' } },
    { name: { en: 'Ambition', ro: 'Ambiție' }, line: { en: 'We aim for the world stage, and in 2026 we got there.', ro: 'Vrem să ajungem pe scena mondială, iar în 2026 am reușit.' } },
    { name: { en: 'Team spirit', ro: 'Spirit de echipă' }, line: { en: 'Older members teach newer ones, and nobody wins or loses alone.', ro: 'Cei mai vechi îi învață pe cei noi și nimeni nu câștigă sau pierde singur.' } },
  ],
  teamPhoto: 'seasons/biobuzz/team-photo.webp',
};

export const impact: Impact = {
  editedBy: matei, editedAt: daysAgo(8),
  numbers: [
    { id: 'years', value: 11, suffix: '', label: { en: 'Seasons', ro: 'Sezoane' } },
    { id: 'awards', value: 23, suffix: '', label: { en: 'Awards won', ro: 'Premii câștigate' } },
    { id: 'reached', value: 225000, suffix: '+', label: { en: 'People reached', ro: 'Oameni la care am ajuns' } },
    { id: 'events', value: 200, suffix: '+', label: { en: 'Outreach events', ro: 'Evenimente în comunitate' } },
  ],
};

export const departments: Department[] = [
  { id: 'assembly-3d-design', name: { en: 'Assembly & 3D design', ro: 'Mecanică și proiectare 3D' },
    description: { en: 'Design the robot in CAD, then produce parts and assemble them together. If you like taking things apart, start here.', ro: 'Proiectezi robotul în CAD, apoi fabrici piesele și le asamblezi. Dacă îți place să desfaci lucruri, începe de aici.' },
    photos: [{ file: 'projects/industry-connections/dsc09739.4svl1r', alt: { en: 'A member and a sponsor’s engineer looking at a cut plate', ro: 'Un membru și un inginer al sponsorului uitându-se la o placă tăiată' } }] },
  { id: 'programming', name: { en: 'Programming', ro: 'Programare' },
    description: { en: 'Write the code that drives the robot, from the driver controls to the autonomous period.', ro: 'Scrii codul care conduce robotul, de la controalele driverului la perioada autonomă.' },
    photos: [{ file: 'projects/brick-by-brick-school/dsc07034-1.nozzq6', alt: { en: 'Two members giving a technical presentation', ro: 'Doi membri ținând o prezentare tehnică' } }] },
  { id: 'events', name: { en: 'Events', ro: 'Evenimente' },
    description: { en: 'Plan our activities, school visits and meetups and make them happen.', ro: 'Plănuiești activitățile, vizitele în școli și întâlnirile și le pui în practică.' },
    photos: [{ file: 'projects/focsani-tech-challenge/dsc03941.eolvn1', alt: { en: 'A match at Focșani Tech Challenge 2026', ro: 'Un meci la Focșani Tech Challenge 2026' } }] },
  { id: 'social-media', name: { en: 'Social media', ro: 'Social media' },
    description: { en: 'Tell the team’s story on Instagram, TikTok, Facebook and LinkedIn.', ro: 'Spui povestea echipei pe Instagram, TikTok, Facebook și LinkedIn.' },
    photos: [] },
  { id: 'graphic-design', name: { en: 'Graphic design', ro: 'Design grafic' },
    description: { en: 'Shirts, posters, the engineering portfolio, the robot’s livery: if it has our logo on it, design touched it.', ro: 'Tricouri, afișe, portofoliul de inginerie, grafica robotului: dacă are logoul nostru, a trecut pe la departamentul de grafică.' },
    photos: [] },
  { id: 'photo-video', name: { en: 'Photo & video', ro: 'Foto și video' },
    description: { en: 'Shoot competitions, edit reels and the season’s videos.', ro: 'Fotografiezi competițiile, montezi reeluri și videoclipurile sezonului.' },
    photos: [] },
  { id: 'fundraising', name: { en: 'Fundraising', ro: 'Fundraising' },
    description: { en: 'Find sponsors, pitch the team and manage the partnerships that pay for the season.', ro: 'Găsești sponsori, prezinți echipa și te ocupi de parteneriatele care finanțează sezonul.' },
    photos: [] },
];

export const join: JoinPage = {
  editedBy: ioana, editedAt: daysAgo(3),
  requirements: {
    en: '- You study at “Unirea” National College in Focșani.\n- You’re at least 13 years old.\n- That’s it. No prior experience needed: you start as a recruit and we teach you the rest.',
    ro: '- Înveți la Colegiul Național „Unirea” din Focșani.\n- Ai cel puțin 13 ani.\n- Atât. Nu ai nevoie de experiență: începi ca recrut și te învățăm noi restul.',
  },
  departments,
};

addPreviewMedia([mission.teamPhoto, ...milestones.map((m) => m.image)]);
