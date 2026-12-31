/** zod schemas of the rows the loaders read (only the columns anon may select, docs/backend.md). */
import { z } from 'zod';

const bi = z.object({ en: z.string(), ro: z.string() });
const key = z.string().nullable();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}/);
const arr = <T extends z.ZodTypeAny>(t: T) => z.array(t);

export const season = z.object({
  id: z.string(), game: z.string(), years: z.string().regex(/^\d{4}–\d{2}$/), start_year: z.number().int(), ftc: z.number().int().nullable(),
  current: z.boolean(), game_logo: key, team_photo: key, robot: key, onshape: z.string(), portfolio_pdf: key, portfolio_cover: key,
});
export const eventOverride = z.object({ season_id: z.string(), code: z.string(), rank: z.number().int().nullable(), result: bi, note: z.string() });
export const seasonEvent = z.object({ id: z.string(), season_id: z.string(), name: bi, date: z.string(), place: bi, place_url: z.string(), result: bi });
export const award = z.object({ id: z.string(), season_id: z.string(), name: bi, event: bi, event_code: z.string().nullable(), extra_id: z.string().nullable(), type: z.string().nullable() });

export const project = z.object({
  id: z.string(), slug: z.string(), name: bi, summary: bi, logo: key, icon: key, external: z.string().nullable(),
  stats: arr(z.object({ value: z.string(), label: bi })),
  body: z.object({ en: arr(z.string()), ro: arr(z.string()) }),
  facts: arr(z.object({ label: bi, value: bi })),
  photos: arr(z.object({ key: z.string(), width: z.number().optional(), height: z.number().optional(), alt: bi, caption: bi.optional() })),
  partners: arr(z.object({ name: z.string(), logo: z.string().nullish(), href: z.string().nullish() })),
  next_edition: z.string().nullable(),
  sort: z.number(),
});
export const topic = z.object({ id: z.string(), slug: z.string(), name: bi, sort: z.number() });
const doc = z.object({ type: z.literal('doc') }).passthrough();
export const post = z.object({
  id: z.string(), slug: z.string(), title: bi, excerpt: bi, body: z.object({ en: doc, ro: doc }), cover: key,
  topics: arr(z.string()), projects: arr(z.string()), season_id: z.string().nullable(),
  status: z.enum(['draft', 'scheduled', 'published']), publish_at: z.string().nullable(), published_at: z.string().nullable(), post_date: z.string().nullable(),
  seo: z.object({ title: bi, description: bi }), updated_at: z.string(),
});

export const milestone = z.object({ id: z.string(), occurred_on: z.string(), title: bi, text: bi, image: key });
export const teamPage = z.object({ id: z.literal(1), mission: bi, drive: bi, values: arr(z.object({ name: bi, line: bi })), students_do: bi, team_photo: key });
export const impact = z.object({ id: z.enum(['years', 'awards', 'reached', 'events']), value: z.number().nullable(), suffix: z.string(), label: bi, sort: z.number() });
export const joinPage = z.object({ id: z.literal(1), requirements: bi });
export const department = z.object({ id: z.string(), name: bi, description: bi, photos: arr(z.object({ file: z.string(), alt: bi })), sort: z.number() });

export const galleryItem = z.object({
  id: z.string(), kind: z.enum(['photo', 'video', 'youtube']), key: key, youtube_id: z.string().nullable(), width: z.number(), height: z.number(),
  season_id: z.string().nullable(), date: date.nullable(), featured: z.boolean(), alt: bi, caption: bi,
});

export const tier = z.object({ id: z.string(), name: bi, amount: z.number(), benefits: z.number().int(), sort: z.number() });
export const benefit = z.object({ id: z.string(), text: bi, sort: z.number() });
export const sponsor = z.object({ id: z.string(), name: z.string(), logo: key, website: z.string(), season_id: z.string() });
export const supportDocs = z.object({ id: z.literal(1), contract: key, contract_text: bi });
export const deck = z.object({ season_id: z.string(), file: key });

export const hero = z.object({ id: z.literal(1), tagline: bi, intro: bi, media_type: z.enum(['image', 'video']), media: key, poster: key });
export const faq = z.object({ id: z.string(), question: bi, answer: bi, sort: z.number() });
export const form230 = z.object({ id: z.literal(1), starts_on: date, ends_on: date, text: bi, link: z.string() });
export const pressStory = z.object({
  id: z.string(), title: bi, photo: z.string(), featured: z.boolean(),
  articles: arr(z.object({ outlet: z.string().min(1), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), headline: z.string(), url: z.string().regex(/^https?:\/\/\S+$/) })).min(1),
});
const markKeys = ['logoSvgDark', 'logoSvgLight', 'logoPngDark', 'logoPngLight', 'wordmarkSvgDark', 'wordmarkSvgLight', 'wordmarkPngDark', 'wordmarkPngLight',
  'lockupSvgDark', 'lockupSvgLight', 'lockupPngDark', 'lockupPngLight'] as const;
