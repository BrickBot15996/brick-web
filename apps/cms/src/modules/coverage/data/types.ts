import type { Bilingual, Edited } from '../../../lib/data';

/** One link: who published it, when, under which headline. The headline stays in the language it was published in. */
export interface Article { outlet: string; /** YYYY-MM-DD */ date: string; headline: string; url: string }
/** Something the press wrote about, with every article that covered it (newest first). */
export interface Story extends Edited {
  id: string;
  title: Bilingual;
  /** CDN key. */
  photo: string;
  /** Shown large at the top of the page. */
  featured: boolean;
  articles: Article[];
}
/** What the editor saves; the data layer fills in the id and who edited. */
export type StoryInput = Omit<Story, 'id' | 'editedBy' | 'editedAt'>;

/** The page's order: a story is as new as its latest article. */
export const newestFirst = (list: Story[]): Story[] =>
  list.map((s) => ({ ...s, articles: [...s.articles].sort((a, b) => b.date.localeCompare(a.date)) })).sort((a, b) => b.articles[0].date.localeCompare(a.articles[0].date));
