import { defineApi } from '../../../lib/data/module';
import type { SearchItem } from '../../../lib/data/search';
import { liveCoverage } from './live';
import { previewCoverage } from './preview';
import type { Story, StoryInput } from './types';

/** The contract of this module's data. Lists return full records. Every mutation calls `logActivity`. */
export interface CoverageApi {
  /** Stories, newest first. */
  list(): Promise<Story[]>;
  create(input: StoryInput): Promise<Story>;
  update(id: string, input: StoryInput): Promise<Story>;
  remove(id: string): Promise<void>;
  /** Items for the jump palette (≤ 5). */
  search(query: string): Promise<SearchItem[]>;
}

export const coverageApi = defineApi<CoverageApi>({ preview: previewCoverage, live: liveCoverage });
