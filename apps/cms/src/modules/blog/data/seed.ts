/** Sample data for the preview: the starting topics. There are no posts until the owner picks which real ones to copy here (2026-12-29). */
import { daysAgo } from '../../../lib/data/preview-kit';
import type { Post, Topic } from './types';

const ana = 'ana.popescu@brickbot.ro', matei = 'matei.ionescu@brickbot.ro', ioana = 'ioana.radu@brickbot.ro', vlad = 'vlad.stan@brickbot.ro';

const topicRows: [string, string, string][] = [
  ['competition', 'Competition recaps', 'Competiții'],
  ['engineering', 'Engineering', 'Inginerie'],
  ['programming', 'Programming', 'Programare'],
  ['design', 'Design', 'Design'],
  ['outreach', 'Outreach', 'Outreach'],
  ['sponsors', 'Sponsors', 'Sponsori'],
  ['media', 'Media', 'Media'],
  ['team-life', 'Team life', 'Viața în echipă'],
  ['announcements', 'Announcements', 'Anunțuri'],
];
export const topics: Topic[] = topicRows.map(([id, en, ro], order) => ({
  id, slug: id, name: { en, ro }, order, editedBy: [ana, matei, ioana, vlad][order % 4], editedAt: daysAgo(30 + order, 12),
}));

export const posts: Post[] = [];
