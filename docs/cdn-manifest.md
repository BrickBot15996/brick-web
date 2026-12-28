# CDN manifest

Files that agents need on the CDN. Paths follow CLAUDE.md §11. The bucket is served at `cdn-next.brickbot.ro` on the development domains and moves to `cdn.brickbot.ro` at cutover (SETUP.md §3). The owner uploads each file and flips its status to `uploaded`. Status was last checked against the CDN on 2026-12-19.

Files managed in the CMS are not listed here; upload those through the CMS. This table holds only the files whose key is fixed in code (brand marks and footer badges).

The website's fixed page photos (home, Our story, Join, Partner with us) and its social previews are CMS uploads whose keys are written in the code (`apps/website/src/components`, `src/lib/share.ts`). The media library can't see that use: **don't delete `site/home/`, `site/story/`, `site/join/` or `site/june-first` files there because they look unused**, and to replace one, upload the new file and change its key in the code.

| Path | Description | Format / size | Status |
|---|---|---|---|
| `brand/logo.svg` | Primary logo mark (bolt in brick ring). Drawn as a CSS mask in #FFEC17, so any single fill works. Used by: website nav, footer, favicon and the project-logo fallback; links header and favicon; CMS sidebar and project list; auth shell | SVG, 326×232 | uploaded |
| `brand/logo-icon.svg` | The logo icon on its own (bolt in brick ring, tall). Drawn as a CSS mask in #FFEC17. Used by: the website's LED strips as the separator between phrases | SVG, 178×272 | uploaded |
| `brand/wordmark.svg` | BRICKBOT wordmark. Drawn as a CSS mask. Used by: website nav, footer and hero; links header; CMS sidebar and linktree preview; auth shell | SVG, 1115×217 | uploaded |
| `brand/email-lockup.png` | Horizontal lockup (mark left, wordmark right, both exact #FFEC17, wordmark nudged per CLAUDE.md §12) on a transparent background, for email clients that can't render SVG. Used by: auth emails (invite, password reset) and the sign-in code email. Regenerate from `brand/logo.svg` + `brand/wordmark.svg` if the logo changes | PNG, 410×100 (shown at 205×50) | uploaded |
| `brand/lockup.svg` | Logo and wordmark together, offered for download on the Press kit page (website `/press`) | SVG, 1545×272 | uploaded |
| `brand/logo.png`, `brand/wordmark.png`, `brand/lockup.png` | Transparent PNG versions (exact #FFEC17) of the logo, wordmark and lockup, offered next to the SVGs on the Press kit page. The page shows a PNG button only once the file exists | PNG, 1304×928, 2230×434 and 3090×544 | uploaded |
| `brand/og-default.jpg` | Default social preview: the wordmark and motto over the home hero photo, with the crossed field tape (FTC Team #15996 · Top 10 in the world · Focșani, Romania). The current file is `apps/website/og-default.jpg`. Used by every website page without its own image (the links page has its own, `apps/links/public/og.jpg`). The photo is baked in, so remake it if the home hero changes | JPG, 1200×630 | uploaded |
| `donate/og-en.jpg`, `donate/og-ro.jpg` | Social previews of the donate site, English and Romanian: the hero copy and button over the robot photo with its sponsor plate. Used by: donate `/en/` and `/ro/` (og:image). Rendered by `apps/donate/og/render.mjs`; the files are in `apps/donate/og/`. Re-render when the donate hero photo or copy changes | JPG, 1200×630 | uploaded |
| `external/first.svg` | FIRST logo, shown beside the FIRST paragraph on Our story | SVG, 167×101 | uploaded |
| `external/anpc-sal.webp` | ANPC SAL badge (website footer, mandatory) | WebP, 510×127 (SVG preferred) | uploaded |
| `external/anpc-sol.webp` | EU ODR / SOL badge (website footer, mandatory) | WebP, 509×126 (SVG preferred) | uploaded |