export const press = z.object({
  id: z.literal(1), marks: z.object(Object.fromEntries(markKeys.map((k) => [k, key.optional()])) as Record<(typeof markKeys)[number], z.ZodOptional<z.ZodNullable<z.ZodString>>>),
  photos: arr(z.object({ id: z.string(), kind: z.enum(['team', 'robot']), file: z.string(), alt: bi })),
  short_description: bi, long_description: bi, contact_email: z.string(),
});
export const settings = z.object({
  id: z.literal(1), email: z.string(), address: bi, maps_embed: z.string(), maps_link: z.string(), association_name: z.string(), cif: z.string(),
  bank: z.string(), branch: bi, iban: z.string(), iban_ron: z.string().nullable(), natie_bar: key, donate_photo: z.string(),
});
export const social = z.object({ network: z.enum(['website', 'instagram', 'facebook', 'tiktok', 'linkedin', 'email', 'youtube', 'github']), url: z.string(), sort: z.number() });

export const linkCard = z.object({
  id: z.string(), title: z.string(), display_url: z.string(), url: z.string(), icon: key, highlighted: z.boolean(),
  starts_on: date.nullable(), ends_on: date.nullable(), sort: z.number(), image: key, image_position: key, note: key,
});
export const shortUrl = z.object({ slug: z.string(), url: z.string() });
export const media = z.object({
  key: z.string(), kind: z.enum(['image', 'svg', 'pdf', 'video', 'other']), width: z.number().nullable(), height: z.number().nullable(),
  widths: arr(z.number()).nullable(), poster: key,
});

// donation catalogue (docs/backend.md "Funding"): rows anon may read, and the funding_progress RPC answer
export const fundingCategory = z.object({ id: z.string(), slug: z.string(), name: bi, sort: z.number() });
export const fundingItem = z.object({
  id: z.string(), category_id: z.string(), slug: z.string(), name: bi, description: bi.nullable(), image: key, kind: z.enum(['unit', 'single']),
  unit_price_cents: z.number().int().nullable(), unit_label: bi.nullable(), quantity: z.number().int().nullable(), price_cents: z.number().int().nullable(),
  status: z.enum(['open', 'bought']), bought_on: date.nullable(), sort: z.number(), published: z.boolean(),
  highlight: bi.nullable(),
  image_x: z.number().int().min(0).max(100), image_y: z.number().int().min(0).max(100), image_fit: z.enum(['cover', 'contain']),
});
export const fundingProgress = z.object({
  season_goal_cents: z.number().int(), raised_cents: z.number().int(), donors: z.number().int(), items_total: z.number().int(), items_paid: z.number().int(),
  items: arr(z.object({ id: z.string(), raised_cents: z.number().int(), funded: z.boolean() })),
  recent: arr(z.object({ name: z.string().nullable(), amount_cents: z.number().int(), item_id: z.string().nullable(), created_at: z.string() })),
});

export const fxRate = z.object({ eur_ron: z.number().positive(), rate_date: z.string() });

/** The columns each loader selects (anon has column-level grants, `select('*')` fails). Keep in step with 20261130100000_public_read.sql. */
export const columns = {
  seasons: 'id, game, years, start_year, ftc, current, game_logo, team_photo, robot, onshape, portfolio_pdf, portfolio_cover',
  season_event_overrides: 'season_id, code, rank, result, note',
  season_events: 'id, season_id, name, date, place, place_url, result',
  awards: 'id, season_id, name, event, event_code, extra_id, type',
  projects: 'id, slug, name, summary, logo, icon, external, stats, body, facts, photos, partners, next_edition, sort',
  blog_topics: 'id, slug, name, sort',
  blog_posts: 'id, slug, title, excerpt, body, cover, topics, projects, season_id, status, publish_at, published_at, post_date, seo, updated_at',
  timeline_milestones: 'id, occurred_on, title, text, image',
  team_page: 'id, mission, drive, values, students_do, team_photo',
  impact_numbers: 'id, value, suffix, label, sort',
  join_page: 'id, requirements',
  departments: 'id, name, description, photos, sort',
  gallery_items: 'id, kind, key, youtube_id, width, height, season_id, date, featured, alt, caption',
  sponsor_tiers: 'id, name, amount, benefits, sort',
  sponsor_benefits: 'id, text, sort',
  sponsors: 'id, name, logo, website, season_id',
  support_docs: 'id, contract, contract_text',
  sponsor_decks: 'season_id, file',
  home_hero: 'id, tagline, intro, media_type, media, poster',
  faq_items: 'id, question, answer, sort',
  form230_callout: 'id, starts_on, ends_on, text, link',
  press_stories: 'id, title, photo, featured, articles',
  press_kit: 'id, marks, photos, short_description, long_description, contact_email',
  site_settings: 'id, email, address, maps_embed, maps_link, association_name, cif, bank, branch, iban, iban_ron, natie_bar, donate_photo',
  social_links: 'network, url, sort',
  link_cards: 'id, title, display_url, url, icon, highlighted, starts_on, ends_on, sort, image, image_position, note',
  short_urls: 'slug, url',
  media: 'key, kind, width, height, widths, poster',
  fx_rates: 'eur_ron, rate_date',
  funding_categories: 'id, slug, name, sort',
  funding_items: 'id, category_id, slug, name, description, image, kind, unit_price_cents, unit_label, quantity, price_cents, status, bought_on, sort, published, highlight, image_x, image_y, image_fit',
} as const;
