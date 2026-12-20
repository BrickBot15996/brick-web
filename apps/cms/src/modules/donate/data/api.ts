import { defineApi } from '../../../lib/data/module';
import type { SearchItem } from '../../../lib/data/search';
import { liveDonate } from './live';
import { previewDonate } from './preview';
import type { CategoryPlan, CategoryPlanInput, Donation, FundingItem, FundingItemInput } from './types';

/** The donation catalogue (items, categories) and the donations it received. Items come back in site order (`sort`). */
export interface DonateApi {
  listItems(): Promise<FundingItem[]>;
  createItem(input: FundingItemInput): Promise<FundingItem>;
  updateItem(id: string, input: FundingItemInput): Promise<FundingItem>;
  removeItem(id: string): Promise<void>;
  /** Sets the site order to the given ids. */
  reorderItems(ids: string[]): Promise<void>;
  getCategories(): Promise<CategoryPlan>;
  /** Rejects when a removed category still has items. */
  saveCategories(input: CategoryPlanInput): Promise<CategoryPlan>;
  /** Newest first. */
  listDonations(): Promise<Donation[]>;
  /** Moderation: clears the public name (donor_name), keeps the money. */
  hideDonorName(id: string): Promise<void>;
  search(query: string): Promise<SearchItem[]>;
}

export const donateApi = defineApi<DonateApi>({ preview: previewDonate, live: liveDonate });
