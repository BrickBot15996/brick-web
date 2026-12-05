/**
 * Alt text suggestions (docs/backend.md §9, `media` → `describe`): Cloudflare Workers AI looks at a library photo and
 * proposes a sentence in English and Romanian. Editors always see and can change it before saving.
 */
import type { Bilingual } from './types';
import { invokeFn } from './functions';
import { previewDelay } from './preview-kit';

// Keys chosen in the media picker during this visit: only these are described without asking, so opening an older
// item never fills (and dirties) it on its own; the Suggest button covers those.
const picked = new Set<string>();
export const markPicked = (keys: string[]) => { for (const k of keys) picked.add(k); };
/** True once for a key just picked; later calls return false. */
export const takePicked = (key: string) => picked.delete(key);

export async function suggestAlt(key: string): Promise<Bilingual> {
  if (import.meta.env.VITE_CMS_PREVIEW === 'true') {
    await previewDelay(900);
    return { en: 'Team members working on a robot in the pits.', ro: 'Membri ai echipei lucrând la un robot în zona de pit.' };
  }
  return (await invokeFn<{ alt: Bilingual }>('media', { action: 'describe', key })).alt;
}
