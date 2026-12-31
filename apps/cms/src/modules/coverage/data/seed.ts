/** Sample data for the preview: real articles from the CMS, copied on 2026-12-31 (a selection); editors and edit times are invented. */
import { addPreviewMedia, daysAgo } from '../../../lib/data/preview-kit';
import type { Story } from './types';

const ana = 'ana.popescu@brickbot.ro', ioana = 'ioana.radu@brickbot.ro', vlad = 'vlad.stan@brickbot.ro';

export const stories: Story[] = [
  {
    id: 'story-1', photo: 'projects/first-step-into-steam/dsc08019.uj866e', featured: false, editedBy: ana, editedAt: daysAgo(4),
    title: { en: 'STEAM workshops for 120 students from rural schools', ro: 'Ateliere STEAM pentru 120 de elevi din mediul rural' },
    articles: [
      { outlet: 'Jurnal de Vrancea', date: '2026-09-29', headline: 'Robotica, mai aproape de elevii din mediul rural. Uniriștii de la BrickBot îi învață pe copii să construiască și programeze roboți', url: 'https://www.jurnaldevrancea.ro/robotica-mai-aproape-de-elevii-din-mediul-rural-uniristii-de-la-brickbot-ii-invata-pe-copii-sa-construiasca-si-programeze-roboti/' },
      { outlet: 'Vrancea24', date: '2026-10-06', headline: 'Echipa de robotică BrickBot a Colegiului Național „Unirea” aduce educația STEAM în mediul rural prin proiectul „FIRST Step Into STEAM”', url: 'https://www.vrancea24.ro/echipa-de-robotica-brickbot-a-colegiului-national-unirea-aduce-educatia-steam-in-mediul-rural-prin-proiectul-first-step-into-steam/' },
      { outlet: 'Monitorul de Vrancea', date: '2026-10-07', headline: 'Echipa de robotică BrickBot a Colegiului Unirea aduce educația STEAM în mediul rural', url: 'https://www.monitoruldevrancea.ro/2026/10/07/echipa-de-robotica-brickbot-a-colegiului-unirea-aduce-educatia-steam-in-mediul-rural/' },
      { outlet: 'Ziarul de Vrancea', date: '2026-10-07', headline: 'Robotică în școlile rurale din Vrancea: BrickBot Focșani anunță ateliere pentru 120 de elevi', url: 'https://www.ziaruldevrancea.ro/special/educatie/foto-robotica-in-scolile-rurale-din-vrancea-brickbot-focsani-anunta-ateliere-pentru-120-de-elevi' },
    ],
  },
  {
    id: 'story-2', photo: 'gallery/decode/dsc05774.mt6oe0', featured: true, editedBy: ioana, editedAt: daysAgo(11),
    title: { en: 'A world record, and a place at the FIRST Championship', ro: 'Record mondial și calificare la Campionatul Mondial FIRST' },
    articles: [
      { outlet: 'AGERPRES', date: '2026-03-16', headline: 'Vrancea: Două echipe din Focșani vor reprezenta România la Campionatul Mondial de Robotică din America', url: 'https://agerpres.ro/educatie-stiinta/2026/03/16/vrancea-doua-echipe-din-focsani-vor-reprezenta-romania-la-campionatul-mondial-de-robotica-din-americ--1537845' },
      { outlet: 'Newsweek România', date: '2026-03-16', headline: 'Două echipe din Focșani vor reprezenta România la Campionatul Mondial de Robotică din America', url: 'https://newsweek.ro/stiinta/doua-echipe-focsani-reprezenta-romania-campionatul-mondial-robotica-america' },
      { outlet: 'Ziarul de Vrancea', date: '2026-03-15', headline: 'Elevii din Vrancea impresionează la Campionatul Național de Robotică: alianța „Cuza–Unirea” ajunge în finala FIRST Tech Challenge', url: 'https://www.ziaruldevrancea.ro/special/educatie/video-elevii-din-vrancea-impresioneaza-la-campionatul-national-de-robotica-alianta-cuza-unirea-ajunge-in-finala-first-tech-challenge' },
      { outlet: 'Jurnal de Vrancea', date: '2026-03-15', headline: 'Alianța AiCitizens (Cuza) și BrickBot (Unirea), în finala Concursului Național de Robotică First Tech Challenge', url: 'https://www.jurnaldevrancea.ro/alianta-aicitizens-cuza-si-brickbot-unirea-finala-concursului-national-de-robotica-first-tech-challenge/' },
    ],
  },
  {
    id: 'story-3', photo: 'projects/focsani-tech-challenge/cnu160-178.c4715h', featured: false, editedBy: vlad, editedAt: daysAgo(20),
    title: { en: 'Focșani Tech Challenge brings robotics closer to local students', ro: 'Focșani Tech Challenge aduce robotica mai aproape de elevii vrânceni' },
    articles: [
      { outlet: 'Monitorul de Vrancea', date: '2026-01-23', headline: 'Echipa BrickBot vă așteaptă de Ziua Unirii la „Focșani Tech Challenge”', url: 'https://www.monitoruldevrancea.ro/2026/01/23/echipa-brickbot-va-asteapta-de-ziua-unirii-la-focsani-tech-challenge/' },
      { outlet: 'Jurnal de Vrancea', date: '2026-01-26', headline: 'Focșani Tech Challenge 2026, competiția care aduce robotica mai aproape de elevii vrânceni', url: 'https://www.jurnaldevrancea.ro/focsani-tech-challenge-2026-competitia-care-aduce-robotica-mai-aproape-de-elevii-vranceni/' },
      { outlet: 'Monitorul de Vrancea', date: '2026-01-26', headline: 'Președintele Halici a premiat excelența în robotică la „Focșani Tech Challenge”, de Ziua Unirii Principatelor', url: 'https://www.monitoruldevrancea.ro/2026/01/26/galerie-foto-presedintele-halici-a-premiat-excelenta-in-robotica-la-focsani-tech-challenge-de-ziua-unirii-principatelor/' },
    ],
  },
];
addPreviewMedia(stories.map((s) => s.photo));
