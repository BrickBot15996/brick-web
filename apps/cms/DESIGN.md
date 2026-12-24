---
name: BrickBot CMS
description: "cms.brickbot.ro, the team's control room: Arena Lights on a working desk, one lit jump field, a labelled sidebar and one yellow Publish."
colors:
  primary: "#ffec17"
  spark: "#fffbd6"
  alarm: "#ff7b8e"
  black: "#000000"
  surface: "#121210"
  surface-raised: "#1c1b18"
  ink: "#f4f1e8"
  ink-muted: "#bdb9ad"
  ink-faint: "#8e8b81"
  rule: "rgb(244 241 232 / 0.14)"
  line: "rgb(244 241 232 / 0.24)"
  ghost-line: "rgb(244 241 232 / 0.62)"
  scrim: "rgb(0 0 0 / 0.78)"
  scrollbar: "#3a3933"
typography:
  display:
    fontFamily: "Anek Latin, Anek Latin Fallback, system-ui, sans-serif"
    fontSize: "2.7rem"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.012em"
    fontVariation: "'wdth' 116"
  headline:
    fontFamily: "Anek Latin, Anek Latin Fallback, system-ui, sans-serif"
    fontSize: "1.6rem"
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: "-0.01em"
    fontVariation: "'wdth' 116"
  page-title:
    fontFamily: "Anek Latin, Anek Latin Fallback, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.01em"
    fontVariation: "'wdth' 116"
  title:
    fontFamily: "Anek Latin, Anek Latin Fallback, system-ui, sans-serif"
    fontSize: "1.4rem"
    fontWeight: 800
    lineHeight: 1.1
    fontVariation: "'wdth' 114"
  section-title:
    fontFamily: "Anek Latin, Anek Latin Fallback, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 800
    lineHeight: 1.15
    fontVariation: "'wdth' 112"
  jump:
    fontFamily: "Anek Latin, Anek Latin Fallback, system-ui, sans-serif"
    fontSize: "1.4rem"
    fontWeight: 400
    fontVariation: "'wdth' 100"
  body:
    fontFamily: "Anek Latin, Anek Latin Fallback, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.45
    fontVariation: "'wdth' 100"
  input:
    fontFamily: "Anek Latin, Anek Latin Fallback, system-ui, sans-serif"
    fontSize: "1.05rem"
    fontWeight: 400
    fontVariation: "'wdth' 100"
  item:
    fontFamily: "Anek Latin, Anek Latin Fallback, system-ui, sans-serif"
    fontSize: "1.02rem"
    fontWeight: 700
    lineHeight: 1.2
    fontVariation: "'wdth' 106"
  button:
    fontFamily: "Anek Latin, Anek Latin Fallback, system-ui, sans-serif"
    fontSize: "1.05rem"
    fontWeight: 700
    lineHeight: 1
    fontVariation: "'wdth' 112"
  label:
    fontFamily: "Anek Latin, Anek Latin Fallback, system-ui, sans-serif"
    fontSize: "0.95rem"
    fontWeight: 700
    fontVariation: "'wdth' 102"
  caption:
    fontFamily: "Anek Latin, Anek Latin Fallback, system-ui, sans-serif"
    fontSize: "0.92rem"
    fontWeight: 700
    fontVariation: "'wdth' 102"
  tag:
    fontFamily: "Anek Latin, Anek Latin Fallback, system-ui, sans-serif"
    fontSize: "0.9rem"
    fontWeight: 700
    lineHeight: 1
    fontVariation: "'wdth' 102"
rounded:
  inner-min: "4px"
  sm: "10px"
  tile: "10px"
  btn: "12px"
  md: "12px"
  row: "12px"
  pop: "12px"
  sm-squircle: "18px"
  tile-squircle: "16px"
  btn-squircle: "22px"
  md-squircle: "24px"
  row-squircle: "18px"
  pop-squircle: "24px"
