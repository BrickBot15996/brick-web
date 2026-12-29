/** Sample data for the preview: real content of the CMS, copied on 2026-12-29 (a selection); editors and edit times are invented. */
import { addPreviewMedia, daysAgo, PREVIEW_ME as ME } from '../../../lib/data/preview-kit';
import type { Project } from './types';

const ana = 'ana.popescu@brickbot.ro', matei = 'matei.ionescu@brickbot.ro', ioana = 'ioana.radu@brickbot.ro', vlad = 'vlad.stan@brickbot.ro';

export const projects: Project[] = [
  {
    id: 'focsani-tech-challenge', slug: 'focsani-tech-challenge', order: 0, external: null, nextEdition: '2027-01-23', editedBy: ioana, editedAt: daysAgo(9),
    name: { en: 'Focșani Tech Challenge', ro: 'Focșani Tech Challenge' },
    summary: { en: 'A league meet we organize in January to bring the teams from our area to our town.', ro: 'Un League Meet pe care îl organizăm în ianuarie, ca să aducem echipele din zonă în orașul nostru.' },
    logo: 'projects/focsani-tech-challenge-icon.7ofi1f.svg', icon: 'projects/focsani-tech-challenge-icon.7ofi1f.svg',
    stats: [
      { value: '3', label: { en: 'Editions', ro: 'Ediții' } },
      { value: '50+', label: { en: 'Teams', ro: 'Echipe' } },
      { value: '40 000+', label: { en: 'People reached, in person and online', ro: 'Oameni la care am ajuns, la fața locului și online' } },
    ],
    facts: [
      { label: { en: 'Started', ro: 'Început' }, value: { en: '2023', ro: '2023' } },
      { label: { en: 'Who it\'s for', ro: 'Pentru cine' }, value: { en: 'FTC Teams', ro: 'Echipe FTC' } },
      { label: { en: 'Where it takes place', ro: 'Unde se desfășoară' }, value: { en: 'Focșani, Vrancea', ro: 'Focșani, Vrancea' } },
    ],
    photos: [
      { key: 'projects/focsani-tech-challenge/dsc03941.eolvn1', alt: { en: 'A match at Focșani Tech Challenge 2026', ro: 'Un meci la Focșani Tech Challenge 2026' } },
      { key: 'projects/focsani-tech-challenge/dsc03824-1.n1zxg0', alt: { en: 'Robot Inspection at Focșani Tech Challenge 2026', ro: 'Inspecția robotului la Focșani Tech Challenge 2026' } },
      { key: 'projects/focsani-tech-challenge/cnu160-232.jdkrq4', alt: { en: 'A team\'s robot competing at Focșani Tech Challenge 2026', ro: 'Robotul unei echipe participante la Focșani Tech Challenge 2026' } },
    ],
    partners: [],
    body: {
      en: [
        'We started Focșani Tech Challenge in 2023 to bring other robotics teams to Focșani. We wanted them to discover our town, and people here to feel the spirit of the competition.',
        'It takes around 30 people to set up and run. We prepare everything at the venue, from the field and the live stream to safety and snacks.',
        'We always hold it around 24 January, the anniversary of both the Little Union and "Unirea" National College. Focșani’s connection to the Union is also what brought the President of Romania, Nicușor Dan, to the 2026 edition.',
        'The 2027 edition will be the biggest so far, with 20 teams.',
      ],
      ro: [
        'Am pornit Focșani Tech Challenge în 2023, ca să aducem și alte echipe de robotică la Focșani. Voiam ca ele să ne descopere orașul, iar oamenii de aici să simtă spiritul competiției.',
        'E nevoie de aproximativ 30 de oameni ca să pregătim și să desfășurăm evenimentul. Ne ocupăm de tot ce ține de locație, de la teren și transmisiunea live până la siguranță și gustări.',
        'Îl organizăm mereu în preajma zilei de 24 ianuarie, aniversarea Micii Uniri și a Colegiului Național "Unirea". Legătura orașului cu Mica Unire l-a adus la ediția din 2026 și pe Președintele României, Nicușor Dan.',
        'Ediția din 2027 va fi cea mai mare de până acum, cu 20 de echipe.',
      ],
    },
  },
  {
    id: 'brick-by-brick-school', slug: 'brick-by-brick-school', order: 1, external: null, nextEdition: null, editedBy: matei, editedAt: daysAgo(6, 11),
    name: { en: 'Brick By Brick School', ro: 'Brick By Brick School' },
    summary: { en: 'Our structured preparation program for new recruits.', ro: 'Programul nostru structurat de pregătire pentru recruți.' },
    logo: 'projects/brick-by-brick-icon.ynaa4a.svg', icon: 'projects/brick-by-brick-icon.ynaa4a.svg',
    stats: [
      { value: '15', label: { en: 'Editions', ro: 'Ediții' } },
      { value: '500+', label: { en: 'Students involved', ro: 'Elevi implicați' } },
      { value: '120+', label: { en: '"Graduate" students', ro: 'Elevi „absolvenți”' } },
    ],
    facts: [
      { label: { en: 'Started', ro: 'Început' }, value: { en: '2017', ro: '2017' } },
      { label: { en: 'Who it\'s for', ro: 'Pentru cine' }, value: { en: 'CNU Focșani students', ro: 'Elevi de la CNU Focșani' } },
    ],
    photos: [
      { key: 'projects/brick-by-brick-school/dsc07011.eklbp0', alt: { en: 'BrickBot recruits learning how to set up our pit', ro: 'Recruții BrickBot învățând cum să realizeze standul echipei' } },
      { key: 'projects/brick-by-brick-school/dsc07034-1.nozzq6', alt: { en: 'BrickBot members giving a technical presentation', ro: 'Membrii BrickBot ținând o prezentare tehnică' } },
    ],
    partners: [],
    body: {
      en: [
        'Brick By Brick School began in 2017, when we had our first large group of recruits. We rebuilt it in the 2025–26 season, and it now follows every recruitment campaign.',
        'It has six days of workshops. The first covers FIRST and the history of BrickBot. The next four cover PR, graphic design, fundraising, programming, mechanics and 3D design. On the last day, recruits present a project and get feedback.',
        'The project depends on the department: it can be an event, a prototype or the code for a mechanism. Through BrickBuddy, recruits also work one-on-one with more experienced members during their first 90 days.',
      ],
      ro: [
        'Brick By Brick School a început în 2017, când am avut primul grup mare de recruți. L-am regândit în sezonul 2025–26, iar acum urmează după fiecare campanie de recrutare.',
        'Are șase zile de ateliere. În prima vorbim despre FIRST și istoria BrickBot. Următoarele patru sunt despre PR, design grafic, fundraising, programare, mecanică și proiectare 3D. În ultima zi, recruții prezintă un proiect și primesc feedback.',
        'Proiectul depinde de departament: poate fi un eveniment, un prototip sau codul pentru un mecanism. Prin BrickBuddy, recruții lucrează și unu la unu cu membri mai experimentați în primele 90 de zile.',
      ],
    },
  },
  {
    id: 'brickbot-caravan', slug: 'brickbot-caravan', order: 2, external: null, nextEdition: null, editedBy: ME, editedAt: daysAgo(1, 14),
    name: { en: 'BrickBot Caravan', ro: 'BrickBot Caravan' },
    summary: { en: 'A series of visits and presentations in the schools of our town.', ro: 'O serie de vizite și prezentări în școlile din orașul nostru.' },
    logo: 'projects/brickbot-caravan-icon.es9mj2.svg', icon: 'projects/brickbot-caravan-icon.es9mj2.svg',
    stats: [
      { value: '9', label: { en: 'Editions', ro: 'Ediții' } },
      { value: '50+', label: { en: 'School visits', ro: 'Vizite în școli' } },
      { value: '1500+', label: { en: 'Students reached', ro: 'Elevi cu care ne-am întâlnit' } },
    ],
    facts: [
      { label: { en: 'Started', ro: 'Început' }, value: { en: '2018', ro: '2018' } },
      { label: { en: 'Who it\'s for', ro: 'Pentru cine' }, value: { en: 'Secondary Schools in Focșani, Vrancea', ro: 'Școli gimnaziale din Focșani, Vrancea' } },
    ],
    photos: [
      { key: 'projects/brickbot-caravan/dsc06165.fdpyp2', alt: { en: 'BrickBot giving a presentation in a classroom', ro: 'BrickBot ținând o prezentare în fața unei clase' } },
      { key: 'site/home/schools-classroom.webp', alt: { en: 'Team members with a class and their teacher, showing a robot', ro: 'Membri ai echipei cu o clasă și profesoara lor, prezentând un robot' } },
    ],
    partners: [],
    body: {
      en: [
        'With BrickBot Caravan, we visit schools in Focșani and meet students in 6th, 7th and 8th grade. The classes depend on what each school can arrange at the time.',
        'We start with a presentation about how our team works, then show them what our robot was built to do. They can also look through our engineering portfolio, and they leave with stickers and 3D-printed keychains.',
      ],
      ro: [
        'Cu BrickBot Caravan mergem în școlile din Focșani și ne întâlnim cu elevi din clasele a VI-a, a VII-a și a VIII-a. Clasele depind de ce poate organiza fiecare școală în acel moment.',
        'Începem cu o prezentare despre cum funcționează echipa, apoi le arătăm ce știe să facă robotul nostru. Pot răsfoi și portofoliul nostru de inginerie, iar la final primesc stickere și brelocuri printate 3D.',
      ],
    },
  },
  {
    id: 'first-steps-into-steam', slug: 'first-step-into-steam', order: 3, external: null, nextEdition: null, editedBy: vlad, editedAt: daysAgo(12, 18),
    name: { en: 'FIRST Step Into STEAM', ro: 'FIRST Step Into STEAM' },
    summary: { en: 'Technical and non-technical workshops that introduce secondary school students from rural areas to STEAM education.', ro: 'Ateliere tehnice și nontehnice prin care le prezentăm educația STEAM elevilor de gimnaziu din mediul rural.' },
    logo: 'projects/first-step-into-steam-icon.2c0q4v.svg', icon: 'projects/first-step-into-steam-icon.2c0q4v.svg',
    stats: [
      { value: '1', label: { en: 'Editions', ro: 'Ediție' } },
      { value: '6', label: { en: 'Schools involved', ro: 'Școli implicate' } },
      { value: '100+', label: { en: 'Students reached', ro: 'Elevi participanți' } },
    ],
    facts: [
      { label: { en: 'Started', ro: 'Început' }, value: { en: '2026', ro: '2026' } },
      { label: { en: 'Who it\'s for', ro: 'Pentru cine' }, value: { en: 'Students from rural areas', ro: 'Elevi din mediul rural' } },
      { label: { en: 'Where it takes place', ro: 'Unde se desfășoară' }, value: { en: '"Unirea" National College', ro: 'Colegiul Național „Unirea”' } },
    ],
    photos: [
      { key: 'projects/first-step-into-steam/dsc09390.7u3ftg', alt: { en: 'Demonstration of our robot in front of students', ro: 'Demonstrație a robotului nostru în fața elevilor' } },
      { key: 'projects/first-step-into-steam/dsc07948.g3dx89', alt: { en: 'A LEGO® robot built by the students', ro: 'Un robot LEGO® construit de elevi' } },
    ],
    partners: [],
    body: {
      en: [
        'Many gifted kids in rural areas never get the chance to try robotics. That’s why we started FIRST Step Into STEAM.',
        'The first edition brought six schools to “Unirea” National College over six days, two schools a day. Each school had one day of technical workshops and one of non-technical workshops.',
        'Students built LEGO® robots and played matches with them. They also learned about branding and designed their own posters.',
      ],
      ro: [
        'Mulți copii talentați din mediul rural nu au ocazia să încerce robotica. De aceea am pornit FIRST Step Into STEAM.',
        'La prima ediție, șase școli au venit la Colegiul Național „Unirea” pe parcursul a șase zile, câte două pe zi. Fiecare școală a avut o zi de ateliere tehnice și una de ateliere nontehnice.',
        'Elevii au construit roboți LEGO® și au jucat meciuri cu ei. Au învățat și despre branding și și-au creat propriile afișe.',
      ],
    },
  },
  {
    id: 'industry-connections', slug: 'industry-connections', order: 4, external: null, nextEdition: null, editedBy: ana, editedAt: daysAgo(4, 12),
    name: { en: 'Industry Connections', ro: 'Industry Connections' },
    summary: { en: 'We visit companies and STEM professionals to build our technical knowledge.', ro: 'Vizităm companii și profesioniști STEM ca să ne îmbogățim cunoștințele tehnice.' },
    logo: 'projects/industry-connections/logo.vd31ux.svg', icon: 'projects/industry-connections/logo.vd31ux.svg',
    stats: [
      { value: '10+', label: { en: 'Companies/Institutions visited', ro: 'Companii/Instituții vizitate' } },
      { value: '50+', label: { en: 'Members who took part', ro: 'Membri participanți' } },
    ],
    facts: [
      { label: { en: 'Who takes part', ro: 'Cine participă' }, value: { en: 'BrickBot members', ro: 'Membrii BrickBot' } },
      { label: { en: 'Where', ro: 'Unde' }, value: { en: 'Companies, universities and research institutes', ro: 'Companii, universități și institute de cercetare' } },
    ],
    photos: [
      { key: 'projects/industry-connections/dsc09739.4svl1r', alt: { en: 'BrickBot visit at Micromet', ro: 'BrickBot în vizită la Micromet' } },
      { key: 'projects/industry-connections/dsc04148.07ekjp', alt: { en: 'BrickBot visit at Electric SRL', ro: 'BrickBot în vizită la Electric SRL' } },
    ],
    partners: [
      { name: 'Micromet', logo: 'sponsors/micromet.svg', href: 'https://www.micromet.ro/en/homepage/' },
      { name: 'Electric SRL', logo: 'sponsors/electric-srl.webp', href: 'https://electricsrl.ro/' },
      { name: 'Ceproinv', logo: 'sponsors/ceproinv.webp', href: 'https://ceproinv.ro/' },
      { name: 'Profile Hub', logo: 'sponsors/profile-hub.65cevp', href: 'https://profilehub.ro/index.php?route=common/home' },
      { name: 'UNSTPB FIIR', href: 'https://www.fiir.upb.ro/index.php/ro/' },
      { name: 'ICECHIM', logo: 'sponsors/icechim.sd4nyt', href: 'https://icechim.ro' },
    ],
    body: {
      en: [
        'We regularly visit some of our long-standing partners, and we go to see new ones as they join us. We’ve been to companies, a university faculty and a research institute.',
        'At Micromet, we learned how our robot’s plates are cut and how our design choices affect production. They also gave us tips for designing parts that are easier to manufacture.',
      ],
      ro: [
        'Îi vizităm regulat pe unii dintre partenerii noștri mai vechi și mergem și la cei noi, pe măsură ce ni se alătură. Am fost la companii, la o facultate și la un institut de cercetare.',
        'La Micromet am aflat cum se taie plăcile robotului nostru și ce efect au alegerile noastre de proiectare asupra producției. Ne-au dat și sfaturi ca să proiectăm piese mai ușor de fabricat.',
      ],
    },
  },
  {
    id: 'brickdocs', slug: 'brickdocs', order: 5, external: 'https://docs.brickbot.ro', nextEdition: null, editedBy: matei, editedAt: daysAgo(20, 10),
    name: { en: 'BrickDocs', ro: 'BrickDocs' },
    summary: { en: 'Our documentation platform, with the guides and resources new members need.', ro: 'Platforma noastră de documentație, cu ghidurile și resursele de care au nevoie membrii noi.' },
    logo: 'projects/brickdocs-icon.hxbpr9.svg', icon: 'projects/brickdocs-icon.hxbpr9.svg',
    stats: [],
    facts: [],
    photos: [],
    partners: [],
    body: { en: [], ro: [] },
  },
];

addPreviewMedia(projects.flatMap((p) => [p.logo, ...p.photos.map((x) => x.key), ...p.partners.map((x) => x.logo)]));
