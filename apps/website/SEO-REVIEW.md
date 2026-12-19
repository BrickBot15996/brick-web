# SEO audit: brickbot.ro website (`apps/website`)

**Date:** 2026-12-05
**Scope:** I read the source of `apps/website` (Astro, static, EN + RO) and `packages/content`, and inspected the last local build in `apps/website/dist/`. I also fetched the live `brickbot.ro`, which still serves the **legacy Next.js site**. I did not edit anything.

---

## Executive summary

The technical foundation is sound:
- every page has a self-referencing per-locale canonical
- every page has reciprocal `hreflang` (en, ro, x-default) that respects the translated slugs
- the language switcher maps to the translated counterpart
- the sitemap carries `xhtml:link` alternates
- non-production builds are noindexed three ways (meta tag, header and robots.txt)
- 404 pages return a real 404 and are localised
- fonts are self-hosted with metric-matched fallbacks

The main risks are around **launch**:
1. ~~**Legacy redirects are incomplete.** Several URLs that the live site's sitemap lists today will return 404 once the new site replaces it.~~ Done (C1).
2. ~~**The default OG image does not exist**, so every share on social media and messaging apps has no preview.~~ Done (C2).
3. ~~**There is no structured data anywhere.**~~ Done (H1).
4. ~~**The `/` Accept-Language Worker was never built.**~~ Done (H2). The root is a meta-refresh to `/en/`, so Romanian sponsors land on English.

Below that, titles and descriptions under-target the Romanian keywords that matter for sponsors and students. The CMS's blog SEO overrides are loaded but never used. `/seasons/` duplicates the current season's permalink.

---

## Critical

### C1. Legacy URLs indexed today will 404 after launch ✅ Done (2026-12-05)
- **Resolution:** `/en/terms-and-conditions` now gets a 301 to `/en/terms/`. The old project pages (`the-vault`, `checkpoint`, `sparks`, under both `/en/projects/` and `/ro/proiecte/`, with and without the trailing slash) get a 301 to the projects page. Sparks goes to `ftc-sparks` automatically once that project has a published page (`apps/website/src/lib/redirects.ts`). The old site's full URL list (sitemap plus a Search Console export) still needs diffing against `dist/` before launch.
- **What's wrong:** The live site's sitemap and footer expose URLs that `LEGACY_REDIRECTS` does not cover, and that no new page answers:
  - `/en/terms-and-conditions` (the new page is `/en/terms/`)
  - `/en/projects/the-vault`, `/en/projects/checkpoint`, `/en/projects/sparks`
  - `/ro/proiecte/the-vault`, `/ro/proiecte/checkpoint`, `/ro/proiecte/sparks`

  The existing rules `/projects/*` and `/ro/projects/*` only match **unprefixed** or `/ro/projects/` paths, not the old prefixed project URLs. None of the built project slugs is `sparks`, `checkpoint` or `the-vault`: `dist/en/projects/` holds `focsani-tech-challenge`, `brick-by-brick-school`, `brickbot-caravan`, `first-step-into-steam` and `industry-connections`. The seed's FTC Sparks project uses the slug `ftc-sparks`.
- **Evidence:**
  - `apps/website/src/lib/redirects.ts:10-26`
  - `apps/website/dist/_redirects:1-16`
  - live `https://brickbot.ro/sitemap.xml` (9 EN URLs plus their RO alternates, including the 6 project URLs above)
  - live footer on `https://brickbot.ro/en/`, which links `/en/terms-and-conditions`
  - `supabase/seed.sql:66` (`ftc-sparks`)
