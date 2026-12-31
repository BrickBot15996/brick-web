/** Pure row to shape mappers (no network). Rows are validated by schemas.ts before they get here. */
import type { z } from 'zod';
import type { MediaIndex } from './media.ts';
import { renderRichText, type RichNode } from './richtext.ts';
import type * as s from './schemas.ts';
import type * as T from './types.ts';

type R<S extends z.ZodTypeAny> = z.infer<S>;

export const NETWORK_LABELS: Record<T.Network, string> = {
  website: 'Website', instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok', linkedin: 'LinkedIn', email: 'Email', youtube: 'YouTube', github: 'GitHub',
};

const WJ = '⁠';
/** "2025–26" → "2025⁠–⁠26" (word joiners keep the range on one line). */
export const displayYears = (years: string) => years.replace('–', `${WJ}–${WJ}`);

export function mapSeasons(
  seasons: R<typeof s.season>[], overrides: R<typeof s.eventOverride>[], extras: R<typeof s.seasonEvent>[], awards: R<typeof s.award>[], m: MediaIndex,
): T.Season[] {
  return [...seasons].sort((a, b) => b.start_year - a.start_year).map((r): T.Season => ({
    slug: r.id, name: r.game, years: displayYears(r.years), start: r.start_year,
    ftc: r.ftc ?? undefined, current: r.current || undefined,
    gameLogo: m.maybe(r.game_logo) ?? undefined, teamPhoto: m.maybe(r.team_photo) ?? undefined, robot: m.maybe(r.robot) ?? undefined,
    onshape: r.onshape || undefined,
    portfolio: r.portfolio_pdf ? { pdf: r.portfolio_pdf, cover: m.maybe(r.portfolio_cover) ?? undefined } : undefined,
    awards: awards.filter((a) => a.season_id === r.id).map((a) => ({
      id: a.id, event: a.event, award: a.name, at: a.event_code ?? undefined, extraId: a.extra_id ?? undefined, type: a.type ?? undefined,
    })),
    extraEvents: extras.filter((e) => e.season_id === r.id).sort((a, b) => a.date.localeCompare(b.date))
      .map((e) => ({ id: e.id, name: e.name, date: e.date, place: e.place, placeUrl: e.place_url, result: e.result })),
    eventOverrides: overrides.filter((o) => o.season_id === r.id).map((o) => ({ code: o.code, rank: o.rank, result: o.result, note: o.note })),
  }));
}

export function mapProjects(rows: R<typeof s.project>[], m: MediaIndex): T.Project[] {
  return [...rows].sort((a, b) => a.sort - b.sort).map((r): T.Project => ({
    id: r.id, slug: r.slug, name: r.name, summary: r.summary, logo: m.maybe(r.logo), icon: m.maybe(r.icon), external: r.external ?? undefined,
    stats: r.stats, body: r.body, facts: r.facts, nextEdition: r.next_edition ?? undefined,
    photos: r.photos.map((p) => ({ image: m.img(p.key), alt: p.alt, caption: p.caption?.en || p.caption?.ro ? p.caption : undefined })),
    partners: r.partners.map((p) => ({ name: p.name, logo: p.logo ? m.img(p.logo) : undefined, href: p.href || undefined })),
  }));
}

export function mapBlog(topics: R<typeof s.topic>[], projects: T.Project[], posts: R<typeof s.post>[], m: MediaIndex, now = new Date()): T.Blog {
  const live = posts.filter((p) => p.status === 'published' || (p.status === 'scheduled' && p.publish_at !== null && new Date(p.publish_at) <= now));
  return {
    topics: [...topics].sort((a, b) => a.sort - b.sort).map((t) => ({ id: t.id, label: t.name })),
    projects: projects.map((p) => ({ id: p.id, label: p.name })),
    posts: live.map((p): T.Post => ({
      id: p.id, slug: { en: p.slug, ro: p.slug }, title: p.title, excerpt: p.excerpt,
      html: { en: renderRichText(p.body.en as RichNode, (k) => m.maybe(k)), ro: renderRichText(p.body.ro as RichNode, (k) => m.maybe(k)) },
      date: (p.post_date ?? p.published_at ?? p.publish_at) as string, updated: p.updated_at,
      topics: p.topics, season: p.season_id ?? undefined, projects: p.projects, cover: m.maybe(p.cover) ?? undefined, seo: p.seo,
    })).sort((a, b) => b.date.localeCompare(a.date)),
  };
}

export function mapGallery(rows: R<typeof s.galleryItem>[], m: MediaIndex): T.GalleryItem[] {
  return rows.map((r): T.GalleryItem => ({
    id: r.id, kind: r.kind,
    image: r.kind === 'photo' && r.key ? m.img(r.key) : r.kind === 'video' && r.key ? m.poster(r.key) : null,
    video: r.kind === 'video' ? r.key ?? undefined : undefined,
    youtubeId: r.youtube_id ?? undefined, width: r.width, height: r.height, season: r.season_id ?? undefined,
    date: r.date ?? undefined, featured: r.featured, alt: r.alt, caption: r.caption,
  })).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
}

export function mapSponsors(rows: R<typeof s.sponsor>[], order: string[], m: MediaIndex): T.Sponsor[] {
  return [...rows].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)).map((r) => ({ id: r.id, name: r.name, logo: m.maybe(r.logo), href: r.website || undefined, season: r.season_id }));
}

