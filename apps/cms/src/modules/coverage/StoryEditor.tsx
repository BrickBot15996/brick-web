import { useParams, useRouter } from '@tanstack/react-router';
import { BilingualField, DateField, EditorFrame, EditorMissing, EditorSkeleton, ImageField, Repeater, Section, TextField, ToggleField } from '../../components/edit';
import { isUrl } from '../../lib/format';
import type { Errors } from '../../lib/form';
import { uid, useEditForm } from '../../lib/form';
import { useCreateStory, useDeleteStory, useStories, useUpdateStory } from './data/hooks';
import type { Article, Story, StoryInput } from './data/types';

interface StoryForm { title: { en: string; ro: string }; photo: string | null; featured: boolean; articles: (Article & { k: string })[] }

const blank = () => ({ k: uid(), outlet: '', date: '', headline: '', url: '' });
const toForm = (s?: Story): StoryForm => ({
  title: { en: s?.title.en ?? '', ro: s?.title.ro ?? '' }, photo: s?.photo ?? null, featured: s?.featured ?? false,
  articles: s ? s.articles.map((a) => ({ ...a, k: uid() })) : [blank()],
});
const fromForm = (f: StoryForm): StoryInput => ({
  title: { en: f.title.en.trim(), ro: f.title.ro.trim() }, photo: f.photo!, featured: f.featured,
  articles: f.articles.map((a) => ({ outlet: a.outlet.trim(), date: a.date, headline: a.headline.trim(), url: a.url.trim() })),
});

/** `others`: address of every article in the other stories → that story's title. */
function validate(f: StoryForm, others: Map<string, string>): Errors {
  const e: Errors = {};
  if (!f.title.en.trim()) e['title.en'] = 'Say in a few words what happened.';
  if (!f.title.ro.trim()) e['title.ro'] = 'Add the Romanian title too.';
  if (!f.photo) e.photo = 'Choose a photo for this story.';
  if (f.articles.length === 0) e.articles = 'Add at least one article.';
  f.articles.forEach((a, i) => {
    const url = a.url.trim();
    if (!a.outlet.trim()) e[`articles.${i}.outlet`] = 'Say who published it.';
    if (!a.date) e[`articles.${i}.date`] = 'Say when it was published.';
    if (!a.headline.trim()) e[`articles.${i}.headline`] = 'Copy the article’s headline.';
    if (!url || !isUrl(url)) e[`articles.${i}.url`] = 'Enter a full address that starts with https://.';
    else if (others.has(url)) e[`articles.${i}.url`] = `This article is already in “${others.get(url)}”.`;
    else if (f.articles.findIndex((b) => b.url.trim() === url) < i) e[`articles.${i}.url`] = 'This article is already in the list.';
  });
  return e;
}

export function StoryEdit() {
  const { id } = useParams({ strict: false }) as { id: string };
  const q = useStories();
  if (q.isPending) return <EditorSkeleton />;
  const story = q.data?.find((s) => s.id === id);
  if (!story) return <EditorMissing noun="story" backHref="/coverage" backLabel="All stories" />;
  return <StoryEditor key={story.id} story={story} />;
}

export function StoryNew() {
  return <StoryEditor key="new" />;
}

function StoryEditor({ story }: { story?: Story }) {
  const router = useRouter();
  const all = useStories().data ?? [];
  const create = useCreateStory();
  const update = useUpdateStory();
  const del = useDeleteStory();
  const form = useEditForm<StoryForm>({
    initial: toForm(story),
    validate: (v) => validate(v, new Map(all.filter((s) => s.id !== story?.id).flatMap((s) => s.articles.map((a) => [a.url, s.title.en] as const)))),
    save: (v) => (story ? update.mutateAsync({ id: story.id, input: fromForm(v) }) : create.mutateAsync(fromForm(v))),
    onSaved: (res) => { if (!story) router.history.replace(`/coverage/${(res as Story).id}`); },
  });
  return (
    <EditorFrame
      form={form}
      title={story ? story.title.en : 'New story'}
      edited={story ? { by: story.editedBy, at: story.editedAt } : null}
      back={{ href: '/coverage', label: 'All stories' }}
      remove={story ? { noun: 'story', run: () => del.mutateAsync(story.id), then: '/coverage' } : undefined}
    >
      <Section title="Story">
        <BilingualField name="title" label="Title" softMax={80} hint="What happened, in our words. The articles keep their own headlines." />
        <ImageField name="photo" label="Photo" tile="dark" folders={['press/photos/', 'gallery/', 'seasons/', 'projects/']} />
        <ToggleField name="featured" label="Featured" hint="Shown large at the top of the page, above the other stories. Best kept to one." />
      </Section>
      <Section title="Articles" note="Every article about this story. The newest date decides the story’s place on the page.">
        <Repeater name="articles" label="Articles" itemLabel="Article" addLabel="Add an article" summary={(i) => [form.values.articles[i]?.outlet, form.values.articles[i]?.headline].filter(Boolean).join(': ')} empty="No articles yet." blank={blank}>
          {(i) => (
            <>
              <TextField name={`articles.${i}.url`} label="Link" type="url" placeholder="https://" />
              <TextField name={`articles.${i}.outlet`} label="Published by" placeholder="Monitorul de Vrancea" />
              <DateField name={`articles.${i}.date`} label="Published on" />
              <TextField name={`articles.${i}.headline`} label="Headline" hint="As published." />
            </>
          )}
        </Repeater>
      </Section>
    </EditorFrame>
  );
}
