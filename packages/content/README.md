# @brickbot/content

Build-time content for `apps/website` and `apps/links`: reads the CMS tables from Supabase with the **anon key** and
returns the TypeScript shapes the sites use. There is no fallback to hardcoded data; a missing key or a bad row fails the build.

Security: `anon` can only `select` the public site columns (`supabase/migrations/20261130100000_public_read.sql`, docs/backend.md §4).
Drafts and future-scheduled posts are invisible to it, internal columns (`created_by`, `sponsors.tier_id`, ...) are not granted.
Every query lists its columns (`src/schemas.ts` `columns`); `select('*')` would be refused.

## Environment

| Variable | |
|---|---|
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | required; the anon key is public but nothing needs to reach the browser |
| `CDN_URL` | optional, default `https://cdn.brickbot.ro`; baked in at build time, so a change needs a rebuild of every app |

Under `astro dev`, `astro.config.mjs` prefers `SUPABASE_DEV_URL` / `SUPABASE_DEV_ANON_KEY` when both are set (same rule as the CMS's `vite.config.ts`).
The app config copies the values into `import.meta.env.SUPABASE_URL` etc. with Vite's `define` (see `apps/links/astro.config.mjs`);
only frontmatter / server modules read them, so they never enter browser bundles.

## Use

```ts
// src/lib/content.ts (once per app; results are memoized per build, so any number of pages share one fetch)
import { createContent } from '@brickbot/content';
export const content = createContent({
  SUPABASE_URL: import.meta.env.SUPABASE_URL,
  SUPABASE_ANON_KEY: import.meta.env.SUPABASE_ANON_KEY,
  CDN_URL: import.meta.env.PUBLIC_CDN_URL,
});
```
```astro
---
const seasons = await content.loadSeasons();
---
```

Add `ssr: { noExternal: ['@brickbot/content'] }` to the Astro `vite` config (the package exports TypeScript source).

## Loaders

All are methods of `createContent(env)`, async, memoized. Image fields come back as `ImageRef`, document and video keys stay strings (turn them into URLs with `media.url(key)`, below).
Lists are ordered (`sort`, newest first for seasons/posts). Types are exported from the package root.

| Loader | Returns | Replaces (website) |
|---|---|---|
| `loadSeasons()` | `Season[]`, newest first: `slug, name, years` (word joiners added), `start, ftc?, current?, gameLogo?, teamPhoto?, robot?, onshape?, portfolio? {pdf, cover?}, awards[], extraEvents[], eventOverrides[]` | `seasons.ts` (`Season`, `Award` also has `id, extraId?, type?`; `ExtraEvent` has `id, placeUrl`). Pick the current one with `seasons.find(s => s.current)`; `totalAwards` = awards + extraEvents. `eventOverrides` is new: a custom rank/result for an imported FTC event, by `code`; manual entries override imported ones. |
| `loadProjects()` | `Project[]` by `sort`: `id, slug, name, summary, logo, icon, external?, stats, body {en[],ro[]}, facts, photos [{image, alt, caption?}], partners [{name, logo?, href?}]` | `projects.ts` (no sample content; `projectLogo`/`projectIcon` helpers stay in the app, `logo`/`icon` are null when unset) |
| `loadBlog()` | `{ posts, topics, projects }`; posts newest first with `slug` (same for both languages), `html` (Tiptap rendered), `date`, `topics`, `season?`, `projects`, `cover?`, `seo`; scheduled posts whose time has passed are included | `blog.ts` |
| `loadGallery()` | `GalleryItem[]` newest first: `kind, image (photo, or video poster), video?, youtubeId?, width, height, season?, date?, featured, alt, caption` | `gallery.ts` (`key` becomes `image.key`; show `caption` when `alt` is empty) |
| `loadSponsors()` | `Sponsor[]` `{ id, name, logo, href?, season }`, all seasons, bigger packages first, no tier | `sponsors.ts` (filter `season === currentSeason.slug`) |
| `loadSupport()` | `{ tiers, benefits, decks {seasonId: pdfKey}, contract, contractText }` | Partner with us / Support pages, `site.documents` |
| `loadTeam()` | `{ milestones, mission, drive, values, studentsDo, teamPhoto, impact, join {requirements, departments} }` | About, Team, Join, home impact numbers |
| `loadHome()` | `{ hero, faq, form230 {start, end, text, link} }` | Home; Form 230 window comes from here, not `site.form230Deadline` |
| `loadPress()` | `PressKit` (`marks` keys, `photos`, descriptions, `contactEmail`) | Press page |
| `loadCoverage()` | `PressStory[]`, newest first: `id, title, photo, featured, articles [{outlet, date, headline, url}]` | In the press page |
| `loadSiteSettings()` | `{ email, address, mapsEmbed, mapsLink, association, socials, natieBar?, donatePhoto }` | `site.ts` (`email`, `address`, `association`, `maps`, `socials`) |
| `loadSocials()` | `Social[]` `{ id, label, href }` in icon order, including `website` | `site.socials` / links' `socials` |
| `loadLinkCards()` | `LinkCard[]` by `sort` | links `links.ts` |
| `loadShortUrls()` | `{ slug, to }[]` | `_redirects` generation |

`createContent` also exposes `client` (the anon Supabase client) and `loadMedia`.

Not in the database (stay in code): route table and slugs, `site.name/team/founded/legalName/locality`, external links such as Stripe and Form 230 (they are
short URLs / CMS content), page titles in `meta.ts`, the Terms and Privacy Markdown, imported FTC Events data (`ftcevents.ts`).

## Media

`content.loadMedia()` reads the whole `media` table once (anon sees `key, kind, width, height, widths, poster`) and returns a `MediaIndex`:

```ts
const media = await content.loadMedia();
media.img('seasons/decode/team-photo.k3f9a2');  // { key, src, srcset, width, height }  (CMS raster: {key}-{w}.webp variants)
media.img('seasons/decode/team-photo.webp');    // { key, src }  (hand-uploaded placeholder: one file, no srcset, size unknown)
media.url('documents/sample-contract.k3f9a2.pdf'); // plain CDN URL (also pass-through for full http(s) URLs)
media.poster('gallery/general/clip.k3f9a2.mp4');   // ImageRef | null
```

`src` is the widest variant up to 960 px (`middleWidth`), `srcset` lists every generated width; pair it with a `sizes` attribute.
`loadMedia(keys)` fetches only those keys. Because hand-uploaded files have no row, **`width`/`height` can be missing**: components must not assume them
(use CSS aspect ratios, or fall back to the gallery/project photo dimensions the content tables store).

## Tests

`pnpm --filter @brickbot/content test` (fixtures, no network) and `typecheck`. `pnpm --filter @brickbot/content smoke` with `SUPABASE_URL` and
`SUPABASE_ANON_KEY` pointing at a stack runs every loader once.
