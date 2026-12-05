# CDN manifest

Files that agents need on `cdn.brickbot.ro`. Paths follow CLAUDE.md §11. The owner uploads each file and flips its status to `uploaded`.

Files managed in the CMS are not listed here; upload those through the CMS. This table holds only the files whose key is fixed in code (brand marks, footer badges and a few page photos).

| Path | Description | Format / size | Status |
|---|---|---|---|
| `brand/logo.svg` | Primary logo mark (bolt in brick ring). Drawn as a CSS mask in #FFEC17, so any single fill works. Used by: website nav, footer, favicon and the project-logo fallback; links header and favicon; CMS sidebar and project list; auth shell | SVG, 326×232 | uploaded |
| `brand/logo-icon.svg` | The logo icon on its own (bolt in brick ring, tall). Drawn as a CSS mask in #FFEC17. Used by: the website's LED strips as the separator between phrases | SVG, 178×272 | uploaded |
| `brand/wordmark.svg` | BRICKBOT wordmark. Drawn as a CSS mask. Used by: website nav, footer and hero; links header; CMS sidebar and linktree preview; auth shell | SVG, 1115×217 | uploaded |
| `brand/email-lockup.png` | Horizontal lockup (mark left, wordmark right, both exact #FFEC17, wordmark nudged per CLAUDE.md §12) on a transparent background, for email clients that can't render SVG. Used by: auth emails (invite, password reset) and the sign-in code email. Regenerate from `brand/logo.svg` + `brand/wordmark.svg` if the logo changes | PNG, 410×100 (shown at 205×50) | requested |
| `brand/lockup.svg` | Logo and wordmark together, offered for download on the Press kit page (website `/press`) | SVG, 1545×272 | uploaded |
| `brand/logo.png`, `brand/wordmark.png`, `brand/lockup.png` | Transparent PNG versions (exact #FFEC17) of the logo, wordmark and lockup, offered next to the SVGs on the Press kit page. The page shows a PNG button only once the file exists | PNG, 1304×928, 2230×434 and 3090×544 | uploaded |
| `brand/og-default.jpg` | Default social preview: the logo and wordmark over the darkened home hero photo, with an LED strip (FTC Team #15996 · Focșani, Romania · Top 10 in the world). Used by every website page without its own image, and the links page. The photo is baked in, so remake it if the home hero changes | JPG, 1200×630 | uploaded |
| `external/first.svg` | FIRST logo, shown beside the FIRST paragraph on Our story | SVG, 167×101 | uploaded |
| `external/anpc-sal.webp` | ANPC SAL badge (website footer, mandatory) | WebP, 510×127 (SVG preferred) | requested |
| `external/anpc-sol.webp` | EU ODR / SOL badge (website footer, mandatory) | WebP, 509×126 (SVG preferred) | requested |
| `gallery/robot-on-field.webp` | Robot on the field at the 2026 FIRST Championship. Used by: website home (season scoreboard, "Top 10 in the world") | WebP, 1600×1069 | requested |
| `gallery/balcescu-pit.webp` | Children interacting with BrickBot at the team's stand during a public event in Focșani. Used by: website home ("FIRST is about more than robots") | WebP, 1280×960 | requested |
| `gallery/balcescu-field.webp` | BrickBot team members on the match field in Bălcescu Park. Used by: website home ("FIRST is about more than robots") | WebP, 1680×1120 | requested |
| `gallery/june-first.webp` | Photo at the bottom of the Partner with us page (the reach section). Used by: website Partner with us | WebP, 1600×1067 | requested |
| `gallery/our-story.webp` | Photo at the top of the Our story page. Used by: website Our story header | WebP, 1280×851 | requested |
| `gallery/worlds-alliance.webp` | BrickBot and their alliance partners with their robots and a Romanian flag in front of the FIRST Tech Challenge stage, 2026 FIRST Championship. Used by: website home ("Putting Focșani on the World Map") | WebP, 1616×1080 | uploaded |
| `gallery/sponsors-day.webp` | Photo at the top of the Support us (Partner with us) page. Used by: website Partner with us header | WebP, 960×640 (≥1600 wide preferred) | requested |
| `gallery/made-at-cnu.webp` | Photo for the "Made at “Unirea” National College" section on Our Story. Used by: website Our Story | WebP, 1600×1066 | requested |
| `site/home/schools-classroom.webp` | BrickBot in Schools: team members with a class and their teacher. Used by: website home (outreach) | WebP, 1280×960 | requested |
| `site/home/joy-in-motion.webp` | Outdoor event stand in Focșani with kids trying the robot. Used by: no page now (project sample data only) | WebP, 1680×1120 | requested |
| `gallery/load-robotics.webp` | BrickBot drivers high-fiving another team at the edge of a competition field. Used by: website Join header | WebP, 2048×1366 (owner's file is ~850 KB; ≤300 KB preferred) | uploaded |
| `gallery/working-on-robot.webp` | Team members working on the robot by phone light in the pits. Used by: website Join ("Who can apply") | WebP, 6000×4000 as uploaded (≤1600 wide, ≤300 KB preferred) | uploaded |