- **Why it matters:** These are the only URLs Google currently knows and that other sites link to. A 404 throws away their equity and leaves crawl errors in Search Console on launch day.
- **Fix:** Add permanent rules (with and without the trailing slash, as the file already does for the other legacy URLs):
  - `/en/terms-and-conditions` → `/en/terms/` (301)
  - `/en/projects/sparks` → `/en/projects/ftc-sparks/`, if that project is published; otherwise → `/en/projects/`
  - `/en/projects/the-vault` and `/en/projects/checkpoint` → `/en/projects/`, or the closest successor (Checkpoint's school visits sound like BrickBot Caravan)
  - the same three for `/ro/proiecte/*`, pointing at `/ro/proiecte/...`

  Before launch, crawl the old site's full URL list once (sitemap plus GSC "Pages" export) and diff it against `dist/`.

### C2. The default social image is a 404 on every page ✅ Done (2026-12-05)
- **Resolution:** `brand/og-default.jpg` (1200×630) is uploaded and served. The website and the links page emit `og:image:width`, `og:image:height` and `og:image:alt` for it. Page-specific images (seasons, projects, The Team) and `twitter:image` are not done yet.
- **What was wrong (2026-12-05):** Every page without its own image points `og:image` at `brand/og-default.jpg`. At that time the manifest listed the file as `requested`, and `https://cdn-next.brickbot.ro/brand/og-default.jpg` returned **HTTP 404**. The file is uploaded now (manifest status `uploaded`, checked 2026-12-19). Only blog posts pass their own image.
- **Evidence:**
  - `apps/website/src/layouts/Base.astro:21,45`
  - `docs/cdn-manifest.md:15`
  - `dist/ro/index.html` (`og:image` = `https://cdn-next.brickbot.ro/brand/og-default.jpg`)
- **Why it matters:** Sponsors and parents mostly reach the site through shared links (WhatsApp, Facebook, LinkedIn). A missing preview lowers click-through and looks unfinished.
- **Fix:**
  - Upload a 1200×630 JPG at that key.
  - Add `og:image:width`, `og:image:height`, `og:image:alt` and `twitter:image` in `Base.astro`.
  - Pass page-specific images where they exist: the season team photo on season pages, the project logo or first photo on project pages, the team photo on The Team.

---

## High

### H1. No structured data at all ✅ Done (2026-12-05)
- **Resolution:** `apps/website/src/lib/schema.ts` builds the JSON-LD and `Base.astro` emits it on every indexable page (404 pages excluded):
  - on every page, one linked graph: `NGO` (Asociația BrickBot: CIF as `taxID`, street address, email, logo, `hasMap` and `sameAs` = CMS socials plus the Maps link), `SportsTeam` (BrickBot, FTC Team 15996, founded 2016, `parentOrganization` the NGO, `memberOf` the school), `HighSchool` (Colegiul Național „Unirea” Focșani) and `WebSite`
  - `BreadcrumbList` on season, project and blog post pages
  - `BlogPosting` on post pages (the association is the author and publisher)
  - `SportsEvent` for the next competition on the current season's page
- **Not done:** `Event` for the Focșani Tech Challenge (the CMS has no date for it), `FAQPage` (no rich result for non-government sites), the postal code (not in the CMS address) and the school's own URL.
- **What's wrong:** There is no JSON-LD anywhere in `apps/website/src` (a grep for `ld+json` or `schema.org` finds nothing).
- **Why it matters:** Structured data gives the entity (a team run by an NGO, at a school, in Focșani) a machine-readable identity, which helps the knowledge panel and local results. It also makes blog posts eligible for article enhancements.
- **Fix:** Emit JSON-LD from `Base.astro` and the page components. All values below already exist in `site.ts` or `loadSiteSettings()`.
  - **Every page:** an `@graph` with:
    - `NGO` (`Organization`) "Asociația BrickBot", with `taxID` 50846996, `address` (`PostalAddress`: Str. Cezar Bolliac nr. 15, Focșani, Vrancea, RO), `email`, `logo`, `foundingDate` 2016, and `sameAs` = the CMS social links plus the Google Business Profile URL
    - `SportsTeam` "BrickBot", with `sport` "FIRST Tech Challenge robotics", `alternateName` "FTC Team 15996", `memberOf` / `parentOrganization` → the NGO, and `location` → `EducationalOrganization` "Colegiul Național „Unirea” Focșani"
  - **Home:** `WebSite` with `inLanguage` set per locale.
  - **Deep pages** (`/seasons/x/`, `/projects/x/`, `/blog/x/`): `BreadcrumbList`.
  - **Blog posts:** `BlogPosting` with `headline`, `datePublished`, `dateModified` (from `updated_at`, already in the schema at `packages/content/src/schemas.ts:32`), `image`, `inLanguage`, and `publisher` → the NGO. Use no `author` person, since §3.6 forbids showing one; the organisation is acceptable as author.
  - **The Focșani Tech Challenge project page and upcoming events on the current season:** `Event` (name, `startDate`, `location`, `organizer`) where the team organises or attends.
  - **FAQ:** `FAQPage` on the home FAQ is fine to add, but Google has limited FAQ rich results to government and health sites since 2023. Expect no SERP feature from it.

### H2. The root `/` is a meta-refresh to `/en/`, not the Accept-Language Worker CLAUDE.md asks for ✅ Done (2026-12-05)
- **Resolution:** `apps/website/worker/index.ts` answers `/` only (`run_worker_first: ["/"]`) with a 302 to `/ro/` or `/en/` by `Accept-Language` (highest q wins; no header → `/en/`), keeping the query string, with `Vary: Accept-Language` and `Cache-Control: private, no-store`. No cookies. `x-default` stays `/en/`.
- **What's wrong:** `wrangler.jsonc` defines static assets only (no `main`). No Worker exists anywhere in the repo: a grep for `accept-language` finds only `CLAUDE.md` and this page's comment. `/` serves a 200 HTML page with `<meta http-equiv="refresh" content="0; url=/en/">` and a canonical to `/en/`.
- **Evidence:**
  - `apps/website/src/pages/index.astro:2-8`
  - `apps/website/wrangler.jsonc:1-12`
- **Why it matters:**
  - `/` is the URL with the most backlinks; the old site serves its home page there.
  - Romanian visitors, the sponsor audience the RO version exists for, always land on English.
  - A meta-refresh is a weaker signal than a server redirect, and there is no `Vary: Accept-Language`.
- **Fix:**
  - Add `main` to `wrangler.jsonc` with a Worker that handles only `/`. It should return a 302 to `/ro/` when `Accept-Language` prefers `ro`, otherwise to `/en/`, with `Vary: Accept-Language`, and fall through to `env.ASSETS.fetch` for everything else. Set `run_worker_first: ["/"]` so only `/` invocations count against the 100k/day limit.
  - Keep `x-default` → `/en/` (as now) or point it at `/`. Both are valid once `/` is a real language selector.

### H3. Title tags are short and miss the keywords sponsors and students search for, especially in Romanian ✅ Done (2026-12-05)
- **Resolution:** every title in `apps/website/src/lib/meta.ts` and both home titles in `copy.ts` are rewritten whole, under 60 characters, leading with robotics / robotică, Focșani, the school, sponsorship or Formularul 230 (the suggestions below, plus the remaining pages). Season permalinks read "{Game} {years} · FTC season · BrickBot #15996" (word joiners stripped), project pages "{Project} · a BrickBot project, Focșani". H1s are unchanged.
- **What's wrong:** Inner titles are `{Page} · BrickBot`, for example "Our story · BrickBot" (20 characters), "Join · BrickBot", "Devino partener · BrickBot" and "Echipa · BrickBot".
  - The Romanian home title "BrickBot · Echipa FTC #15996 din Focșani" leaves out *robotică*.
  - No inner title mentions Focșani, robotics/robotică, the school or sponsorship terms.
  - The H1s are stylistic ("The team.", "Echipa.", "Scrie-ne.") and do not compensate.
- **Evidence:**
  - `apps/website/src/lib/meta.ts:4-20`
  - `apps/website/src/lib/copy.ts:9,131`
  - H1s in `src/components/pages/*.astro` (e.g. `Team.astro:20,32`, `Contact.astro:17,32`)
- **Why it matters:** For a small-domain site the title is the strongest on-page signal. Local intent queries ("echipă robotică Focșani", "sponsorizare echipă robotică") only match pages that carry those words.
- **Fix:** Keep each title under about 60 characters and put the keyword phrase first. Suggestions:
  - **RO home:** "Echipa de robotică BrickBot din Focșani · FTC #15996"
  - **EN home:** "BrickBot · FTC Robotics Team #15996, Focșani, Romania"
  - **`/ro/parteneri`:** "Sponsorizare echipă de robotică în Focșani · BrickBot"
  - **`/en/partners`:** "Sponsor a Robotics Team in Romania · BrickBot"
  - **`/ro/alatura-te`:** "Echipa de robotică a Colegiului „Unirea” Focșani · Înscrieri"
  - **`/en/join`:** "Join the Robotics Team at “Unirea” National College Focșani"
  - **`/ro/doneaza`:** "Redirecționează 3,5% prin Formularul 230 · BrickBot"
  - **`/ro/despre`:** "Povestea BrickBot: prima echipă FTC din Vrancea"
  - **`/ro/echipa`:** "Echipa și premiile BrickBot · Robotică Focșani"

  The H1s can keep their voice; the `<title>` carries the keywords.

### H4. The CMS's per-post SEO overrides are ignored; post metadata is generic ✅ Done (2026-12-05)
- **Resolution:** post pages use the CMS SEO title and description when set (else "{title} · BrickLog" and the excerpt); `Base` takes an `article` prop, so posts get `og:type` `article` with `article:published_time` and `article:modified_time`; the cover on the post page has the post title as alt text. The cover thumbnails on the BrickLog list keep `alt=""`, since each sits beside its own linked title and would only repeat it to screen readers. Unverified on a live post: none is published yet.
- **What's wrong:**
  - The blog schema loads `seo: { title, description }` per post, but nothing in `apps/website/src` reads it. Post pages always use `"{title} · BrickLog"` and the excerpt.
  - `og:type` is hard-coded to `website` on every page, posts included.
  - There is no `article:published_time` or `article:modified_time`.
  - Post covers render with `alt=""`.
- **Evidence:**
  - `packages/content/src/schemas.ts:32`, `packages/content/src/map.ts:54`
  - `apps/website/src/pages/en/blog/[slug].astro:15`, `apps/website/src/pages/ro/blog/[slug].astro:15`
  - `apps/website/src/layouts/Base.astro:40`
  - `apps/website/src/components/pages/Post.astro:32`, `apps/website/src/components/pages/Blog.astro:62`
- **Why it matters:** Editors expect the override fields in the CMS (§5, Blog module) to work. The article Open Graph type and dates improve how shares render. Empty cover alt text loses image-search traffic for the BrickLog's most visual asset.
- **Fix:**
  - Use `post.seo.title[locale] || post.title[locale]` and `post.seo.description[locale] || post.excerpt[locale]`.
  - Add an `ogType` prop to `Base` and pass `article` plus the published and modified times from post pages.
  - Give the cover an alt text: a CMS field, or fall back to the post title.

### H5. `/seasons/` duplicates the current season's permalink ✅ Done (2026-12-05)
- **Resolution:** option (a). `/en/seasons/` and `/ro/sezoane/` keep showing the current season, but their canonical, hreflang and `og:url` point at its permalink, and they are left out of the sitemap (60 URLs now).
- **What's wrong:** `/en/seasons/` renders exactly the same component and content as `/en/seasons/{current}/`, and both are self-canonical and both are in the sitemap. The same holds for `/ro/sezoane/`.
- **Evidence:**
  - `apps/website/src/pages/en/seasons/index.astro:7-11`
  - `apps/website/src/pages/en/seasons/[season].astro:11-16`
  - `apps/website/src/pages/sitemap.xml.ts:11-12`
- **Why it matters:** Two URLs compete for "BrickBot BioBuzz" and similar queries. Signals split, and Google picks a canonical itself.
- **Fix:** Pick one of:
  - **(a)** Keep `/seasons/` as the entry point but set its canonical to the current season's permalink and drop it from the sitemap.
  - **(b)** Make `/seasons/` a 302 to the current season. This needs a `_redirects` line generated at build time, since the current season changes once a year.

  Option (a) is the smallest change: pass `paths={{ en: …/{slug}/, ro: …/{slug}/ }}` to `Base` from both index pages.

---

## Medium

### M1. Meta descriptions: home ones are too long, season ones are templated and thin ✅ Done (2026-12-05)
- **Resolution:** home descriptions are 155 (EN) and 152 (RO) characters; every page description in `meta.ts` is rewritten to 120–155; season descriptions come from `seasonDescription()` in `lib/seasons.ts` (award count, robot CAD, portfolio, results; 105–158); `Base.astro` strips U+2060 from every title and description.
- **What's wrong:**
  - The EN home description is about 170 characters and the RO one about 188. Google truncates around 155–160 on desktop, so the RO call to action ("Sponsorizează sau devino partenerul…") gets cut.
  - All 22 season pages share one template: "BrickBot in {Name} ({years}): events, results and awards."
  - Several inner descriptions are under 70 characters ("Photos from competitions, classrooms and life on team BrickBot.").
  - Descriptions contain invisible U+2060 word joiners (`2025⁠–⁠26`).
- **Evidence:**
  - `apps/website/src/lib/copy.ts:10-11,132-133`
  - `apps/website/src/pages/en/seasons/[season].astro:13`, `apps/website/src/pages/ro/sezoane/[season].astro:13`
  - `apps/website/src/lib/meta.ts:9,14,16`
- **Fix:**
  - Trim the home descriptions to about 150 characters, keeping the keyword and the call to action.
  - Build season descriptions from data: best result plus award count, e.g. "BrickBot in DECODE 2025–26: Top 10 at the FIRST Championship, 4 awards, robot CAD and engineering portfolio."
  - Expand the short descriptions to 120–155 characters.
  - Strip U+2060 from meta strings; keep it only in visible copy.

### M2. Old slashless URLs get a 307, not a 301 ✅ Done (2026-12-05)
- **Resolution:** `_redirects` gets a 301 from the slashless form of every page route, both languages (`/en` → `/en/`, `/ro/contact` → `/ro/contact/`…), checked with `wrangler dev`.
- **What's wrong:** The new site uses `build.format: 'directory'`, so Workers static assets answer `/en/contact` with a **307** to `/en/contact/`; Cloudflare documents 307 for `auto-trailing-slash`. Every URL the old site indexed is slashless: `/en`, `/ro`, `/en/blog`, `/ro/blog`, `/en/projects`, `/ro/proiecte`, `/en/contact`, `/ro/contact`, `/ro/termeni-si-conditii`, `/ro/politica-de-confidentialitate`.
- **Evidence:**
  - `apps/website/astro.config.mjs:52`
  - live sitemap and footer URLs (no trailing slashes)
  - Cloudflare docs, "HTML handling" (307)
- **Why it matters:** A 307 is a temporary signal. Google usually consolidates anyway thanks to the canonical, but an explicit 301 transfers signals faster and more reliably.
- **Fix:** Add exact-match 301 rules to `LEGACY_REDIRECTS` for those ten paths, e.g. `/en  /en/  301` and `/ro/contact  /ro/contact/  301`. `_redirects` rules are evaluated before assets.

### M3. Sponsor outbound links are followed, but the links are a paid sponsorship benefit ✅ Done (2026-12-05)
- **Resolution:** sponsor and project partner links carry `rel="sponsored noopener"`.
- **What's wrong:** Sponsor logos link out with `rel="noopener"` only, and "logo on website" is an explicit paid tier benefit (Gold and up). The same applies to project partners.
- **Evidence:**
  - `apps/website/src/components/pages/Sponsors.astro:39`
  - `apps/website/src/components/pages/Project.astro:103`
  - CLAUDE.md §3.8 tier benefits
- **Why it matters:** Google's link-spam policy asks that links given in exchange for money carry `rel="sponsored"`. Without it the site risks a manual action on outbound links.
- **Fix:** Use `rel="sponsored noopener"` on sponsor links. Use it on project partner links too, unless a partner is purely editorial.

### M4. Local SEO: missing Maps link, a map that isn't the Google Business Profile, and no address outside the Contact page ✅ Done (2026-12-05)
- **Resolution:** Contact shows "Open in Google Maps" under the map; the footer's Contact column lists the address (an `<address>` linked to the Maps profile) on every page; the CMS address now includes the postal code (620167, added by the owner); the Maps link is the Google Business Profile (owner confirmed) and is in the Organization `sameAs`.
- **What's wrong:**
  - **No "Open in Google Maps" link.** `mapsLink` is loaded but never rendered, although CLAUDE.md §3.9 requires one.
  - **The map is an address search, not the Business Profile.** The seeded embed is a plain query (`maps?q=Strada Cezar Bolliac 15…&output=embed`), not the team's Google Business Profile, which §3.9 asks for. The production value is unverified.
  - **The address appears only on Contact and the legal pages.** It is not in the footer.
  - **The address has no postal code.**
- **Evidence:**
  - `apps/website/src/components/pages/Contact.astro:79-84`
  - `packages/content/src/map.ts:136`
  - `supabase/seed.sql:211`
  - `apps/website/src/components/Footer.astro:18-52`
- **Why it matters:** NAP (name, address, phone) consistency and a link to the Google Business Profile are what tie the site to the Maps listing in local results ("robotică Focșani").
- **Fix:**
  - Render `<a href={settings.mapsLink}>` beside the map.
  - Set `maps_embed` and `maps_link` to the Google Business Profile's place embed and share URL.
  - Add the postal code to the CMS address.
  - Add a compact address line to the footer, and add the GBP URL to the Organization `sameAs` (H1).
  - Make sure the GBP name, address and website (`https://brickbot.ro/ro/`) match the site exactly.

### M5. Images: no CDN preconnect, single-file LCP images, and blog body images without dimensions ✅ Done (2026-12-05)
- **Resolution:** `Base.astro` preconnects to the CDN (with and without CORS, for photos and the logo masks); BrickLog body images resolve their CMS key in the media index and get `srcset`, `sizes`, `width` and `height` (`packages/content/src/richtext.ts`). **Still open:** replacing the hand-uploaded placeholder photos with CMS uploads (owner, content).
- **What's wrong:**
  - Every page's LCP image lives on another origin (`cdn-next.brickbot.ro`, later `cdn.brickbot.ro`), and there is no `<link rel="preconnect">` to it.
  - The hand-uploaded placeholders carry no `srcset`, so mobile downloads the full file. For example, `gallery/our-story.webp` is a 251 KB file, used eager with high fetch priority as the Our Story header.
  - Tiptap body images render without `width`, `height` or `srcset`.
- **Evidence:**
  - `apps/website/src/layouts/Base.astro:35-39`
  - `apps/website/src/components/PageHead.astro:31`
  - `apps/website/src/components/home/Home.astro:33-34`
  - `packages/content/src/richtext.ts:42-45`
- **Why it matters:**
  - LCP on mid-range phones over 4G.
  - CLS inside blog posts.
- **Fix:**
  - Add `<link rel="preconnect" href={CDN origin} crossorigin>` in `Base.astro`. This also speeds up the wordmark and logo CSS masks.
  - Replace the placeholders with CMS uploads (480/960/1600 variants) before launch.
  - Have the CMS image node store `width`/`height`/`srcset` (or the media key) and emit them in `richtext.ts`.

### M6. The empty BrickLog page is indexable and in the sitemap ✅ Done (2026-12-05)
- **Resolution:** while no post is published, `/en/blog/` and `/ro/blog/` are `noindex` and left out of the sitemap; both lift with the first post.
- **What's wrong:** With no posts, `/en/blog/` and `/ro/blog/` show an "under construction" panel but stay indexable and listed in the sitemap.
- **Evidence:**
  - `apps/website/src/components/pages/Blog.astro:82-90`
  - `apps/website/src/pages/en/blog/index.astro:7`
  - `apps/website/src/pages/sitemap.xml.ts:11`
- **Why it matters:** These are thin "coming soon" pages, and the live site already has `/en/blog` indexed with whatever it shows today.
- **Fix:** While `posts.length === 0`, pass `noindex` to `Base` and skip the blog route in the sitemap. Both lift automatically with the first post.

### M7. The home page hard-codes the season link and the season copy ⏭️ Won't do
- **Won't do (owner, 2026-12-05):** the block deliberately showcases the best season, not the current one.
- **What's wrong:** The home scoreboard links to `/seasons/decode/` and its rows and heading ("2025–26, our best season yet.") come from `copy.ts`. Meanwhile the current season in the CMS is BioBuzz 2026–27 (`dist/en/seasons/biobuzz/`).
- **Evidence:**
  - `apps/website/src/components/home/Home.astro:84,90-102`
  - `apps/website/src/lib/copy.ts:56-69`
- **Why it matters:** Content goes stale on the strongest page. A hard-coded internal link from the home page also sends link equity to a past season rather than the current one.
- **Fix:** Drive the block from `currentSeasonOf()` (or a CMS "featured season"), or make it explicit that it showcases the best season and label it that way.

### M8. Hashed assets are not cached long-term ⏸️ Deferred
- **Deferred (owner, 2026-12-05):** no long cache lifetimes while the site is in development.
- **What's wrong:** `_headers` sets a one-year immutable cache only for `/fonts/*`. Hashed bundles under `/_astro/*` (CSS and JS) fall back to Workers' default revalidation.
- **Evidence:** `apps/website/public/_headers:1-4`
- **Why it matters:** Repeat visits revalidate the render-blocking CSS on every navigation.
- **Fix:** Add a `/_astro/*` rule with `Cache-Control: public, max-age=31536000, immutable`.

### M9. The sitemap has no `lastmod` ✅ Done (2026-12-05)
- **Resolution:** blog posts carry `lastmod` (their `updated_at`). Projects and seasons have none: their `updated_at` is not readable by `anon` (column grants), so they would need a migration first; static pages stay without one by design.
- **What's wrong:** No `<url>` has a `<lastmod>`.
- **Evidence:** `apps/website/src/pages/sitemap.xml.ts:18`
- **Why it matters:** Once posts start, `lastmod` helps Google recrawl only what changed. The scheduler rebuilds daily.
- **Fix:** Emit `lastmod` from `updated_at` for posts, projects and seasons. Omit it for static pages rather than stamping the build time.

---

## Low

- **L1. Mixed signals on the 404 pages.** They are `noindex`, but they also emit a canonical to `/en/` (or `/ro/`) and hreflang to the home page. Harmless with a real 404 status, but pass a `noindex` mode to `Base` that omits the canonical and alternates.
  - Evidence: `apps/website/src/components/pages/NotFound.astro:12`, `apps/website/src/layouts/Base.astro:30-34`
- **L2. The home H1 carries no keyword text.** Its first part is a `span role="img" aria-label=…` wordmark; the visible text is only the motto. Consider a visually hidden "BrickBot, FTC robotics team #15996 from Focșani" inside the H1, or rely on H3's titles and the "Putting Focșani on the World Map" H2.
  - Evidence: `apps/website/src/components/home/Home.astro:37-43`
- **L3. Stray closing tag.** There is an extra `</div>` after `<Perimeter>`. Worth removing so the HTML parser does not restructure the DOM.
  - Evidence: `apps/website/src/components/home/Home.astro:167`
- **L4. Footer column headings are `<h2>`** ("About", "Team", "Support Us", "Contact") on every page. This adds four generic H2s to each outline. Use `<p>` or `<h2 class="sr-only">` for one "Site navigation" heading.
  - Evidence: `apps/website/src/components/Footer.astro:26-32`
- **L5. Favicon set is minimal.** There is only a cross-origin SVG icon: no `favicon.ico`, no `apple-touch-icon` and no web manifest. Google accepts SVG favicons, but iOS home-screen icons and some crawlers expect the PNG/ICO set already planned in CLAUDE.md §11.
  - Evidence: `apps/website/src/layouts/Base.astro:37`
- **L6. Descriptive images use empty alt text.** Robot images (when linked to Onshape), timeline milestone images and portfolio covers use `alt=""`. Accessibility is fine, since the adjacent text names them, but they lose image-search traffic for "FTC robot {season}". Give the robot image a real alt and drop `aria-hidden` from its link, or keep the duplicate link but add alt to the visible one.
  - Evidence: `apps/website/src/components/pages/Season.astro:220-221,235`, `apps/website/src/components/pages/About.astro:78`
- **L7. External project redirects are 302.** BrickDocs uses 302. That is fine while editors can change the target; a 301 would pass more signal to `docs.brickbot.ro`, but leave it 302 if the target might change.
  - Evidence: `apps/website/src/lib/redirects.ts:49`
- **L8. Blog post OG images are WebP.** The image is the 1600 px variant (`fullSrc`). Facebook accepts WebP; LinkedIn's support is inconsistent (unverified). Consider having the CMS also produce a 1200×630 JPEG for the cover.
  - Evidence: `apps/website/src/pages/en/blog/[slug].astro:15`, `apps/website/src/lib/cdn.ts:13-15`
- **L9. Awards for all seasons except the first are in the DOM with `hidden`.** Google indexes them but may weight them less. Acceptable, since each season page also lists its awards visibly.
  - Evidence: `apps/website/src/components/pages/Team.astro:84`
- **L10. Analytics and Search Console are unverified.** No Web Analytics beacon is in the code (Cloudflare can auto-inject it), and there is no GSC verification file or tag. Verify the domain property in Search Console by DNS before launch, so the old site's indexed URLs can be monitored through the migration.

---

## What's already done well

- **Locales:** always-prefixed `/en` and `/ro` with translated slugs; the language switcher links to the exact counterpart page (`Nav.astro:63,86`) with `hreflang` and `lang` attributes.
- **Canonical and hreflang:** a self-canonical per locale and reciprocal `en`/`ro`/`x-default` on every page (`Base.astro:30-34`), mirrored in the sitemap with `xhtml:link` (`sitemap.xml.ts:16-18`). The sitemap is generated from the same route table and data the pages use: 62 URLs, 31 pairs, no orphans.
- **Staging protection:** non-production builds are protected three ways (meta tag, `X-Robots-Tag` header, `Disallow: /` robots.txt), keyed on the exact host (`indexing.ts`, `astro.config.mjs:20-32`). The production `robots.txt` references the sitemap.
- **404 handling:** real 404 status with localised pages (`/en/404.html`, `/ro/404.html`) through `not_found_handling: "404-page"`.
- **Redirect types:** short URLs are 302 (editable), legacy URLs are 301, and short-URL slugs are checked against routes and reserved names (`redirects.ts:29-63`).
- **Fonts:** self-hosted, subset by `unicode-range` with the Romanian `latin-ext` split, preloaded, `font-display: optional`, with metric-matched fallbacks. This means near-zero font CLS.
- **Images:** the LCP image gets `loading="eager"` and `fetchpriority="high"`; everything else is lazy with `decoding="async"`; there is a `srcset`/`sizes` pipeline for CMS uploads; and a reserved aspect ratio is used when dimensions are unknown (`Img.astro:23`).
- **JavaScript:** one small bundle, YouTube iframes loaded on demand, and content fully server-rendered with no client rendering of indexable text.
- **Headings:** a single H1 per page and logical H2/H3 sections. Rich text headings are clamped to H2 and below (`richtext.ts:34`).
- **Internal linking:** strong overall. Seasons link to related posts, posts link back to their season, Team awards link to season pages, and project pages link to other projects and posts.
- **Page-level copy:** the Partners meta description leads with concrete tier prices and the "top 10 in the world" proof point.

---

## Keyword opportunities

The volumes below are relative judgements for a regional Romanian market, not tool data, so they are unverified. Validate them in Google Search Console after launch and with Google Keyword Planner (free).

**Romanian (sponsors and parents, the primary commercial audience)**

| Target phrase | Best page | Notes |
|---|---|---|
| echipă de robotică Focșani / robotică Focșani | `/ro/`, `/ro/echipa/` | Core local query. Put it in the RO home title, H1 support text and Organization schema. |
| sponsorizare echipă de robotică / sponsorizare robotică liceu | `/ro/parteneri/` | Add a short section on how sponsorship works fiscally for companies (sponsorship deductible from profit or micro-enterprise tax under the Fiscal Code), if Asociația BrickBot qualifies. Whether it is in the *Registrul entităților/unităților de cult pentru care se acordă deduceri fiscale* is unverified. This is the strongest selling point for local businesses. |
| contract de sponsorizare ONG model | `/ro/parteneri/` (sample contract PDF) | The sample contract can attract informational traffic; give it a descriptive file name and anchor text. |
| formular 230 Focșani / redirecționare 3,5% ONG / formularul 230 asociație | `/ro/doneaza/` | Seasonal (January to 25 May). Put "Formularul 230" in the RO title and H2, and publish an early-year BrickLog post that links to `/formular230`. |
| cerc / club de robotică pentru elevi Focșani, robotică Colegiul Național Unirea Focșani | `/ro/alatura-te/` | Name the school in full in the title and copy; parents search by school name. |
| FIRST Tech Challenge România / FTC România / Nație prin Educație FTC | `/ro/despre/` | Explain the context once, with a link to Nație prin Educație (already planned). |
| prima echipă de robotică din Vrancea / robotică Vrancea | `/ro/despre/`, `/ro/` | A unique, defensible claim; use it in the title or description. |

**English (FTC community, judges, international teams)**

| Target phrase | Best page | Notes |
|---|---|---|
| FTC 15996 / FTC team 15996 / BrickBot FTC | all; home and seasons | Navigational. Make sure "15996" is in the titles of home and season pages. |
| FTC engineering portfolio example / FTC portfolio {season} | `/en/seasons/{season}/` | High community demand. Name the portfolio in the season title ("DECODE 2025–26: robot CAD and engineering portfolio · BrickBot"), use a descriptive anchor, and consider `CreativeWork` schema for the PDF. |
| FTC {season} robot CAD Onshape | `/en/seasons/{season}/` | Give the robot image real alt text and a visible "Onshape CAD" anchor (already present). |
| FTC Romania team / Romanian FTC team FIRST Championship | `/en/`, `/en/about/` | Lead with the "top 10 in the world" proof point. |
| Focșani Tech Challenge (league meet) | `/en/projects/focsani-tech-challenge/` | Add `Event` schema each year, with the date and venue. |
| FTC Sparks / FTC outreach meetups | project page | Redirect the legacy `/projects/sparks` URLs here (C1). |

**Content gaps worth filling once the BrickLog opens:**
- one recap post per major event (the Championship, Nationals, Focșani Tech Challenge), tagged with its season
- a "How sponsorship works" explainer in Romanian
- a yearly Form 230 how-to

Each post links to the relevant season or project page and the reverse.
