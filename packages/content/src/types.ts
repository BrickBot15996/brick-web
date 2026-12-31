/** The shapes the sites consume. They mirror the types in apps/website/src/lib/* and apps/links/src/lib/links.ts. */
import type { ImageRef } from './media.ts';

export type Locale = 'en' | 'ro';
export type Bilingual = Record<Locale, string>;

// ───────── seasons ─────────
/** `at` is the FTC Events code the award was won at; `extraId` the extra event it was won at. */
export interface Award { id: string; event: Bilingual; award: Bilingual; at?: string; extraId?: string; type?: string }
/** An event that is not on FTC Events (offseason cup…). `date` is YYYY-MM-DD, YYYY-MM or YYYY. */
export interface ExtraEvent { id: string; name: Bilingual; date: string; place: Bilingual; placeUrl: string; result: Bilingual }
/** A custom rank/result an editor set on an imported event, keyed by its FTC Events code. */
export interface EventOverride { code: string; rank: number | null; result: Bilingual; note: string }
export interface Season {
  slug: string;
  /** The game's name ("DECODE"). */
  name: string;
  /** "2025⁠–⁠26" with word joiners around the en dash (display form; the database has a plain dash). */
  years: string;
  start: number;
  ftc?: number;
  current?: boolean;
  gameLogo?: ImageRef;
  teamPhoto?: ImageRef;
  robot?: ImageRef;
  onshape?: string;
  /** `pdf` is a CDN key (use `cdnUrl`). */
  portfolio?: { pdf: string; cover?: ImageRef };
  awards: Award[];
  extraEvents: ExtraEvent[];
  eventOverrides: EventOverride[];
}

// ───────── projects ─────────
export interface Stat { value: string; label: Bilingual }
export interface Fact { label: Bilingual; value: Bilingual }
export interface ProjectPhoto { image: ImageRef; alt: Bilingual; caption?: Bilingual }
export interface Partner { name: string; logo?: ImageRef; href?: string }
export interface Project {
  id: string;
  slug: string;
  name: Bilingual;
  summary: Bilingual;
  logo: ImageRef | null;
  icon: ImageRef | null;
  external?: string;
  stats: Stat[];
  /** One string per paragraph; both arrays empty when the project has no longer text. */
  body: Record<Locale, string[]>;
  facts: Fact[];
  photos: ProjectPhoto[];
  partners: Partner[];
  /** YYYY-MM-DD of the next edition, for projects that happen on a date (Focșani Tech Challenge). */
  nextEdition?: string;
}

// ───────── blog ─────────
export interface Tag { id: string; label: Bilingual }
export interface Post {
  id: string;
  /** One slug for both languages (the CMS keeps a single slug). */
  slug: Bilingual;
  title: Bilingual;
  excerpt: Bilingual;
  /** Tiptap bodies rendered to HTML. */
  html: Bilingual;
  /** post_date (YYYY-MM-DD) when the editor set one, else the ISO instant of published_at (or publish_at for a scheduled post whose time has come). */
  date: string;
  updated: string;
  topics: string[];
  season?: string;
  projects: string[];
  cover?: ImageRef;
  seo: { title: Bilingual; description: Bilingual };
}
export interface Blog { posts: Post[]; topics: Tag[]; projects: Tag[] }

// ───────── gallery ─────────
export interface GalleryItem {
  id: string;
  kind: 'photo' | 'video' | 'youtube';
  /** The photo, or the video's poster; null for a YouTube embed. */
  image: ImageRef | null;
  /** CDN key of the mp4 (`kind: 'video'`). */
  video?: string;
  youtubeId?: string;
  width: number;
  height: number;
  season?: string;
  /** YYYY-MM-DD. */
  date?: string;
  featured: boolean;
  alt: Bilingual;
  caption: Bilingual;
}