spacing:
  rail: "224px"
  header: "92px"
  topbar: "60px"
  gutter: "40px"
  gutter-phone: "16px"
  home-column: "880px"
  list-column: "380px"
  editor-column: "820px"
  field-gap: "28px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.black}"
    typography: "{typography.button}"
    rounded: "{rounded.btn}"
    padding: "0 20px"
    height: "44px"
  button-primary-disabled:
    backgroundColor: "{colors.surface-raised}"
    textColor: "{colors.ink-faint}"
    rounded: "{rounded.btn}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.btn}"
    padding: "0 20px"
    height: "44px"
  button-ghost-hover:
    textColor: "{colors.primary}"
  button-sm:
    padding: "0 14px"
    height: "40px"
  jump-field:
    backgroundColor: "{colors.black}"
    textColor: "{colors.ink}"
    typography: "{typography.jump}"
    rounded: "{rounded.md}"
    padding: "0 22px"
    height: "76px"
  input:
    backgroundColor: "{colors.black}"
    textColor: "{colors.ink}"
    typography: "{typography.input}"
    rounded: "{rounded.sm}"
    padding: "0 14px"
    height: "48px"
  tag:
    backgroundColor: "{colors.surface-raised}"
    textColor: "{colors.ink-faint}"
    typography: "{typography.tag}"
    rounded: "{rounded.inner-min}"
    padding: "0 8px"
    height: "22px"
  tag-lit:
    backgroundColor: "{colors.surface-raised}"
    textColor: "{colors.primary}"
    typography: "{typography.tag}"
  rail-item:
    textColor: "{colors.ink-faint}"
    rounded: "{rounded.sm}"
    padding: "0 12px"
    height: "34px"
  rail-item-active:
    backgroundColor: "{colors.surface-raised}"
    textColor: "{colors.primary}"
  list-row:
    textColor: "{colors.ink-muted}"
    typography: "{typography.item}"
    rounded: "{rounded.row}"
    padding: "8px 12px"
    height: "64px"
  list-row-active:
    backgroundColor: "{colors.surface-raised}"
    textColor: "{colors.primary}"
  chip:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink-muted}"
    rounded: "{rounded.tile}"
    padding: "0 14px"
    height: "40px"
  popover:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pop}"
    padding: "6px"
  dialog:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink-muted}"
    rounded: "{rounded.md}"
    width: "460px"
  save-bar:
    backgroundColor: "{colors.black}"
    textColor: "{colors.ink-muted}"
    padding: "12px 40px"
  table-header:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink-faint}"
    typography: "{typography.caption}"
    height: "44px"
---

# Design System: BrickBot CMS

## Overview

**Creative North Star: "Arena Lights", the working view**

cms.brickbot.ro inherits Arena Lights, the system recorded in `apps/website/DESIGN.md` (detail in `apps/website/.impeccable/design-full.md`) and extended by `apps/auth/DESIGN.md`. Same black ground, same exact brand yellow, same warm-white ink and its two muted steps, same two boards, same one-family Anek Latin worked across its width axis, same squircles, same alarm colour for errors. This file records what the CMS ships and what it adds; where it is silent, auth and then the website govern.

The CMS is the club's control room, calmer and denser than anything public. There are no photos, no LED strips and no arc: the spectacle is a single lit object, the **jump field**, a yellow-outlined field that reaches any module or item in one move, inline on home and as an overlay from every screen. Everything else is quiet: a labelled sidebar, black work areas, boards only where something floats or groups. Yellow marks what is live, current, focused or the one thing to do next; the header row has exactly one solid yellow, Publish.

People appear only as email addresses, with a two-letter tile derived from the address. Alarm is for errors and for the button that confirms a deletion.

**The Email Only Rule.** An owner rule: accounts carry only an email. Wherever a person appears (activity, last editor, audit log, users, the account menu) they are shown by email, the current member as "You", and their tile's initials come from the address. Nothing greets or labels anyone by name, and there are no avatars.

**Key Characteristics:**
- One lit jump field (76px, yellow 1.5px outline, soft yellow underglow) as the signature, reachable everywhere with ⌘K / Ctrl+K or "/".
- A 224px sidebar that always shows every place by name, grouped like the public website.
- A shell-drawn header row on every module: name, sub line, the page's ghost actions, then the publish status and the one yellow Publish button.
- Master-detail editing: a 364px list beside the editor, EN | RO side by side, a sticky opaque save bar at the editor's foot.
- Concentric corners everywhere: an inner radius is derived from its container's radius and padding.
- Status lamps: solid lit yellow, yellow ring, or faint grey solid.
- Alarm on errors, and on the one button that destroys work.

## Colors

The inherited palette, applied with a control-room restraint: black work areas, boards for floating and grouped things, yellow for state and the next action.

