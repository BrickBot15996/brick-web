import { useRef } from 'react';
import { useRouter } from '@tanstack/react-router';
import { useCreateSeason, useSetCurrentSeason } from './data/hooks';
import type { SeasonRecord } from './data/types';
import { ftcOf, yearsOptions } from './events';
import type { Errors } from '../../lib/form';
import { useEditForm } from '../../lib/form';
import { isSlug, slugify } from '../../lib/slug';
import { SelectField, SlugField, TextField, ToggleField } from '../../components/edit';
import { FormDialog } from './ui';

interface Form { game: string; years: string; id: string; current: boolean }

export function NewSeasonDialog({ seasons, onClose }: { seasons: SeasonRecord[]; onClose: () => void }) {
  const router = useRouter();
  const create = useCreateSeason();
  const setCurrent = useSetCurrentSeason();
  const typedId = useRef(false);
  // Kept so that pressing again after a failed "make current" does not add the season twice.
  const made = useRef<SeasonRecord | null>(null);
  const form = useEditForm<Form>({
    initial: { game: '', years: '', id: '', current: false },
    validate: (v) => {
      const e: Errors = {};
      if (!v.game.trim()) e.game = 'Enter the game’s name.';
      if (!v.years) e.years = 'Choose the years.';
      else if (seasons.some((s) => s.years === v.years && s.id !== made.current?.id)) e.years = `There is already a season for ${v.years}.`;
      if (!v.id) e.id = 'Enter the page address.';
      else if (!isSlug(v.id)) e.id = 'Use small letters, numbers and single dashes, like into-the-deep.';
      // "awards" is the Awards tab's own address.
      else if (v.id === 'awards' || seasons.some((s) => s.id === v.id && s.id !== made.current?.id)) e.id = 'This address is taken. Choose another one.';
      return e;
    },
    derive: (next, changed) => (changed === 'game' && !typedId.current ? { ...next, id: slugify(next.game) } : next),
    save: async (v) => {
      made.current ??= await create.mutateAsync({ id: v.id, game: v.game.trim(), years: v.years, ftc: ftcOf(v.years) });
      if (v.current) {
        await setCurrent.mutateAsync(made.current.id).catch((e) => { throw new Error(`The season was added, but it isn’t current yet. ${e instanceof Error ? e.message : ''}`); });
      }
      return made.current;
    },
    onSaved: () => { onClose(); router.history.push(`/seasons/${made.current!.id}`); },
  });
  return (
    <FormDialog title="New season" form={form} onClose={onClose} submit="Add season">
      <TextField name="game" label="Game name" placeholder="BioBuzz" />
      <SelectField name="years" label="Years" placeholder="Choose the years" options={yearsOptions()} />
      <SlugField name="id" prefix="/seasons/" onManualEdit={() => { typedId.current = true; }} hint="Part of the web address. It can’t be changed later, because links and photo folders use it." />
      <ToggleField name="current" label="Make this the current season" hint="The website’s Seasons page opens on it." />
    </FormDialog>
  );
}
