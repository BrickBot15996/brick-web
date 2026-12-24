import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Icon, Tag } from '@brickbot/ui';
import { useParams, useRouter } from '@tanstack/react-router';
import { useCreatePost, useDeletePost, usePosts, useTopics, useUpdatePost } from './data/hooks';
import { emptyDoc, isEmptyDoc, readingMinutes } from './data/doc';
import type { RichDoc } from './data/doc';
import { publishIssues } from './data/rules';
import type { Post, PostInput, PostStatus } from './data/types';
import { RichText } from './RichText';
import { useProjects } from '../projects/data/hooks';
import { useSeasons } from '../../lib/data/hooks';
import { useShell } from '../../lib/shell';
import { getPath, useEditForm, useForm } from '../../lib/form';
import type { Errors } from '../../lib/form';
import { isSlug, slugify } from '../../lib/slug';
import { BilingualField, Callout, DateField, DateTimeField, EditorFrame, EditorMissing, EditorSkeleton, fid, ImageField, Section, SelectField, SlugField, TagPicker } from '../../components/edit';

const WEBSITE = import.meta.env.VITE_WEBSITE_URL;

interface PostForm {
  title: { en: string; ro: string };
  slug: string;
  excerpt: { en: string; ro: string };
  cover: string | null;
  body: { en: RichDoc; ro: RichDoc };
  topics: string[];
  projects: string[];
  season: string;
  status: PostStatus;
  publishAt: string;
  postDate: string;
  seo: { title: { en: string; ro: string }; description: { en: string; ro: string } };
}

const pair = () => ({ en: '', ro: '' });

function toForm(p?: Post): PostForm {
  if (!p) return { title: pair(), slug: '', excerpt: pair(), cover: null, body: { en: emptyDoc(), ro: emptyDoc() }, topics: [], projects: [], season: '', status: 'draft', publishAt: '', postDate: '', seo: { title: pair(), description: pair() } };
  return {
    title: { ...p.title }, slug: p.slug, excerpt: { ...p.excerpt }, cover: p.cover, body: { en: p.body.en, ro: p.body.ro },
    topics: [...p.topics], projects: [...p.projects], season: p.season ?? '', status: p.status, publishAt: p.publishAt ?? '', postDate: p.postDate ?? '',
    seo: { title: { ...p.seo.title }, description: { ...p.seo.description } },
  };
}

const trimPair = (x: { en: string; ro: string }) => ({ en: x.en.trim(), ro: x.ro.trim() });

function fromForm(f: PostForm): PostInput {
  return {
    title: trimPair(f.title), slug: f.slug.trim(), excerpt: trimPair(f.excerpt), cover: f.cover, body: f.body,
    topics: f.topics, projects: f.projects, season: f.season || null, status: f.status,
    publishAt: f.status === 'scheduled' ? f.publishAt || null : null,
    postDate: f.postDate || null,
    seo: { title: trimPair(f.seo.title), description: trimPair(f.seo.description) },
  };
}

const LANG = { en: 'English', ro: 'Romanian' } as const;

/** What stops the post going live: one entry per field, so the panel, the field messages and the counts always agree. */
function missingItems(f: PostForm): { name: string; label: string; error: string }[] {
  const issues = publishIssues({ title: f.title, excerpt: f.excerpt, body: f.body, topics: f.topics });
  const out: { name: string; label: string; error: string }[] = [];
  const add = (name: string, label: string) => out.push({ name, label, error: `Add the ${label} before this can go live.` });
  for (const l of ['en', 'ro'] as const) if (issues[l].includes('title')) add(`title.${l}`, `${LANG[l]} title`);
  for (const l of ['en', 'ro'] as const) if (issues[l].includes('excerpt')) add(`excerpt.${l}`, `${LANG[l]} short summary`);
  for (const l of ['en', 'ro'] as const) if (issues[l].includes('body')) add(`body.${l}`, `${LANG[l]} text`);
  if (issues.topics) out.push({ name: 'topics', label: 'A topic', error: 'Pick at least one topic before this can go live.' });
  if (f.status === 'scheduled' && !f.publishAt) out.push({ name: 'publishAt', label: 'The time it goes live', error: 'Pick the time it should go live.' });
  return out;
}