### Primary
- **Floodlight Yellow** (`primary`): Publish, the jump field's outline and its result icons and arrows, focus rings, the current place in the sidebar, the active list row's name, the active tab, a hovered initials tile (fill) and resting initials (text), lit tags, status lamps, progress bars, the caret and text selection. Always at full value; black text on any yellow fill.
- **Spark White** (`spark`): declared in the theme for parity; the CMS paints nothing with it.

### State
- **Alarm** (`alarm`): errors only. Invalid field strokes and their rings, field error messages, the error notice border, the save bar's error line, and the failed publish status ("Publish failed"). Its "Try again" link stays yellow.

### Neutral
- **Venue Black** (`black`): the page, the rail, the top bar, the nav sheet, inputs, the jump field, the data table body, and the save bar (opaque, so the form never shows through it).
- **Board** (`surface`): hover fills (rows, rail items, chips at rest), popovers, the jump results list, dialogs, repeater items, the segmented control's track, sticky table headers, the slug prefix.
- **Raised Board** (`surface-raised`): the current item (current place in the sidebar, current list row, current tab, selected result), tags, initials tiles, hovered popover options, notices and callouts, the disabled primary button.
- **House Light** (`ink`): titles, item names, input text, emphasised words (emails, item names) inside sentences.
- **Dimmed House Light** (`ink-muted`): running text in rows and dialogs, field labels, rail labels, sub lines.
- **Faint House Light** (`ink-faint`): placeholders, hints, counts, times, captions, table headers, resting sidebar icons, neutral tag text, the idle status lamp.
- **Hairline** (`rule`): dividers (rail edge, list edge, save bar top, header divider, table rows, section breaks).
- **Field Line** (`line`): the resting stroke of inputs, the tag picker and the rich-text surface; the 1px border of popovers and dialogs.
- **Ghost Line** (`ghost-line`): the 1.5px stroke of ghost buttons.
- **Scrim** (`scrim`): behind the jump overlay; dialogs use the same black at 0.74.
- **Scrollbar** (`scrollbar`): the thumb on the black track.

### Named Rules
**The Exact Yellow Rule.** Inherited, and an owner rule: the primary is #FFEC17 at full value, never tinted, shifted or mixed into a second yellow. Its glows are light around a full-value element, never a paler fill.

**The One Solid Yellow Rule.** In the header row Publish is the only solid yellow; a page's own actions (New, Invite, Upload) render as ghost buttons there even when the page marks them primary. Below the header, the save bar's Save is the one primary of an editor, and it turns raised-board grey while there is nothing to save.

**The Alarm Is Only An Error Rule.** Alarm marks a failure: no headings or decoration. One exception: the confirming button of something that destroys work (`.btn--danger`).

## Typography

