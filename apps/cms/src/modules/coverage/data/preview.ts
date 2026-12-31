import { logActivity } from '../../../lib/data/activity';
import { nowIso, PREVIEW_ME as ME, previewDelay, previewFailSave } from '../../../lib/data/preview-kit';
import type { CoverageApi } from './api';
import { searchStories } from './search';
import { stories as seed } from './seed';
import { newestFirst } from './types';
import type { Story } from './types';

// The preview database. It lives in memory, so a reload starts again from the seed.
let stories = [...seed];
const log = (action: string, title: string, href: string) => logActivity({ action, targetLabel: title, module: 'In the press', href });

export const previewCoverage: CoverageApi = {
  async list() { await previewDelay(); return newestFirst(stories); },
  async create(input) {
    await previewDelay();
    previewFailSave();
    const s: Story = { ...input, id: crypto.randomUUID(), editedBy: ME, editedAt: nowIso() };
    stories = [...stories, s];
    log('added press story', s.title.en, `/coverage/${s.id}`);
    return s;
  },
  async update(id, input) {
    await previewDelay();
    previewFailSave();
    if (!stories.some((s) => s.id === id)) throw new Error('This story no longer exists.');
    const s: Story = { ...input, id, editedBy: ME, editedAt: nowIso() };
    stories = stories.map((x) => (x.id === id ? s : x));
    log('edited press story', s.title.en, `/coverage/${s.id}`);
    return s;
  },
  async remove(id) {
    await previewDelay();
    const old = stories.find((s) => s.id === id);
    if (!old) return;
    stories = stories.filter((s) => s.id !== id);
    log('deleted press story', old.title.en, '/coverage');
  },
  async search(query) { await previewDelay(60); return searchStories(query, newestFirst(stories)); },
};
