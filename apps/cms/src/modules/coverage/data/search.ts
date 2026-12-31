import { rankSearch } from '../../../lib/data/search';
import type { Story } from './types';

export const storyText = (s: Story) => `${s.title.en} ${s.title.ro} ${s.articles.map((a) => `${a.outlet} ${a.headline}`).join(' ')}`;
export const searchStories = (query: string, stories: Story[]) =>
  rankSearch(query, stories.map((s) => ({ item: { id: s.id, label: s.title.en, hint: `In the press · ${s.articles[0].date.slice(0, 4)}`, href: `/coverage/${s.id}` }, text: storyText(s) })));
