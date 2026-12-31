import type { Json } from '@brickbot/supabase';
import { logActivity } from '../../../lib/data/activity';
import { EDITED_BY, bilingual, sb, toEdited, unwrap } from '../../../lib/data/live-kit';
import type { CoverageApi } from './api';
import { searchStories } from './search';
import { newestFirst } from './types';
import type { Article, Story, StoryInput } from './types';

type J = NonNullable<Json>;
const SELECT = `*, ${EDITED_BY}` as const;
type Row = { id: string; title: unknown; photo: string; featured: boolean; articles: unknown; updated_at: string; editor?: { email: string } | null };
const map = (r: Row): Story => ({ id: r.id, title: bilingual(r.title), photo: r.photo, featured: r.featured, articles: r.articles as Article[], ...toEdited(r) });
const columns = (i: StoryInput) => ({ title: i.title as unknown as J, photo: i.photo, featured: i.featured, articles: i.articles as unknown as J });
const log = (action: string, title: string, href: string) => logActivity({ action, targetLabel: title, module: 'In the press', href });

const list = async () => newestFirst((await unwrap(sb().from('press_stories').select(SELECT))).map((r) => map(r as Row)));

export const liveCoverage: CoverageApi = {
  list,
  async create(input) {
    const s = map(await unwrap(sb().from('press_stories').insert(columns(input)).select(SELECT).single()) as Row);
    log('added press story', s.title.en, `/coverage/${s.id}`);
    return s;
  },
  async update(id, input) {
    const old = await unwrap(sb().from('press_stories').select('id').eq('id', id).maybeSingle());
    if (!old) throw new Error('This story no longer exists.');
    const s = map(await unwrap(sb().from('press_stories').update(columns(input)).eq('id', id).select(SELECT).single()) as Row);
    log('edited press story', s.title.en, `/coverage/${s.id}`);
    return s;
  },
  async remove(id) {
    const old = await unwrap(sb().from('press_stories').select('title').eq('id', id).maybeSingle());
    if (!old) return;
    await unwrap(sb().from('press_stories').delete().eq('id', id));
    log('deleted press story', bilingual(old.title).en, '/coverage');
  },
  search: async (query) => searchStories(query, await list()),
};
