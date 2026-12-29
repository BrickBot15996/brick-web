/** Sample data for the preview: real content of the CMS, copied on 2026-12-29 (a selection); editors and edit times are invented. */
import { daysAgo } from '../../../lib/data/preview-kit';
import type { LinkCard } from './types';

export const cards: LinkCard[] = [
  { id: 'barlad-league-meet', title: 'Come to Bârlad League Meet!', display: 'natie.ro/meets/74', href: 'https://natie.ro/meets/74', icon: null, highlighted: true, image: 'links/1.z142tj', position: '', note: '', start: '', end: '' },
  { id: 'academy', title: 'Join the BrickBot Academy!', display: 'brickbot.ro/academy', href: 'https://brickbot.ro/academy', icon: null, highlighted: true, image: 'links/brickbot-academy.kxsgdj', position: '', note: '', start: '', end: '' },
  { id: 'donate', title: 'Donate to BrickBot', display: 'brickbot.ro/donate', href: 'https://brickbot.ro/donate', icon: null, highlighted: false, image: null, position: '', note: '', start: '', end: '' },
  { id: 'form-230', title: 'Redirect 3.5% of your income tax to us', display: 'brickbot.ro/formular230', href: 'https://brickbot.ro/formular230', icon: 'links/icons/icons-230.j3slcm.svg', highlighted: false, image: null, position: '', note: '', start: '2027-01-01', end: '2027-05-25' },
  { id: 'website', title: 'Visit our website', display: 'brickbot.ro', href: 'https://brickbot.ro/en/', icon: null, highlighted: false, image: null, position: '', note: '', start: '', end: '' },
];
export const edit = { editedBy: 'ana.popescu@brickbot.ro', editedAt: daysAgo(6, 10) };
