import { mapFunding, type FundingData, type FxRate } from '@brickbot/content';
import { content } from './content';
import sample from './sample.json';

export type Data = FundingData & { sample: boolean; fx: FxRate };
/** Only for the opt-in sample build, when the fx_rates table is missing (the seed value of the migration). */
const SAMPLE_FX: FxRate = { eurRon: 5.3491, rateDate: '2026-12-18' };

const sampleData = async (): Promise<Data> =>
  ({ ...mapFunding(sample.categories, sample.items, sample.progress, await content.loadMedia()), fx: await content.loadFx().catch(() => SAMPLE_FX), sample: true });

let cached: Promise<Data> | undefined;
/** One load per build. The sample is for local development and opt-in builds only: a real build fails loudly when Supabase is unreachable (CLAUDE.md §2). */
export function loadData(): Promise<Data> {
  cached ??= (async () => {
    // The dev server works on the sample by default (DONATE_LIVE=1 for the real data), like the CMS's dev preview.
    if (import.meta.env.DEV && !import.meta.env.DONATE_LIVE) return sampleData();
    try {
      return { ...(await content.loadFunding()), fx: await content.loadFx(), sample: false };
    } catch (e) {
      if (!(import.meta.env.DEV || import.meta.env.DONATE_SAMPLE)) throw e;
      console.warn(`[donate] using the SAMPLE catalogue: ${(e as Error).message}`);
      return sampleData();
    }
  })();
  return cached;
}
