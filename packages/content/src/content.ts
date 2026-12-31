import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { z } from 'zod';
import * as map from './map.ts';
import { MediaIndex } from './media.ts';
import * as s from './schemas.ts';
import { mapFunding, type FundingData, type FxRate } from './funding.ts';
import type * as T from './types.ts';

export interface ContentEnv {
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  /** Defaults to https://cdn.brickbot.ro. */
  CDN_URL?: string;
}

/** An anon client (no session): the sites read public content only, through column-level grants and RLS. */
export function createContentClient(env: Pick<ContentEnv, 'SUPABASE_URL' | 'SUPABASE_ANON_KEY'>): SupabaseClient {
  const url = env.SUPABASE_URL?.trim();
  const key = env.SUPABASE_ANON_KEY?.trim();
  if (!url || !key) {
    throw new Error('Set SUPABASE_URL and SUPABASE_ANON_KEY for the build: the site reads its content from Supabase and has no hardcoded fallback.');
  }
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}

const PAGE = 1000;

/** Rows that fail validation stop the build with the table, the row and the field named. */
export function parseRows<S extends z.ZodTypeAny>(table: string, schema: S, rows: unknown[]): z.infer<S>[] {
  return rows.map((row, i) => {
    const r = schema.safeParse(row);
    if (r.success) return r.data;
    const id = (row as Record<string, unknown> | null)?.id ?? (row as Record<string, unknown> | null)?.slug ?? (row as Record<string, unknown> | null)?.key ?? (row as Record<string, unknown> | null)?.network ?? `#${i}`;
    const why = r.error.issues.map((e) => `${e.path.join('.') || '(row)'}: ${e.message}`).join('; ');
    throw new Error(`Invalid content in table "${table}", row ${String(id)}: ${why}`);
  });
}

/**
 * Every loader of the sites, bound to one client. Results are memoized for the life of the object (one per build),
 * so many pages calling `loadX()` hit Supabase once. Create it once per app (module scope).
 */