export function mapSupport(
  tiers: R<typeof s.tier>[], benefits: R<typeof s.benefit>[], docs: R<typeof s.supportDocs> | undefined,
  decks: R<typeof s.deck>[],
): T.Support {
  return {
    tiers: [...tiers].sort((a, b) => a.sort - b.sort).map((t) => ({ id: t.id, name: t.name, amount: t.amount, benefits: t.benefits })),
    benefits: [...benefits].sort((a, b) => a.sort - b.sort).map((b) => ({ id: b.id, text: b.text })),
    decks: Object.fromEntries(decks.filter((d) => d.file).map((d) => [d.season_id, d.file as string])),
    contract: docs?.contract ?? null,
    contractText: docs?.contract_text ?? { en: '', ro: '' },
  };
}

export function mapTeam(
  milestones: R<typeof s.milestone>[], page: R<typeof s.teamPage> | undefined, impact: R<typeof s.impact>[],
  join: R<typeof s.joinPage> | undefined, departments: R<typeof s.department>[], m: MediaIndex,
): T.Team {
  const empty = { en: '', ro: '' };
  return {
    milestones: [...milestones].sort((a, b) => a.occurred_on.localeCompare(b.occurred_on))
      .map((r) => ({ id: r.id, when: r.occurred_on, title: r.title, text: r.text, image: m.maybe(r.image) })),
    mission: page?.mission ?? empty, drive: page?.drive ?? empty, values: page?.values ?? [], studentsDo: page?.students_do ?? empty,
    teamPhoto: m.maybe(page?.team_photo),
    impact: [...impact].sort((a, b) => a.sort - b.sort).map((r) => ({ id: r.id, value: r.value, suffix: r.suffix, label: r.label })),
    join: {
      requirements: join?.requirements ?? empty,
      departments: [...departments].sort((a, b) => a.sort - b.sort)
        .map((d) => ({ id: d.id, name: d.name, description: d.description, photos: d.photos.map((p) => ({ image: m.img(p.file), alt: p.alt })) })),
    },
  };
}

export function mapHome(hero: R<typeof s.hero>, faq: R<typeof s.faq>[], f: R<typeof s.form230>, m: MediaIndex): T.Home {
  const video = hero.media_type === 'video';
  return {
    hero: {
      tagline: hero.tagline, intro: hero.intro, mediaType: hero.media_type,
      image: !video ? m.maybe(hero.media) : null, video: video ? hero.media : null,
      poster: m.maybe(hero.poster) ?? (video && hero.media ? m.poster(hero.media) : null),
    },
    faq: [...faq].sort((a, b) => a.sort - b.sort).map((q) => ({ id: q.id, question: q.question, answer: q.answer })),
    form230: { start: f.starts_on, end: f.ends_on, text: f.text, link: f.link },
  };
}

/** Newest story first, by its latest article. */
export function mapCoverage(rows: R<typeof s.pressStory>[], m: MediaIndex): T.PressStory[] {
  const newest = (a: { date: string }, b: { date: string }) => b.date.localeCompare(a.date);
  return rows.map((r) => ({ id: r.id, title: r.title, photo: m.img(r.photo), featured: r.featured, articles: [...r.articles].sort(newest) }))
    .sort((a, b) => newest(a.articles[0]!, b.articles[0]!));
}

export function mapPress(r: R<typeof s.press>, m: MediaIndex): T.PressKit {
  const k = r.marks;
  return {
    marks: {
      logoSvgDark: k.logoSvgDark ?? null, logoSvgLight: k.logoSvgLight ?? null, logoPngDark: k.logoPngDark ?? null, logoPngLight: k.logoPngLight ?? null,
      wordmarkSvgDark: k.wordmarkSvgDark ?? null, wordmarkSvgLight: k.wordmarkSvgLight ?? null, wordmarkPngDark: k.wordmarkPngDark ?? null, wordmarkPngLight: k.wordmarkPngLight ?? null,
      lockupSvgDark: k.lockupSvgDark ?? null, lockupSvgLight: k.lockupSvgLight ?? null, lockupPngDark: k.lockupPngDark ?? null, lockupPngLight: k.lockupPngLight ?? null,
    },
    photos: r.photos.map((p) => ({ id: p.id, kind: p.kind, image: m.img(p.file), alt: p.alt })),
    shortDescription: r.short_description, longDescription: r.long_description, contactEmail: r.contact_email,
  };
}

export function mapSocials(rows: R<typeof s.social>[]): T.Social[] {
  return [...rows].sort((a, b) => a.sort - b.sort).map((r) => ({ id: r.network, label: NETWORK_LABELS[r.network], href: r.url }));
}

export function mapSettings(r: R<typeof s.settings>, socials: T.Social[], m: MediaIndex): T.SiteSettings {
  return {
    email: r.email, address: r.address, mapsEmbed: r.maps_embed, mapsLink: r.maps_link,
    association: { name: r.association_name, cif: r.cif, bank: r.bank, branch: r.branch, iban: r.iban, ibanRon: r.iban_ron }, socials,
    natieBar: m.maybe(r.natie_bar) ?? undefined,
    donatePhoto: m.img(r.donate_photo),
  };
}

export function mapLinkCards(rows: R<typeof s.linkCard>[], m: MediaIndex): T.LinkCard[] {
  return [...rows].sort((a, b) => a.sort - b.sort).map((r) => ({
    id: r.id, title: r.title, display: r.display_url, href: r.url, icon: r.icon ?? undefined, highlighted: r.highlighted,
    image: m.maybe(r.image) ?? undefined, imagePosition: r.image_position ?? undefined, note: r.note ?? undefined,
    start: r.starts_on ?? undefined, end: r.ends_on ?? undefined,
  }));
}
