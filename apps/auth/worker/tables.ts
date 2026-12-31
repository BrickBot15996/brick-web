/**
 * What an assistant can reach in the CMS: one entry per content table. The field shapes are the website build's own
 * schemas (packages/content), so a value that would break a build is refused here. Names, modules and links are the ones
 * the CMS uses in "Latest changes".
 */
import * as s from '@brickbot/content/schemas';
import { z } from 'zod';

export interface Table {
  /** Every field the assistant sees. */
  schema: z.AnyZodObject;
  permission: 'cms.website' | 'cms.links' | 'cms.donate' | 'any';
  about: string;
  /** Primary key columns; more than one is written "a/b" in `id`. Default: id. */
  key?: string[];
  /** Seen but not changed here. */
  locked?: string[];
  /** On insert, the id the database makes up (`auto`) or a copy of the slug (`slug`). Otherwise the assistant gives it. */
  id?: 'auto' | 'slug';
  /** `one`: a single row with id 1. `fixed`: rows can be edited, not added or deleted. `read`: nothing changes here. */
  rows?: 'one' | 'fixed' | 'read';
  order?: string;
  /** "edited sponsor", in module "Support", linking to… */
  noun: string;
  module: string;
  href: (id: string) => string;
}

const W = 'cms.website', L = 'cms.links', D = 'cms.donate';

