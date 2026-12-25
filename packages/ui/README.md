# @brickbot/ui

The one home of BrickBot's shared design (Arena Lights): every app (website, links, auth, cms, stock, and new ones) takes its fonts, tokens and generic components from here instead of keeping a copy. Source only: no build step, apps compile it.

## Entry points

- `@brickbot/ui/core.css`: plain CSS for every app. Fonts, tokens (`--yellow`, `--ink`, `--surface`, radii…), element defaults (`@layer base`) and the shared classes (`@layer components`): `.btn` (`--primary`, `--ghost`, `--dark`, `--sm`), `.link`, `.arr`, `.spin`, `.board`, `.tag`, `.label`, `.notice`, `.input`, `.field*`, `.mark` / `.word` / `.word--under`, `.sr-only`, `.skip-link`. An app's own CSS stays unlayered so it wins; an app's element-level defaults go in `@layer base`, or they would beat the shared classes.
- `@brickbot/ui/tailwind.css`: Tailwind names (`--color-*`, `--font-sans`) for the core tokens, for Tailwind apps.
- `@brickbot/ui/styles.css`: core + Tailwind names + the dense app layer for cms and stock (smaller buttons and inputs, rail, editor, data table).
- `@brickbot/ui/astro/Brand.astro`, `Arrow.astro`, `SocialIcon.astro`, and `@brickbot/ui/social-icons`: for the Astro sites.
- `@brickbot/ui` (React): `Icon`, `Tag`, `AiTag`, `Dialog`, `FieldShell`, `AutoTextarea`, `describe`, `fid`, `useMedia`.

Size knobs: `.btn` reads `--btn-h` / `--btn-px` / `--btn-fs`, `.input` reads `--input-h` / `--input-px` / `--input-fs`; an app sets them once instead of restyling the component.

## Inside

- `src/styles/` (entries `core.css` and `index.css`, exported as `@brickbot/ui/styles.css`): `@font-face` blocks, `@theme` tokens and corner variables, base element styles, buttons, inputs and the field kit, tags, notices, the list → editor pattern (list column, tabs, editor, save bar, dialogs), the app frame (rail, popovers, page header row, lamps, phone top bar and sheet, boot screen), chips, segmented control, skeletons, data table. The files sit in one cascade layer and their import order in `index.css` is part of the design: do not reorder them.
- `src/` (entry `index.ts`): `Icon` / `IconName` (the stroke icon set; apps add their own icons next to it), `Tag`, `AiTag` ("via Claude", beside a name in a history), `Dialog`, `FieldShell` / `AutoTextarea` / `describe` / `fid` (field building blocks), `useMedia`, `WIDE`, `ROOMY`.

Components that depend on an app's data layer, router or shell (form fields bound to the CMS form context, `DataTable`, the editor frame, the CMS rail) stay in the app.

## Using it in an app

1. `package.json`: `"@brickbot/ui": "workspace:*"`.
2. App stylesheet, in this order (Tailwind v4):

   ```css
   @import "tailwindcss";
   @import "@brickbot/ui/styles.css";
   @source "../../../packages/ui/src"; /* path from the stylesheet to this package, so Tailwind scans its TSX */
   ```

   App-specific CSS comes after these imports.
3. Fonts: the CSS asks for `/fonts/anek-latin-latin.woff2` and `/fonts/anek-latin-ro.woff2`. Each Vite app serves its own `public/`, so the app must ship both files in `public/fonts/` (copy them from `apps/cms/public/fonts/`).
4. Brand marks: `.mark` and `.word` read the mask image from `--logomark` / `--wordmark` custom properties that the app sets.
5. Components: `import { Tag, Icon, Dialog } from '@brickbot/ui'`.
