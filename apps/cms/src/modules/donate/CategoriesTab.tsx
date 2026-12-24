import { BilingualField, Callout, Repeater, Section, SettingsError, SettingsPage, SettingsSkeleton, SlugField } from '../../components/edit';
import type { Errors } from '../../lib/form';
import { uid, useEditForm } from '../../lib/form';
import { isSlug, slugify } from '../../lib/slug';
import { useCategories, useSaveCategories } from './data/hooks';
import type { CategoryPlan, CategoryPlanInput } from './data/types';

interface Row { k: string; id: string | null; slug: string; name: { en: string; ro: string } }
interface CatsForm { categories: Row[] }

const toForm = (p: CategoryPlan): CatsForm => ({ categories: p.categories.map((c) => ({ k: uid(), id: c.id, slug: c.slug, name: { ...c.name } })) });
const slugOf = (r: Row) => r.slug.trim() || slugify(r.name.en);

function validate(f: CatsForm): Errors {
  const e: Errors = {};
  const seen = new Set<string>();
  f.categories.forEach((r, i) => {
    if (!r.name.en.trim()) e[`categories.${i}.name.en`] = 'Give the category a name.';
    if (!r.name.ro.trim()) e[`categories.${i}.name.ro`] = 'Add the Romanian name.';
    const s = slugOf(r);
    if (r.slug.trim() && !isSlug(s)) e[`categories.${i}.slug`] = 'Use lowercase letters, numbers and single hyphens, like robot-parts.';
    else if (s && seen.has(s)) e[`categories.${i}.slug`] = 'Another category already uses this address. Pick another one.';
    seen.add(s);
  });
  return e;
}

const toInput = (f: CatsForm): CategoryPlanInput => ({
  categories: f.categories.map((r) => ({ id: r.id, slug: slugOf(r), name: { en: r.name.en.trim(), ro: r.name.ro.trim() } })),
});

export function CategoriesTab() {
  const q = useCategories();
  if (q.isPending) return <SettingsSkeleton />;
  if (q.isError) return <SettingsError text="Couldn’t load the categories." onRetry={() => void q.refetch()} />;
  return <CategoriesEditor plan={q.data} />;
}

function CategoriesEditor({ plan }: { plan: CategoryPlan }) {
  const save = useSaveCategories();
  const form = useEditForm<CatsForm>({ initial: toForm(plan), validate, save: (v) => save.mutateAsync(toInput(v)) });
  return (
    <SettingsPage form={form} title="Categories" edited={{ by: plan.editedBy, at: plan.editedAt }}>
      <Callout>Categories group the items on the donation site, in this order. To delete one that still has items, move them to another category first.</Callout>
      <Section title="Categories">
        <Repeater name="categories" label="Categories" itemLabel="Category" addLabel="Add a category" empty="No categories yet." summary={(i) => form.values.categories[i]?.name.en ?? ''} blank={() => ({ k: uid(), id: null, slug: '', name: { en: '', ro: '' } })}>
          {(i) => (
            <>
              <BilingualField name={`categories.${i}.name`} label="Name" />
              <SlugField name={`categories.${i}.slug`} saved={plan.categories.find((c) => c.id === form.values.categories[i]?.id)?.slug} suggest={slugify(form.values.categories[i]?.name.en ?? '')} hint="Leave empty to make it from the English name." />
            </>
          )}
        </Repeater>
      </Section>
    </SettingsPage>
  );
}