**Display Font:** Anek Latin (self-hosted woff2, `font-display: optional`, with the website's metric-matched Arial fallback)
**Body Font:** Anek Latin
**Label Font:** Anek Latin, normal width (the condensed capitals of the public sites are too small to work in)

**Character:** One face ranked by width as much as size. Expanded 800 for every title, a slightly widened 700 for item names and buttons, regular for reading, and a small 600 to 700 in sentence case for anything that captions or classifies.

### Hierarchy
The root font is **106.25% (17px)**, so every rem below is a little larger than its number suggests. **Nothing people read is under 14px**, and no text is set in capitals.
- **Display** (800, 2.7rem, width 116): the home title ("Where to?").
- **Headline** (800, 1.6rem, width 116): the open item's title in the editor.
- **Page title** (800, 1.5rem, width 116): the module name in the header row.
- **Section title** (800, 1.25rem, width 112): editor sections ("Basics"). Dialog titles sit at 1.4rem width 112.
- **Jump** (400, 1.4rem): the jump field's text; 1.2rem in the overlay, 1.1rem on phones.
- **Body** (400, 1rem, 1.45): running text. Inputs 1.05rem, hints 0.95rem, meta lines and times 0.9rem and up.
- **Item** (700, 1.02rem, width 106): list row names, table links, result labels.
- **Button** (700, 1.05rem, width 112): every button; 0.98rem on small buttons.
- **Label, caption, tag** (600 to 700, 0.9rem and up, width 102, sentence case): field labels, group captions, table headers, tags.

### Named Rules
**The Width Is Hierarchy Rule.** Inherited: Expanded for titles and buttons, 100 for reading, about 102 for labels, captions and tags.

**The Caption Sits Over Its Data Rule.** A caption names the field, list or column under it. It never sits above a title as a kicker.

## Layout

**Desktop shell.** A labelled sidebar (224px, fixed, full height) and the main area. From the top: logo and wordmark (nudged `translate: 0 -13.8%`), Search, Home and Media library, then three captioned groups that follow the public website's own order: Website, Links & donations, Admin; the account at the foot. Every item always shows its name; there is no icon-only state and no tooltip. Labels say what people see on the site ("Homepage", "Sponsors", "Short links"), not internal names.

**Header row.** Every module page opens with the shell-drawn header row (72px): module name and sub line at left; the page's own actions; then the publish status and Publish. Pages never draw their own title.

**Home.** A centred column: "Where to?", the jump field, quick actions for the common jobs (New post, Add photos, Add a sponsor…), then every place the member may open as a tile with a short line on what is in it, then recent team activity by day.

**List and editor.** From 1200px a 364px list column (sticky, scrolling on its own) sits beside the editor, split by a hairline. Gutters are 32px, and the list, the page title and the tabs share one left edge. Under 1200px the list and the editor are separate screens on the same routes, and the editor gains a back link. The search and filters live in the address (`lib/url-state.ts`), so they survive opening a row, Back and a reload. Long editors carry "On this page": a column at the right when there is room, otherwise a row of jump buttons under the title.

**Tables.** Tools (search, filters) sit above the table. Every data table stacks into one card per row when its box is under 760px.

**Phones (under 900px).** A sticky 60px top bar replaces the sidebar: logo mark, search, Publish, and a menu button that opens every place as a full-screen list. The publish status sits under the bar. Gutters drop to 16px. An open editor hides the module's header row; the save bar stays at the foot. Works from 320px.

**Target sizes.** 40px with a mouse, 44px on touch screens. Exceptions: the sidebar's full-width rows (34px with a mouse) and links inside a sentence.

## Elevation & Depth

Flat black, as in the rest of the family. Depth comes from the two boards and from light. Shadows appear only on things that float over the page (popovers, the results list, dialogs) and as yellow light around a lit element.

### Shadow Vocabulary
- **Floodlight glow** (`box-shadow: 0 10px 30px -12px rgb(255 236 23 / 0.6)`, hover `0 12px 34px -10px rgb(255 236 23 / 0.8)`): primary buttons, lit at rest as in auth.
- **Jump glow** (`box-shadow: 0 18px 50px -24px rgb(255 236 23 / 0.45)`; focused, `0 0 0 1px` yellow plus `0 18px 50px -20px rgb(255 236 23 / 0.6)`): the jump field.
- **Float shadow** (`box-shadow: 0 24px 60px -20px rgb(0 0 0 / 0.85)`): popovers, the jump results list, the tag picker list, Dialogs use `0 30px 80px -20px #000`.
- **Lamp glow** (`box-shadow: 0 0 6px` yellow): a lit status lamp.
- **Focus outline** (`outline: 2px solid` yellow, 3px offset; 4px on buttons): global. Fields instead turn their stroke yellow and add a 1px yellow ring.

### Named Rules
**The Boards Not Cards Rule.** Containers are flat boards (`surface`, `surface-raised`) or hairline-bordered black; a drop shadow means the thing floats above the page.

## Shapes

Squircles, as everywhere in the family. Where `corner-shape: squircle` is supported every element takes it and the radii grow (button 22px, small 18px, medium 24px, tile 16px, row 18px, popover 24px); elsewhere the plain fallbacks apply (12 / 10 / 12 / 10 / 12 / 12px). Circles stay round: status lamps, spinners, progress bars, the toggle. Strokes are 1.5px on interactive outlines, 1px on hairlines and floating containers.

### Concentric corners
A container declares its own radius (`--ro`) and its inset (`--pad`, padding plus border). Every rounded child inside it takes **inner = max(outer − k × pad, k × 4px)** (`--ri`), with **k = 1** for plain radii and **k = 2** under squircle, since a squircle runs about twice a circular arc. A child nested deeper sets its own `--pad`. Applied to: popover options and the Publish popover's button, jump results, the segmented control, initials tiles in activity rows and the open account row, tag-picker chips, repeater inputs and buttons, dialog buttons, stacked-table action buttons, rich-text toolbar buttons. The minimum (k × 4px) is also the Tag's radius.

### Named Rules
**The Concentric Corner Rule.** An owner rule: a rounded element inside a rounded container is concentric with it. Never give a nested element the same radius as its parent; derive it.

## Components

### Jump field and palette (signature)
- **Field:** 76px, black, 1.5px yellow outline, medium squircle, 0 22px padding, a 26px search icon (ink-muted, yellow on focus), the Jump type, placeholder "Jump to a module, post, sponsor, season…", and ⌘ K key hints at the right (hidden on touch devices and phones). Jump glow at rest; focused, it gains a 1px yellow ring.
- **Results:** a Board list under the field (8px gap, 6px padding, 1px `line` border, float shadow), grouped Places / Items / Actions under captions. Each option is 48px: yellow icon, Item-type label, faint hint at the right, and a yellow arrow that appears on the selected row; the selected row fills with Raised Board. Arrow keys move, Enter opens.
- **Overlay:** ⌘K / Ctrl+K or "/" from any screen opens the same component in a 680px panel 12vh from the top, over the scrim; the field is 64px and ringed. It rises 8px and fades in over 180ms. On home the field is inline.

### Sidebar
- **Items:** 34px rows at 900px tall, so that every place fits without scrolling (44px on touch), small squircle, icon and name. Hover fills Board. The current place is Raised Board with a yellow icon and an ink label.
- **Account:** an initials tile and the email at the foot; it opens a popover with the email and Sign out.

### Header row and Publish
- **Status:** a lamp then a short phrase: "Live · published yesterday 18:42", "4 changes waiting · live since…", "Building… 0:12", or "Publish failed · Try again" in alarm.
- **Lamps (8px circles):** solid yellow with lamp glow = live; a 2px yellow ring = saved changes waiting to publish; solid ink-faint = saved and idle; pulsing yellow = building. The Users table reuses the grammar: active solid, invited ring, deactivated faint.
- **Publish:** the yellow primary at 44px (40px in the top bar) with a bolt icon. It opens a 320px popover to choose Website and/or Links, each with its change count, and a full-width primary to go.

### Buttons
- **Shape:** squircle (22px; 12px fallback), 44px tall, 0 20px padding, Button type. Small: 40px, 0 14px.
- **Primary:** yellow, black text, Floodlight glow. Disabled: Raised Board fill, faint text, no glow. Active presses 1px.
- **Ghost:** transparent, 1.5px `ghost-line` stroke, ink text; hover turns stroke and text yellow.
- **Danger** (`.btn--danger`): the last step of a delete, a deactivation or leaving without saving, inside its confirm dialog only.
- **Icon button:** 44px (40px small) square, small squircle, ink-muted; hover yellow on Board.
- **Link:** yellow 700 width 110, 1.5px underline 0.32em below. Row actions in tables use the link style in ink-muted, yellow on hover.

### Tag
- **Neutral:** 22px tall, Raised Board, a 1px inset `rule` hairline, faint text, radius k × 4px. Module names in activity rows, "Markdown" beside a label, EN / RO language tags, permission names.
- **Lit:** yellow text and a 1px inset yellow hairline. A tag is never filled yellow.

### Inputs / Fields
- **Style:** 48px (40px small), black, 1.5px `line` stroke, small squircle, 0 14px padding, Input type; label above in the Label style, optional marker in regular faint.
- **Hover / Focus:** stroke to ink-faint; focused, yellow stroke plus 1px yellow ring and a yellow caret.
- **Missing translation:** a dashed ink-faint stroke until filled.
- **Error:** alarm stroke (alarm ring on focus) and an alarm message under the field.
- **Bilingual field:** one label, then EN and RO columns side by side (14px gap), each headed by its language; they stack under a 560px container. Character counts sit under each column.
- **Variants:** textarea that grows with its text; select with a drawn chevron; search with an inset icon; slug with a Board prefix joined to the input; number with a unit; date; toggle (a 52 × 30px pill whose track fills yellow with a black knob when on); tag picker (a field holding Raised Board chips with a remove button, and a Board option list).

### List → editor
- **List column:** search, then filters (captions over selects), a count, and rows. A row is 64px: a 44px thumbnail, the name in Item type, a meta line (status, date). Hover Board; the current row is Raised Board with its name yellow. Empty states give a short title and a ghost "New".
- **Editor:** back link (under 1100px), the item title in Headline, "Last edited by **email** · date", the item's actions as ghost buttons, then sections of fields.
- **Save bar:** sticky at the editor's foot, opaque black with a hairline above. It always says the state in words: "All changes saved", "Unsaved changes", "Not saved yet" (new item), "Saved. It goes live on the next Publish." When Save is refused it says how many fields need fixing, with Next to walk through them. Discard can be undone. Save is also ⌘S / Ctrl+S.
- **Leaving:** going to another page with unsaved changes always asks: Save and leave, Leave without saving, or Stay.
- **Fields that read text** (dates, numbers): text that can't be read blocks Save (`form.hold`), so the old value is never saved silently.
- **Page address:** a saved address never changes when the name does. After a rename the field offers the new address and warns that old links stop working.

### Data table
Black body inside a 1px `rule` border with a medium squircle; a sticky Board header row (44px, caption type, sortable columns with a yellow arrow when sorted); 12px 16px cells divided by hairlines; whole-row links that turn yellow on hover; Board hover, Raised Board for the current row. Under a 760px box it stacks into cards with captions per cell, and their action buttons nest concentrically. An icon action (delete) is an icon button; an action people use often (Edit, Copy, Details) is a small ghost button.

### Dialogs
A 460px (640px wide) Board panel over a black 0.74 scrim, 1px `line` border, medium squircle, dialog shadow; title in Expanded 800 1.4rem, body in ink-muted, actions right-aligned, buttons nested concentrically. It rises 8px over 200ms; the scrim fades over 160ms. Actions share the width under 520px. Every confirm (delete, deactivate, make current) is the one `ConfirmDialog`: ghost "Keep …" first and focused, the step itself as the primary on the right.

### Repeaters
Each item is a Board panel that folds: closed, it shows a chevron, a thumbnail if it has one, a one-line summary, and move and remove buttons; a new item opens and takes focus. Remove acts at once and leaves an Undo in its place. "Add" sits after the list.

### File field and media picker
A 96px (64px compact) preview tile with a hairline border, on Raised Board for light artwork or House Light for dark artwork, beside the stored key and a ghost "Choose from media library" with a Remove link. The media picker is a wide dialog with a grid of square tiles (min 112px) and names; the chosen tile gets a 2px yellow outline 2px off and a yellow name.

### Segmented control
A black or Board track whose selected option is Raised Board in ink with the concentric inner radius. A selected segment is never filled yellow. Used for the blog's EN / RO switch (only while its box is too narrow for both texts), the media library's grid / list switch and the activity's Everyone / Just me.

### Activity rows
54px rows: a 36px initials tile (from the email), "**email** action **item**" (the current member as "You"), a module Tag, the time, and an arrow. Hover fills Board, lights the tile yellow and shows the arrow. Grouped under day captions.

### Motion
Ease `cubic-bezier(0.16, 1, 0.3, 1)`. The palette, popovers and the nav sheet rise 8px and fade in over 180ms; dialogs over 200ms. List → editor swaps fade over 200ms. Hovers change colour over 200 to 250ms. Skeletons shimmer over 1.6s; the building lamp pulses every second. Reduced motion makes all of it instant.

## Do's and Don'ts

### Do:
- **Do** use #FFEC17 at full value for every lit element, with black text on any yellow fill.
- **Do** keep Publish the only solid yellow in the header row; render the page's own actions as ghost buttons.
- **Do** show every person by email, the current member as "You", and derive initials tiles from the email.
- **Do** derive every nested radius from its container: inner = max(outer − k × pad, k × 4px), k = 2 under squircle.
- **Do** edit translatable fields as EN | RO side by side, each column headed by its language, with a dashed stroke on a missing translation.
- **Do** keep the save bar sticky and opaque at the editor's foot, with the state in words beside a lamp.
- **Do** use the lamp grammar for state: solid lit, yellow ring, faint solid.
- **Do** use alarm only where something failed.

### Don't:
- **Don't** tint, lighten, darken or mix the primary yellow.
- **Don't** greet or label anyone by name; there are no display names or avatars.
- **Don't** fill a Tag with yellow; lit tags are yellow text on a yellow hairline.
- **Don't** put a second solid yellow button in the header row.
- **Don't** give a nested element the same radius as its container.
- **Don't** add stat tiles or a dashboard to home; it is a jump field, quick actions, every place, and recent activity.
- **Don't** put a caption above a title as a kicker.
- **Don't** set text in capitals or under 14px.
- **Don't** use alarm for decoration, headings, fills or anything that is not an error.