export function createContent(env: ContentEnv) {
  const client = createContentClient(env);
  const cdn = env.CDN_URL || 'https://cdn.brickbot.ro';
  const cache = new Map<string, Promise<unknown>>();
  const once = <V>(k: string, f: () => Promise<V>): Promise<V> => {
    if (!cache.has(k)) cache.set(k, f());
    return cache.get(k) as Promise<V>;
  };

  async function rows<S extends z.ZodTypeAny>(table: keyof typeof s.columns, schema: S, order?: string): Promise<z.infer<S>[]> {
    return once(`rows:${table}`, async () => {
      const out: unknown[] = [];
      for (let from = 0; ; from += PAGE) {
        let q = client.from(table).select(s.columns[table]);
        if (order) q = q.order(order);
        const { data, error } = await q.range(from, from + PAGE - 1);
        if (error) throw new Error(`Could not read table "${table}" from Supabase: ${error.message}`);
        out.push(...(data as unknown[]));
        if (data.length < PAGE) break;
      }
      return parseRows(table, schema, out);
    });
  }
  /** Single-row tables (id = 1). */
  const one = async <S extends z.ZodTypeAny>(table: keyof typeof s.columns, schema: S) => (await rows(table, schema))[0] as z.infer<S> | undefined;
  const required = <V>(table: string, v: V | undefined): V => {
    if (v === undefined) throw new Error(`Table "${table}" has no row (id = 1). Seed it (supabase/seed.sql) before building.`);
    return v;
  };

  /** All `media` rows, read once. Pass `keys` to get an index of just those (one query); omit it for the shared full index. */
  const loadMedia = (keys?: string[]): Promise<MediaIndex> => {
    if (!keys) return once('media', async () => new MediaIndex(await rows('media', s.media), cdn));
    const want = [...new Set(keys.filter((k) => k && !/^https?:\/\//.test(k)))];
    return once(`media:${want.sort().join('|')}`, async () => {
      const out: unknown[] = [];
      for (let i = 0; i < want.length; i += 100) {
        const { data, error } = await client.from('media').select(s.columns.media).in('key', want.slice(i, i + 100));
        if (error) throw new Error(`Could not read table "media" from Supabase: ${error.message}`);
        out.push(...(data as unknown[]));
      }
      return new MediaIndex(parseRows('media', s.media, out), cdn);
    });
  };

  const loadSocials = () => once('socials', async () => map.mapSocials(await rows('social_links', s.social, 'sort')));
  const loadProjects = () => once('projects', async () => map.mapProjects(await rows('projects', s.project, 'sort'), await loadMedia()));

  return {
    client,
    loadMedia,
    /** Seasons, newest first, each with its awards, extra events and event overrides. */
    loadSeasons: () => once('seasons', async () => map.mapSeasons(
      await rows('seasons', s.season), await rows('season_event_overrides', s.eventOverride), await rows('season_events', s.seasonEvent),
      await rows('awards', s.award), await loadMedia())),
    loadProjects,
    /** Published posts (newest first), the topic list and the project tags. */
    loadBlog: () => once('blog', async () => map.mapBlog(
      await rows('blog_topics', s.topic, 'sort'), await loadProjects(), await rows('blog_posts', s.post), await loadMedia())),
    loadGallery: () => once('gallery', async () => map.mapGallery(await rows('gallery_items', s.galleryItem), await loadMedia())),
    /** Every sponsor of every season, bigger packages first; filter by `season`. No tier is exposed, only the order (the sponsor_order RPC). */
    loadSponsors: () => once('sponsors', async () => {
      const { data, error } = await client.rpc('sponsor_order', {});
      if (error) throw new Error(`Could not call sponsor_order on Supabase: ${error.message}`);
      return map.mapSponsors(await rows('sponsors', s.sponsor), data, await loadMedia());
    }),
    loadSupport: () => once('support', async () => map.mapSupport(
      await rows('sponsor_tiers', s.tier, 'sort'), await rows('sponsor_benefits', s.benefit, 'sort'), await one('support_docs', s.supportDocs),
      await rows('sponsor_decks', s.deck))),
    /** Our Story timeline, the Team page copy, impact numbers and the Join page. */
    loadTeam: () => once('team', async () => map.mapTeam(
      await rows('timeline_milestones', s.milestone), await one('team_page', s.teamPage), await rows('impact_numbers', s.impact, 'sort'),
      await one('join_page', s.joinPage), await rows('departments', s.department, 'sort'), await loadMedia())),
    /** Hero, FAQ and the Form 230 callout. */
    loadHome: () => once('home', async () => map.mapHome(
      required('home_hero', await one('home_hero', s.hero)), await rows('faq_items', s.faq, 'sort'),
      required('form230_callout', await one('form230_callout', s.form230)), await loadMedia())),
    loadPress: () => once('press', async () => map.mapPress(required('press_kit', await one('press_kit', s.press)), await loadMedia())),
    /** Press coverage, newest story first. */
    loadCoverage: () => once('coverage', async () => map.mapCoverage(await rows('press_stories', s.pressStory), await loadMedia())),
    /** Contact, address, association and the social icons (the Website entry included; the links page leaves it out). */
    loadSiteSettings: () => once('settings', async () => map.mapSettings(required('site_settings', await one('site_settings', s.settings)), await loadSocials(), await loadMedia())),
    loadSocials,
    /** The donation catalogue and its live progress (the funding_progress RPC, read at build time too, so the static numbers are right). */
    loadFunding: () => once('funding', async (): Promise<FundingData> => {
      const { data, error } = await client.rpc('funding_progress', {});
      if (error) throw new Error(`Could not call funding_progress on Supabase: ${error.message}`);
      return mapFunding(await rows('funding_categories', s.fundingCategory, 'sort'), await rows('funding_items', s.fundingItem, 'sort'), data, await loadMedia());
    }),
    /** The stored BNR EUR→RON rate (refreshed hourly by apps/fx). Fails the build if the row is missing. */
    loadFx: () => once('fx', async (): Promise<FxRate> => {
      const r = required('fx_rates', await one('fx_rates', s.fxRate));
      return { eurRon: r.eur_ron, rateDate: r.rate_date };
    }),
    loadLinkCards: () => once('cards', async () => map.mapLinkCards(await rows('link_cards', s.linkCard, 'sort'), await loadMedia())),
    loadShortUrls: () => once('short', async () => (await rows('short_urls', s.shortUrl, 'slug')).map((r): T.ShortUrl => ({ slug: r.slug, to: r.url }))),
  };
}

export type Content = ReturnType<typeof createContent>;