function validate(f: PostForm, taken: string[], savedPublishAt: string): Errors {
  const e: Errors = {};
  if (!f.title.en.trim()) e['title.en'] = 'Give the post an English title.';
  const slug = f.slug.trim();
  if (!slug) e.slug = 'Type a page address, like our-first-meet.';
  else if (!isSlug(slug)) e.slug = 'Use lowercase letters, numbers and single hyphens.';
  else if (taken.includes(slug)) e.slug = 'Another post already uses this address. Change it a little.';
  if (f.status !== 'draft') for (const m of missingItems(f)) if (m.name !== 'publishAt') e[m.name] ??= m.error;
  if (f.status === 'scheduled') {
    if (!f.publishAt) e.publishAt = 'Pick the time it should go live.';
    else if (f.publishAt !== savedPublishAt && Date.parse(f.publishAt) <= Date.now()) e.publishAt = 'Pick a time in the future, or choose Published to go live now.';
  }
  return e;
}

export function PostEdit() {
  const { id } = useParams({ strict: false }) as { id: string };
  const q = usePosts();
  if (q.isPending) return <EditorSkeleton />;
  const post = q.data?.find((p) => p.id === id);
  if (!post) return <EditorMissing noun="post" backHref="/blog/posts" backLabel="All posts" />;
  return <PostEditor key={post.id} post={post} />;
}

export function PostNew() {
  return <PostEditor key="new" />;
}

function PostEditor({ post }: { post?: Post }) {
  const router = useRouter();
  const { session } = useShell();
  const all = usePosts().data ?? [];
  const topics = useTopics().data ?? [];
  const projects = useProjects().data ?? [];
  const seasons = useSeasons().data ?? [];
  const create = useCreatePost();
  const update = useUpdatePost();
  const del = useDeletePost();
  const autoSlug = useRef(!post);

  const form = useEditForm<PostForm>({
    initial: toForm(post),
    validate: (v) => validate(v, all.filter((p) => p.id !== post?.id).map((p) => p.slug), post?.publishAt ?? ''),
    derive: (next, changed) => (changed === 'title.en' && autoSlug.current ? { ...next, slug: slugify(next.title.en) } : next),
    save: (v) => (post ? update.mutateAsync({ id: post.id, input: fromForm(v) }) : create.mutateAsync(fromForm(v))),
    onSaved: (res) => { if (!post) router.history.replace(`/blog/posts/${(res as Post).id}`); },
  });

  const [lang, setLang] = useState<'en' | 'ro'>('en');
  const v = form.values;
  const folder = isSlug(v.slug.trim()) ? `blog/${v.slug.trim()}/` : 'blog/';
  const who = (email: string) => (email === session.email ? 'You' : email);
  const title = post ? post.title.en || 'Untitled post' : 'New post';

  return (
    <EditorFrame
      form={form}
      title={title}
      edited={post ? { by: post.editedBy, at: post.editedAt } : null}
      back={{ href: '/blog/posts', label: 'All posts' }}
      viewHref={post?.status === 'published' ? `${WEBSITE}/en/blog/${post.slug}` : undefined}
      remove={post ? { noun: 'post', run: () => del.mutateAsync(post.id), then: '/blog/posts' } : undefined}
    >
      <Section id="post-title" title="Title and status">
        <StatusPanel onJump={(name) => { if (name.startsWith('body.')) setLang(name.slice(5) as 'en' | 'ro'); }}
          by={post ? <>Created by <b>{who(post.createdBy) || 'unknown'}</b> · last edited by <b>{who(post.editedBy) || 'unknown'}</b></> : <>Created by <b>You</b> once it is saved.</>} />
        <BilingualField name="title" label="Title" />
        <SlugField name="slug" prefix="/blog/" saved={post?.slug} suggest={slugify(v.title.en)} hint={post ? undefined : 'It starts as the English title.'} onManualEdit={() => { autoSlug.current = false; }} />
      </Section>

      <Section id="post-cover" title="Cover and summary">
        <ImageField name="cover" label="Cover photo" tile="dark" optional folders={[folder]} hint="Shows on the post page and when the post is shared." />
        <BilingualField name="excerpt" label="Short summary" multiline softMax={200} hint="Two sentences at most. It shows in the list of posts." />
      </Section>

      <Section id="post-text" title="Post text" note="Write both languages. The title is already the page’s main heading.">
        <BodyPair folders={[folder]} lang={lang} setLang={setLang} />
      </Section>

      <Section id="post-topics" title="Topics and season">
        <TagPicker name="topics" label="Topics" options={topics.map((t) => ({ value: t.id, label: t.name.en }))} placeholder="Add a topic" emptyText="Every topic is already added." hint="At least one is needed before the post can go live." />
        <TagPicker name="projects" label="Projects" optional options={projects.map((p) => ({ value: p.id, label: p.name.en }))} placeholder="Add a project" emptyText="Every project is already added." hint="The post also appears on those project pages." />
        <SelectField name="season" label="Season" optional placeholder="No season" options={seasons.map((s) => ({ value: s.id, label: `${s.game} ${s.years}` }))} />
      </Section>

      <SeoSection />
    </EditorFrame>
  );
}

