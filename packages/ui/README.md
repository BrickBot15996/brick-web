# @brickbot/ui

The BrickBot app design foundation (Arena Lights), shared by `apps/cms` and `apps/stock`. Source-only TypeScript: no build step, apps compile it.

## Inside

- `src/styles/` (entry `index.css`, exported as `@brickbot/ui/styles.css`): `@font-face` blocks, `@theme` tokens and corner variables, base element styles, buttons, inputs and the field kit, tags, notices, the list → editor pattern (list column, tabs, editor, save bar, dialogs), the app frame (rail, popovers, page header row, lamps, phone top bar and sheet, boot screen), chips, segmented control, skeletons, data table. The files sit in one cascade layer and their import order in `index.css` is part of the design: do not reorder them.
- `src/` (entry `index.ts`): `Icon` / `IconName` (the stroke icon set; apps add their own icons next to it), `Tag`, `Dialog`, `FieldShell` / `AutoTextarea` / `describe` / `fid` (field building blocks), `useMedia`, `WIDE`, `ROOMY`.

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
3. Fonts: the CSS asks for `/fonts/anek-latin-latin.woff2` and `/fonts/anek-latin-latin-ext.woff2`. Each Vite app serves its own `public/`, so the app must ship both files in `public/fonts/` (copy them from `apps/cms/public/fonts/`).
4. Brand marks: `.mark` and `.word` read the mask image from `--logomark` / `--wordmark` custom properties that the app sets.
5. Components: `import { Tag, Icon, Dialog } from '@brickbot/ui'`.
