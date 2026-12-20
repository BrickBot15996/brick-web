import { useQuery } from '@tanstack/react-query';
import { useContentMutation } from '../../../lib/data/hooks';
import { donateApi } from './api';
import type { CategoryPlanInput, FundingItemInput } from './types';

export const donateKeys = {
  all: ['donate'] as const,
  items: ['donate', 'items'] as const,
  categories: ['donate', 'categories'] as const,
  donations: ['donate', 'donations'] as const,
};

export const useItems = () => useQuery({ queryKey: donateKeys.items, queryFn: () => donateApi.listItems() });
export const useCategories = () => useQuery({ queryKey: donateKeys.categories, queryFn: () => donateApi.getCategories() });
export const useDonations = () => useQuery({ queryKey: donateKeys.donations, queryFn: () => donateApi.listDonations() });

export const useCreateItem = () => useContentMutation((input: FundingItemInput) => donateApi.createItem(input), donateKeys.all);
export const useUpdateItem = () => useContentMutation((a: { id: string; input: FundingItemInput }) => donateApi.updateItem(a.id, a.input), donateKeys.all);
// Removing an item detaches its donations (item_id set null), so every tab refreshes.
export const useDeleteItem = () => useContentMutation((id: string) => donateApi.removeItem(id), donateKeys.all);
export const useReorderItems = () => useContentMutation((ids: string[]) => donateApi.reorderItems(ids), donateKeys.items);
export const useSaveCategories = () => useContentMutation((input: CategoryPlanInput) => donateApi.saveCategories(input), donateKeys.all);
export const useHideName = () => useContentMutation((id: string) => donateApi.hideDonorName(id), donateKeys.donations);
