import { useQuery } from '@tanstack/react-query';
import { useContentMutation } from '../../../lib/data/hooks';
import { coverageApi } from './api';
import type { StoryInput } from './types';

export const coverageKeys = { all: ['coverage'] as const };

export function useStories() {
  return useQuery({ queryKey: coverageKeys.all, queryFn: () => coverageApi.list() });
}
export function useCreateStory() {
  return useContentMutation((input: StoryInput) => coverageApi.create(input), coverageKeys.all);
}
export function useUpdateStory() {
  return useContentMutation((a: { id: string; input: StoryInput }) => coverageApi.update(a.id, a.input), coverageKeys.all);
}
export function useDeleteStory() {
  return useContentMutation((id: string) => coverageApi.remove(id), coverageKeys.all);
}