export const TABLES: Record<string, Table> = {
  blog_posts: {
    schema: s.post, permission: W, id: 'auto', locked: ['published_at', 'updated_at'], order: 'updated_at', noun: 'post', module: 'Blog', href: (id) => `/blog/posts/${id}`,
    about: 'BrickLog posts. `body` is Tiptap JSON per language: nodes paragraph, heading (level 2 or 3), bulletList, orderedList, listItem, blockquote, horizontalRule, hardBreak, image (attrs key, src, alt); marks bold, italic, link. `topics` and `projects` hold ids. Save as draft unless told to publish; scheduled needs publish_at.',
  },
  blog_topics: { schema: s.topic, permission: W, id: 'slug', noun: 'topic', module: 'Blog', href: (id) => `/blog/topics/${id}`, about: 'BrickLog topics.' },
  seasons: { schema: s.season, permission: W, locked: ['start_year'], order: 'start_year', noun: 'season', module: 'Seasons', href: (id) => `/seasons/${id}`, about: 'FTC seasons. `years` uses an en dash: 2026–27. Setting `current` to true takes it off the other season.' },
  season_events: { schema: s.seasonEvent, permission: W, id: 'auto', order: 'date', noun: 'event', module: 'Seasons', href: () => '/seasons', about: 'Events that are not on FTC Events, such as offseason cups.' },
  season_event_overrides: { schema: s.eventOverride, permission: W, key: ['season_id', 'code'], noun: 'event result', module: 'Seasons', href: (id) => `/seasons/${id.split('/')[0]}`, about: 'A custom rank or result for an event imported from FTC Events, by its event code.' },
  awards: { schema: s.award, permission: W, id: 'auto', order: 'season_id', noun: 'award', module: 'Seasons', href: (id) => `/seasons/awards?award=${id}`, about: 'Awards won. Tie one to an imported event (`event_code`) or an extra event (`extra_id`), not both.' },
  projects: { schema: s.project, permission: W, id: 'slug', noun: 'project', module: 'Projects', href: (id) => `/projects/${id}`, about: 'Projects; they are also the BrickLog project tags. At most 4 `stats`.' },
  timeline_milestones: { schema: s.milestone, permission: W, id: 'auto', order: 'occurred_on', noun: 'milestone', module: 'Team', href: (id) => `/team/timeline/${id}`, about: 'The Our Story timeline. `occurred_on` is YYYY, YYYY-MM or YYYY-MM-DD.' },
  team_page: { schema: s.teamPage, permission: W, rows: 'one', noun: 'team page', module: 'Team', href: () => '/team/mission', about: 'Mission, what drives us, values, what students do, team photo.' },
  impact_numbers: { schema: s.impact, permission: W, rows: 'fixed', noun: 'impact number', module: 'Home & FAQ', href: () => '/home-faq/impact', about: 'The four numbers on the homepage.' },
  join_page: { schema: s.joinPage, permission: W, rows: 'one', noun: 'join page', module: 'Join', href: () => '/join', about: 'Who can join.' },
  departments: { schema: s.department, permission: W, noun: 'department', module: 'Join', href: () => '/join', about: 'Departments on the Join page.' },
  gallery_items: { schema: s.galleryItem, permission: W, id: 'auto', order: 'date', noun: 'gallery item', module: 'Gallery', href: (id) => `/gallery/${id}`, about: 'Photos, clips (`key`) and YouTube videos (`youtube_id`). Copy width and height from `media`.' },
  sponsors: { schema: s.sponsor.extend({ tier_id: z.string() }), permission: W, order: 'name', noun: 'sponsor', module: 'Support', href: (id) => `/support/sponsors/${id}`, about: 'Sponsors of one season. `tier_id` is internal and never shown on the site. The id is a slug, unique across seasons.' },
  sponsor_tiers: { schema: s.tier, permission: W, noun: 'sponsor package', module: 'Support', href: () => '/support/tiers', about: 'Sponsorship packages, in euros. `benefits` = how many of sponsor_benefits, from the top, are included.' },
  sponsor_benefits: { schema: s.benefit, permission: W, id: 'auto', noun: 'package benefit', module: 'Support', href: () => '/support/tiers', about: 'The ordered benefit list the packages count from.' },
  support_docs: { schema: s.supportDocs, permission: W, rows: 'one', noun: 'support documents', module: 'Support', href: () => '/support/documents', about: 'The sample contract and how contracts work.' },
  sponsor_decks: { schema: s.deck, permission: W, key: ['season_id'], noun: 'sponsor deck', module: 'Support', href: () => '/support/documents', about: 'The sponsor deck PDF of each season.' },
  home_hero: { schema: s.hero, permission: W, rows: 'one', noun: 'home hero', module: 'Home & FAQ', href: () => '/home-faq/hero', about: 'Tagline, intro and media at the top of the homepage. A video needs a poster.' },
  faq_items: { schema: s.faq, permission: W, id: 'auto', noun: 'FAQ question', module: 'Home & FAQ', href: (id) => `/home-faq/faq/${id}`, about: 'Homepage FAQ. Answers are Markdown.' },
  form230_callout: { schema: s.form230, permission: W, rows: 'one', noun: 'Form 230 callout', module: 'Home & FAQ', href: () => '/home-faq/form-230', about: 'The tax redirect notice and the days it shows.' },
  press_stories: { schema: s.pressStory, permission: W, id: 'auto', noun: 'press story', module: 'In the press', href: (id) => `/coverage/${id}`, about: 'What the press wrote about the team, one row per story. `articles` lists every article that ran it: outlet, date (YYYY-MM-DD), the headline as published and the link. Keep at most one story `featured`.' },
  press_kit: { schema: s.press, permission: W, rows: 'one', noun: 'press kit', module: 'Press kit', href: () => '/press', about: 'Logos, press photos, descriptions and contact.' },
  site_settings: {
    schema: s.settings, permission: W, rows: 'one', noun: 'site settings', module: 'Site settings', href: () => '/settings',
    // Where people send money: changed by a person, in the CMS.
    locked: ['association_name', 'cif', 'bank', 'branch', 'iban', 'iban_ron'],
    about: 'Contact email, address, map and shared images. The association and bank details can only be changed by a person in the CMS.',
  },
  social_links: { schema: s.social, permission: W, key: ['network'], noun: 'social link', module: 'Site settings', href: () => '/settings', about: 'Social accounts, shared by the website and the linktree. `sort` is the icon order.' },
  link_cards: { schema: s.linkCard, permission: L, id: 'auto', noun: 'link card', module: 'Linktree', href: () => '/linktree', about: 'Linktree cards, English only. `starts_on` / `ends_on` limit when one shows. image, image_position ("50% 35%") and note (80 characters at most) are for highlighted cards.' },
  short_urls: { schema: s.shortUrl, permission: L, key: ['slug'], noun: 'short link', module: 'Short URLs', href: (id) => `/short-urls/${id}`, about: 'brickbot.ro/<slug> redirects.' },
  funding_categories: { schema: s.fundingCategory, permission: D, id: 'auto', noun: 'donation category', module: 'Donate', href: () => '/donate/categories', about: 'Categories of the donation site.' },
  funding_items: {
    schema: s.fundingItem.extend({ offline_cents: z.number().int().min(0) }), permission: D, id: 'auto', noun: 'donation item', module: 'Donate', href: (id) => `/donate/items/${id}`,
    about: 'What the team needs, in euro cents. kind unit: unit_price_cents, unit_label and quantity; kind single: price_cents; the other fields null. `offline_cents` is money received outside the site.',
  },
  media: {
    schema: s.media.extend({ folder: z.string(), uploaded_at: z.string() }), permission: 'any', rows: 'read', key: ['key'], order: 'uploaded_at', noun: 'file', module: 'Media', href: () => '/media',
    about: 'The media library. Photo, logo and PDF fields elsewhere hold a `key` from here. New files are uploaded by a person in the CMS.',
  },
};

export const keyOf = (t: Table) => t.key ?? ['id'];
/** The fields to read. Kept to the schema, so internal columns (who edited it, the audit label) stay out. */
export const fieldsOf = (t: Table) => Object.keys(t.schema.shape);
/** The fields an assistant may send. An id is only sent when it has to make one up. */
export function writable(t: Table, adding: boolean): z.AnyZodObject {
  const out = new Set(t.locked);
  if (t.rows === 'one' || t.id || (!adding && t.noun !== 'short link')) for (const k of keyOf(t)) out.add(k);
  return t.schema.omit(Object.fromEntries([...out].map((k) => [k, true])) as Record<string, true>).partial().strict();
}
