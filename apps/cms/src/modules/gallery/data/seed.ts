/** Sample data for the preview: real content of the CMS, copied on 2026-12-29 (a selection); editors and edit times are invented. */
import { daysAgo } from '../../../lib/data/preview-kit';
import type { GalleryItem } from './types';

const ana = 'ana.popescu@brickbot.ro', matei = 'matei.ionescu@brickbot.ro', ioana = 'ioana.radu@brickbot.ro';

type Photo = Pick<GalleryItem, 'key' | 'width' | 'height' | 'season' | 'date' | 'featured'> & { alt: [string, string]; caption: [string, string] };
const photo = (id: string, p: Photo, by: string, d: number): GalleryItem => ({
  id, kind: 'photo', key: p.key, youtubeId: null, width: p.width, height: p.height, season: p.season, date: p.date, featured: p.featured,
  alt: { en: p.alt[0], ro: p.alt[1] }, caption: { en: p.caption[0], ro: p.caption[1] }, editedBy: by, editedAt: daysAgo(d),
});

export const galleryItems: GalleryItem[] = [
  photo('g1', { key: 'site/home/hero.webp', width: 1616, height: 1080, season: 'decode', date: '2026-03-01', featured: true,
    alt: ['BrickBot students in yellow shirts cheering with their arms up', 'Elevii BrickBot în tricouri galbene, aclamând cu brațele ridicate'],
    caption: ['Romania National Championship, March 2026', 'Campionatul Național, martie 2026'] }, ana, 9),
  photo('g2', { key: 'seasons/decode/team-photo.webp', width: 960, height: 640, season: 'decode', date: '2026-05-01', featured: false,
    alt: ['The team with the robot and a Romanian flag in front of the FIRST Tech Challenge stage', 'Echipa cu robotul și un steag al României în fața scenei FIRST Tech Challenge'],
    caption: ['FIRST Championship, Houston, May 2026', 'Campionatul Mondial FIRST, Houston, mai 2026'] }, ana, 9),
  photo('g3', { key: 'gallery/decode/worlds-practice-field.webp', width: 1600, height: 1069, season: 'decode', date: '2026-04-01', featured: false,
    alt: ['The robot on a practice field while the team watches from the edge', 'Robotul pe un teren de antrenament, cu echipa privind de pe margine'],
    caption: ['Practice field at the FIRST Championship', 'Teren de antrenament la Campionatul Mondial'] }, matei, 21),
  photo('g4', { key: 'site/join/sparkhope-2025.webp', width: 1280, height: 851, season: 'into-the-deep', date: '2025-08-01', featured: true,
    alt: ['The team cheering in front of the SparkHope Robotics Cup stage', 'Echipa aclamând în fața scenei SparkHope Robotics Cup'],
    caption: ['SparkHope Robotics Cup winners, August 2025', 'Câștigătorii SparkHope Robotics Cup, august 2025'] }, matei, 21),
  photo('g5', { key: 'site/home/schools-classroom.webp', width: 1280, height: 960, season: 'into-the-deep', date: '2025-05-01', featured: false,
    alt: ['Team members with a class and their teacher, showing a robot in a school classroom', 'Membri ai echipei cu o clasă și profesoara lor, prezentând un robot într-o sală de clasă'],
    caption: ['BrickBot in Schools, May 2025', 'BrickBot în școli, mai 2025'] }, ioana, 34),
  photo('g6', { key: 'site/home/schools-video.webp', width: 1280, height: 854, season: 'into-the-deep', date: '2025-05-01', featured: false,
    alt: ['Two team members presenting a robot video to a class of young pupils', 'Doi membri ai echipei prezentând un video cu robotul unei clase de elevi mici'],
    caption: ['BrickBot in Schools, May 2025', 'BrickBot în școli, mai 2025'] }, ioana, 34),
  photo('g7', { key: 'site/home/joy-in-motion.webp', width: 1680, height: 1120, season: null, date: null, featured: false,
    alt: ['Children trying the robots at the team’s outdoor stand in Focșani', 'Copii încercând roboții la standul echipei, în aer liber, în Focșani'],
    caption: ['Our stand at a public event in Focșani', 'Standul nostru la un eveniment public din Focșani'] }, ana, 40),
  photo('g8', { key: 'seasons/biobuzz/team-photo.webp', width: 1600, height: 1066, season: 'biobuzz', date: '2026-09-01', featured: false,
    alt: ['The 2026⁠–⁠27 team on the steps of “Unirea” National College', 'Echipa 2026⁠–⁠27 pe treptele Colegiului Național „Unirea”'],
    caption: ['The 2026⁠–⁠27 team', 'Echipa 2026⁠–⁠27'] }, ana, 3),

  photo('g9', { key: 'gallery/decode/cnu160-198.n2hk2c', width: 3000, height: 2002, season: 'decode', date: '2026-01-01', featured: true,
    alt: ['BrickBot group photo with President Nicușor Dan in a sports hall, in front of a Focșani Tech Challenge backdrop.', 'Fotografie de grup cu echipa BrickBot și Președintele Nicușor Dan într-o sală de sport, în fața unui panou Focșani Tech Challenge.'],
    caption: ['With the President of Romania, Nicușor Dan, Focșani Tech Challenge', 'Alături de Președintele României, Nicușor Dan, Focșani Tech Challenge'] }, ana, 10),
  photo('g10', { key: 'gallery/decode/dsc05353.a18qet', width: 6000, height: 4000, season: 'decode', date: '2026-03-01', featured: true,
    alt: ['BrickBot and Velocity members standing arm in arm, holding their two robots.', 'Membri BrickBot și Velocity îmbrățișați, ținând în mâini cei doi roboți.'],
    caption: ['Celebrating the world record with Velocity, Romania Championship', 'Sărbătorim recordul mondial alături de Velocity, Campionatul Național'] }, matei, 11),
  photo('g11', { key: 'gallery/decode/dsc04824.owkja0', width: 6000, height: 4000, season: 'decode', date: '2026-02-01', featured: true,
    alt: ['BrickBot members in purple jerseys and an AiCitizens member in pink standing behind their two robots.', 'Membri BrickBot în tricouri mov și un membru AiCitizens în roz, în spatele celor doi roboți.'],
    caption: ['Waiting for our match with AiCitizens, East League Tournament', 'Așteptăm meciul alături de AiCitizens, Turneul Ligii Est'] }, ioana, 12),
  photo('g12', { key: 'gallery/decode/dsc04273.uo41kv', width: 6000, height: 4000, season: 'decode', date: '2026-02-01', featured: false,
    alt: ['BrickBot drivers in yellow jerseys with controllers in hand, next to an alliance partner in black at the edge of the field.', 'Driveri BrickBot în tricouri galbene, cu controllerele în mână, lângă un partener de alianță în negru, la marginea terenului.'],
    caption: ['Our drive team mid-match, Bârlad League Meet', 'Driverii noștri în plin meci, Bârlad League Meet'] }, ana, 13),
  photo('g13', { key: 'gallery/decode/copy-of-dsc04837.1uu7pj', width: 6000, height: 4000, season: 'decode', date: '2026-02-01', featured: false,
    alt: ['BrickBot members in the dark, repairing their robot by the light of their phones.', 'Membri BrickBot pe întuneric, reparându-și robotul la lumina telefoanelor.'],
    caption: ['Hands-on work on our robot', 'La lucru, pe robotul nostru'] }, matei, 14),
  photo('g14', { key: 'gallery/decode/dsc05577.bthmtn', width: 6000, height: 4000, season: 'decode', date: '2026-03-01', featured: false,
    alt: ['BrickBot supporters in the crowd holding an orange banner that reads “We build our future brick by brick”.', 'Susținători BrickBot în public, ținând un banner portocaliu cu mesajul „We build our future brick by brick”.'],
    caption: ['Our supporters during the playoffs, Romania Championship', 'Susținătorii noștri în timpul playoffurilor, Campionatul Național'] }, ioana, 15),
  photo('g15', { key: 'gallery/decode/dsc05774.mt6oe0', width: 6000, height: 4000, season: 'decode', date: '2026-03-01', featured: false,
    alt: ['BrickBot members in yellow and AiCitizens members in pink on stage, holding a BrickBot banner and a FIRST Tech Challenge Romania banner.', 'Membri BrickBot în galben și AiCitizens în roz pe scenă, ținând un banner BrickBot și unul FIRST Tech Challenge România.'],
    caption: ['Receiving the Division Winners award with AiCitizens, Romania Championship', 'Primim premiul de câștigători ai diviziei alături de AiCitizens, Campionatul Național'] }, ana, 16),
  photo('g16', { key: 'gallery/decode/fb-img-1773932883528.5jmdqb', width: 1440, height: 960, season: 'decode', date: '2026-03-01', featured: true,
    alt: ['Large group photo of the eight qualified Romanian teams in the arena stands, with their robots and team banners.', 'Fotografie de grup cu cele opt echipe românești calificate, în tribunele sălii, cu roboții și bannerele lor.'],
    caption: ['The eight Romanian teams bound for the FIRST Championship', 'Cele opt echipe românești calificate la Campionatul Mondial FIRST'] }, matei, 17),
  photo('g17', { key: 'gallery/decode/dsc04137-1.u5f6rj', width: 6000, height: 4000, season: 'decode', date: '2026-02-01', featured: false,
    alt: ['A man showing a purple sheet of material to BrickBot members on the Electric SRL factory floor.', 'Un bărbat arătându-le membrilor BrickBot o bucată de material mov, în hala Electric SRL.'],
    caption: ['Visiting Electric SRL', 'În vizită la Electric SRL'] }, ioana, 18),
  // Left without Romanian on purpose: it shows how the CMS marks a missing translation.
  photo('g18', { key: 'site/team/drive-team.webp', width: 960, height: 640, season: 'decode', date: '2026-03-01', featured: false,
    alt: ['The drive team at the field, controllers in hand', ''],
    caption: ['The drive team', ''] }, matei, 12),
  {
    id: 'g19', kind: 'youtube', key: null, youtubeId: 'QhToSB0hd5E', width: 1280, height: 720, season: 'biobuzz', date: '2026-09-19', featured: false,
    alt: { en: 'BrickBot team presentation video for the 2026–27 season.', ro: 'Videoclipul de prezentare al echipei BrickBot pentru sezonul 2026–27.' }, caption: { en: 'Our 2026–27 team presentation video', ro: 'Videoclipul nostru de prezentare, 2026–27' }, editedBy: ana, editedAt: daysAgo(2),
  },
  {
    id: 'g20', kind: 'youtube', key: null, youtubeId: '1H0im3BjJSQ', width: 1280, height: 720, season: 'biobuzz', date: '2026-12-02', featured: true,
    alt: { en: 'Summary video of the FIRST Step Into STEAM workshops.', ro: 'Videoclip-rezumat al atelierelor FIRST Step Into STEAM.' }, caption: { en: 'Highlights from FIRST Step Into STEAM', ro: 'Cele mai frumoase momente din FIRST Step Into STEAM' }, editedBy: ana, editedAt: daysAgo(3),
  },
];