// ───────── body: two editors ─────────

function BodyPair({ folders, lang, setLang }: { folders: string[]; lang: 'en' | 'ro'; setLang: (l: 'en' | 'ro') => void }) {
  const form = useForm();
  const settled = form.settled.body as unknown as { en: RichDoc; ro: RichDoc };
  const empty = { en: isEmptyDoc(settled.en), ro: isEmptyDoc(settled.ro) };
  const gap = empty.en !== empty.ro ? (empty.ro ? 'ro' : 'en') : null;

  return (
    <div className="blog-body" data-lang={lang}>
      <div className="blog-lt" role="tablist" aria-label="Language of the text">
        {(['en', 'ro'] as const).map((l) => (
          <button key={l} type="button" role="tab" id={`blog-tab-${l}`} aria-selected={lang === l} aria-controls={`blog-panel-${l}`} className="blog-lt__tab" onClick={() => setLang(l)}>
            {LANG[l]}{empty[l] && <span className="blog-lt__flag"> · empty</span>}
          </button>
        ))}
      </div>
      <div className="blog-body__cols">
        {(['en', 'ro'] as const).map((l) => {
          const error = form.errors[`body.${l}`];
          return (
            <div key={l} className="blog-col" id={`blog-panel-${l}`} role="tabpanel" aria-labelledby={`blog-tab-${l}`} data-on={lang === l}>
              <Tag className="langtag" decorative>{l.toUpperCase()}</Tag>
              <RichText name={`body.${l}`} label={`Post text, ${LANG[l]}`} folders={folders} />
              {error && <p className="field__error" id={`${fid(`body.${l}`)}-err`}>{error}</p>}
              {gap === l && !error && <p className="field__gap"><Icon name="alert" />{l === 'ro' ? 'Romanian text is missing.' : 'English text is missing.'}</p>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ───────── publishing ─────────

/** One line at the top of the editor ("Draft · 3 things missing") that opens the choice of status and what is left to do. */
function StatusPanel({ by, onJump }: { by: ReactNode; onJump: (name: string) => void }) {
  const form = useForm();
  const status = form.get('status') as PostStatus;
  const missing = missingItems({ ...(form.settled as unknown as PostForm), status });
  const n = missing.length;
  const jump = (name: string) => {
    onJump(name);
    // A frame, so the language tab has switched before its editor takes focus.
    requestAnimationFrame(() => {
      const el = document.getElementById(fid(name));
      el?.focus({ preventScroll: true });
      el?.scrollIntoView({ block: 'center' });
    });
  };
  return (
    <details className="blog-pub">
      <summary>
        <span className="blog-pub__status">{STATUSES.find((s) => s.value === status)?.label}</span>
        <span className="blog-pub__left" data-missing={n > 0 || undefined}><Icon name={n ? 'alert' : 'check'} />{n === 0 ? 'Nothing missing' : n === 1 ? '1 thing missing' : `${n} things missing`}</span>
        <span className="blog-pub__open">Change status<Icon name="down" /></span>
      </summary>
      <div className="blog-pub__body">
        <StatusPicker />
        {status === 'scheduled' && <DateTimeField name="publishAt" label="Goes live at" hint="It can take up to a day after this time to appear on the website." />}
        {n > 0 && (
          <div className="blog-ready">
            <p>Needed before it can go live:</p>
            <ul>{missing.map((m) => <li key={m.name}><button type="button" className="btn btn--ghost btn--sm" onClick={() => jump(m.name)}>{m.label}</button></li>)}</ul>
          </div>
        )}
        <DateField name="postDate" label="Date shown on the post" optional hint="Leave empty to use the day it is published." />
        <ReadingTime />
        {status === 'published' && <Callout>It appears on the website after the next Publish.</Callout>}
        <p className="blog-by">{by}</p>
      </div>
    </details>
  );
}

const STATUSES: { value: PostStatus; label: string; hint: string }[] = [
  { value: 'draft', label: 'Draft', hint: 'Only the team sees it.' },
  { value: 'scheduled', label: 'Scheduled', hint: 'Goes live at a time you choose.' },
  { value: 'published', label: 'Published', hint: 'On the website after the next Publish.' },
];

function StatusPicker() {
  const form = useForm();
  const status = form.get('status') as PostStatus;
  const base = fid('status');
  return (
    <div className="field" role="radiogroup" aria-labelledby={`${base}-label`}>
      <span className="field__label" id={`${base}-label`}>Status</span>
      <div className="blog-status">
        {STATUSES.map((s) => (
          <label key={s.value} className="blog-status__opt">
            <input type="radio" name={base} className="sr-only" value={s.value} checked={status === s.value} aria-describedby={`${base}-hint-${s.value}`}
              onChange={() => form.set('status', s.value)} />
            <span className="blog-status__chip"><span className="blog-status__name">{s.label}</span><span className="blog-status__hint" id={`${base}-hint-${s.value}`}>{s.hint}</span></span>
          </label>
        ))}
      </div>
    </div>
  );
}

function ReadingTime() {
  const form = useForm();
  const body = getPath(form.values, 'body') as { en: RichDoc; ro: RichDoc };
  const one = (l: 'en' | 'ro') => { const m = readingMinutes(body[l]); return m === 0 ? 'no text yet' : `${m} min`; };
  return <p className="blog-read tnum">Reading time: English {one('en')} · Romanian {one('ro')}</p>;
}

// ───────── SEO ─────────

function SeoSection() {
  const form = useForm();
  const filled = ['seo.title.en', 'seo.title.ro', 'seo.description.en', 'seo.description.ro'].some((p) => (getPath(form.values, p) as string).trim() !== '');
  return (
    <details className="blog-seo">
      <summary><span className="esec__title">Search engines and social media</span><span className="blog-seo__note">Optional{filled ? ' · set' : ''}</span></summary>
      <div className="blog-seo__body">
        <p className="esec__note">Leave empty to use the title and short summary. Search results show about 60 characters of title and 160 of description.</p>
        <BilingualField name="seo.title" label="Title in search results" optional softMax={60} />
        <BilingualField name="seo.description" label="Description in search results" optional multiline softMax={160} />
      </div>
    </details>
  );
}