// ───────── support ─────────
export interface Sponsor { id: string; name: string; logo: ImageRef | null; href?: string; season: string }
export interface Tier { id: string; name: Bilingual; /** EUR */ amount: number; /** The first N benefits are included. */ benefits: number }
export interface Benefit { id: string; text: Bilingual }
export interface Support {
  tiers: Tier[];
  benefits: Benefit[];
  /** Sponsor deck PDF CDN key per season id. */
  decks: Record<string, string>;
  /** Sample contract PDF CDN key. */
  contract: string | null;
  contractText: Bilingual;
}

// ───────── team & story, join ─────────
export interface Milestone { id: string; when: string; title: Bilingual; text: Bilingual; image: ImageRef | null }
export interface ImpactNumber { id: 'years' | 'awards' | 'reached' | 'events'; value: number | null; suffix: string; label: Bilingual }
export interface DepartmentPhoto { image: ImageRef; alt: Bilingual }
export interface Department { id: string; name: Bilingual; description: Bilingual; photos: DepartmentPhoto[] }
export interface Team {
  milestones: Milestone[];
  mission: Bilingual;
  drive: Bilingual;
  values: { name: Bilingual; line: Bilingual }[];
  studentsDo: Bilingual;
  teamPhoto: ImageRef | null;
  impact: ImpactNumber[];
  join: { requirements: Bilingual; departments: Department[] };
}

// ───────── press coverage ─────────
export interface PressArticle { outlet: string; /** YYYY-MM-DD */ date: string; /** As published. */ headline: string; url: string }
/** A story about the team, with every article that ran it (newest first). */
export interface PressStory { id: string; title: Bilingual; photo: ImageRef; featured: boolean; articles: PressArticle[] }

// ───────── home, press, settings ─────────
export interface Hero { tagline: Bilingual; intro: Bilingual; mediaType: 'image' | 'video'; image: ImageRef | null; /** mp4 CDN key */ video: string | null; poster: ImageRef | null }
export interface Faq { id: string; question: Bilingual; /** Markdown */ answer: Bilingual }
export interface Form230 { start: string; end: string; text: Bilingual; link: string }
export interface Home { hero: Hero; faq: Faq[]; form230: Form230 }

/** CDN keys of the logo, wordmark and lockup files (svg/png), keyed as in the CMS's PressMarks. */
export interface PressMarks {
  logoSvgDark: string | null; logoSvgLight: string | null; logoPngDark: string | null; logoPngLight: string | null;
  wordmarkSvgDark: string | null; wordmarkSvgLight: string | null; wordmarkPngDark: string | null; wordmarkPngLight: string | null;
  lockupSvgDark: string | null; lockupSvgLight: string | null; lockupPngDark: string | null; lockupPngLight: string | null;
}
export interface PressPhoto { id: string; kind: 'team' | 'robot'; image: ImageRef; alt: Bilingual }
export interface PressKit { marks: PressMarks; photos: PressPhoto[]; shortDescription: Bilingual; longDescription: Bilingual; contactEmail: string }

export type Network = 'website' | 'instagram' | 'facebook' | 'tiktok' | 'linkedin' | 'email' | 'youtube' | 'github';
/** `id` = network, `href` = url, in icon order. */
export interface Social { id: Network; label: string; href: string }
export interface SiteSettings {
  email: string;
  address: Bilingual;
  mapsEmbed: string;
  mapsLink: string;
  association: { name: string; cif: string; bank: string; branch: Bilingual; iban: string; ibanRon: string | null };
  socials: Social[];
  /** The footer's Nație prin Educație logo bar; absent when the CMS cleared it. */
  natieBar?: ImageRef;
  /** The photo of the donation pop-up. */
  donatePhoto: ImageRef;
}

// ───────── linktree, short urls ─────────
export interface LinkCard {
  id: string;
  title: string;
  /** The address shown for ordinary rows; '' when the CMS left it empty. */
  display: string;
  href: string;
  icon?: string;
  highlighted: boolean;
  image?: ImageRef;
  imagePosition?: string;
  note?: string;
  /** YYYY-MM-DD, inclusive. */
  start?: string;
  end?: string;
}
export interface ShortUrl { slug: string; to: string }
