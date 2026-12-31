# Backend contract (Supabase)

The single source of truth for how the database, the Edge Functions, `packages/supabase`, auth and the CMS fit together.
Read it before touching any of them. Agents **add** to the sections marked *(filled by …)*; changing a decided rule
needs the lead's approval (say so in your report instead).

Root `CLAUDE.md` §2, §5, §6 and §11 are the requirements; `apps/cms/PRODUCT.md` holds the product rules (accounts are
emails only, never names).

---

## 1. Layout

```
supabase/
  config.toml                local stack config (auth URLs, hook, email templates, functions)
  migrations/                timestamped SQL, applied in order (`supabase db reset` locally, `supabase db push` in prod)
  seed.sql                   real starting content only (no sample data, no users); pushed once with --include-seed
  tests/                     pgTAP RLS tests (`supabase test db`)
  templates/                 auth email templates (invite, recovery)
  functions/
    _shared/                 cors, auth guard, json helpers, R2 signing, email sending
    email-2fa/  admin-users/  media/  publish/
packages/supabase/           @brickbot/supabase: browser client, cookie session, generated DB types
scripts/                     local helpers (bootstrap-admin, dev-user)
```

## 2. Environments

| | Supabase API | Apps |
|---|---|---|
| Local | `supabase start` → `http://127.0.0.1:54321`, Studio `:54323`, Mailpit `:54324` | cms `http://127.0.0.1:5173`, auth `http://127.0.0.1:5174` |
| Production | `SUPABASE_URL` | `cms.brickbot.ro`, `auth.brickbot.ro` |

- Vite configs map `SUPABASE_DEV_URL` / `SUPABASE_DEV_ANON_KEY` over `SUPABASE_URL` / `SUPABASE_ANON_KEY` in `vite dev`
  when they are set, so local dev talks to the local stack. The local anon key is the CLI's public demo key, not a secret.
- `CMS_PREVIEW=true` / `AUTH_PREVIEW=true` keep the in-memory preview implementations. Live code is used when they are off.
- Never print, log or commit a `[SECRET]` value. The service role key exists only in Edge Function secrets and in local
  scripts run by the owner.

## 3. Identity, sessions and permissions

- **Accounts are emails only.** No names, avatars or profiles anywhere.
- `public.members` mirrors `auth.users` (trigger on `auth.users`): `user_id`, `email`, `invited_at`, `invited_by`,
  `last_sign_in_at`, `deactivated_at`. Status: `deactivated` if `deactivated_at`, else `invited` if never signed in,
  else `active`.
- `public.permissions` (catalog: `id`, `label`, `description`, `sort`) and `public.user_permissions`
  (`user_id`, `permission`, `granted_at`, `granted_by`). Initial ids: `cms.website`, `cms.links`, `admin`; `cms.donate` (donation site, migration `20261222110000_cms_donate_permission.sql`, granted to every `cms.website` holder when it was added); `stock` (parts inventory, see "Stock" in §8) was added later. `permissions.default_on` (boolean, default false) marks a permission every member holds from the start; today only `stock`. Migration `20261130150000_default_permissions.sql` granted it to all existing members, and the trigger `trg_default_permissions` (`grant_default_permissions()`, security definer) on `members` inserts every `default_on` permission for each new member (`granted_by` null). It stays an ordinary `user_permissions` row, so an admin revokes it in the CMS Permissions page and RLS is unchanged. `set_permissions` replaces the whole set, so the CMS invite panel pre-ticks the `default_on` permissions.
- **Custom access token hook** `public.custom_access_token_hook(event jsonb)` adds a top-level `permissions` claim
  (text array) to every JWT. It is for UI gating only.
- **RLS never trusts the JWT's permissions claim.** It calls these `security definer` helpers, which read the tables, so
  a revoked permission or a deactivation takes effect immediately:
  - `public.is_member()`: the caller is a member, not deactivated, **and their current session passed the email second
    factor** (a row in `public.verified_sessions` for `auth.jwt()->>'session_id'`).
  - `public.has_permission(p text)`: `is_member()` and holds `p`.
  - `public.has_any_cms()`: holds `cms.website`, `cms.links` or `cms.donate`.
- **Email second factor (CLAUDE.md §6).** After a password sign-in the session exists but `is_member()` is false until
  the `email-2fa` function verifies it: either a valid trusted-device token (30 days) or a correct 6-digit code. Sessions
  created from an invite or recovery link (the inbox is proven) are verified on `start` without a code. Tables
  `public.verified_sessions`, `public.trusted_devices`, `public.email_codes` have RLS on and **no policies** (service role
  only); codes and device tokens are stored as SHA-256 hashes.
- `public.my_session()` (rpc, any signed-in user): `{ email, permissions, verified }` for the caller. Apps use it for
  gating instead of decoding the JWT.
- Deactivation: ban in Auth, set `deactivated_at`, delete the user's `verified_sessions` and `trusted_devices`. Never
  delete the user (authorship history stays).
- **Single sign-on:** `@brickbot/supabase` stores the session in cookies. On `*.brickbot.ro` the cookie domain is
  `.brickbot.ro` (decided at runtime from `location.hostname`); on `127.0.0.1` it is host-only, which is still shared
  across ports. The CMS sends visitors without a verified session to `${AUTH_URL}?redirect=<url>`.

## 4. Content tables (conventions)

- Every table lives in `public`, has **RLS enabled**, and gets policies. No table is left open.
- Website content: all four actions need `has_permission('cms.website')`. Linktree and short URLs: `cms.links`. Donation site (`donate` publish target): `cms.donate`.
  Shared reference reads (e.g. seasons for pickers, social links) may allow any `has_any_cms()`.
- **Public read for the static sites** (`20261130100000_public_read.sql`): `anon` may `select` the website and linktree content tables, through **column-level grants** that leave out `created_by`, `updated_by`, the generated `label` columns and `sponsors.tier_id` (tiers are internal), and `created_at`/`updated_at` everywhere except `blog_posts.updated_at` (sitemap lastmod). Policies `to anon using (true)`, except `blog_posts`: only `status = 'published'`, or `scheduled` with `publish_at <= now()`. `media` is readable for `key, kind, width, height, widths, poster` only. `anon` has nothing on members, permissions, audit/activity, publish tables, `season_summaries` or any function, and cannot write. The sites read it with the anon key at build time through `packages/content` (`@brickbot/content`, see its README); `select('*')` fails for `anon`, so queries list columns (`src/schemas.ts`). **A new column on a content table is not public until the grant is extended in a migration** (and `schemas.ts` `columns` updated).
- Bilingual text is `jsonb` `{ "en": "...", "ro": "..." }`. The linktree is English only (plain text).
- Columns for anything filtered, sorted or unique (`slug`, `season_id`, `status`, `sort`); `jsonb` for nested lists that
  are always edited as a whole.
- Every content table has `created_at`, `created_by`, `updated_at`, `updated_by` (uuid → `members.user_id`), set by
  trigger, and is registered with `select public.enable_content('public.<table>')`, which attaches the stamp trigger and
  the audit trigger.
- Media references store the **CDN key** (CLAUDE.md §11), never a full URL.

## 5. Audit log and activity

- `public.audit_log`: `id`, `at`, `actor_id`, `actor_email`, `table_name`, `row_id`, `action` (`insert|update|delete`),
  `item` (readable name), `before`, `after` (`jsonb`). Written only by the `public.audit_row()` trigger. Select:
  `has_permission('admin')`. Nobody can update or delete rows.
- `item` is the first non-empty of: `title.en`, `title`, `name.en`, `name`, `label.en`, `label`, `slug`, `email`, `key`,
  the row id.
- `public.activity`: the home feed's "Lately on the team". Rows are written by the CMS after each successful mutation
  (`action`, `target_label`, `detail`, `module`, `href`); `actor_id` defaults to `auth.uid()` and a policy forces it to
  equal `auth.uid()`; `actor_email` is filled by trigger. Insert/select: `has_any_cms() or has_permission('admin')`.
  The audit log stays the authoritative record; activity is the readable summary.
- `via_ai` (text) on `audit_log`, `activity` and `stock_events`: the AI assistant that made the change on the member's account
  (`Claude`, `ChatGPT`, `Gemini`, `Grok`, or `AI` when it can't be told); null for a person. The trigger `trg_via_ai` sets it on every
  insert from the token and `ai_name()`, so a client can't choose it; the member's email stays beside it.

## 6. Media

- `public.media`: `key` (pk, base key for CMS rasters), `kind`, `folder`, `size`, `width`, `height`, `widths int[]`,
  `poster`, `uploaded_by`, `uploaded_at`. Select/insert: `has_any_cms()`. Delete: only through the `media` function
  (which also deletes the R2 objects).
- Upload flow: the browser prepares objects (`apps/cms/src/lib/data/media-upload.ts`), asks the `media` function for
  presigned PUT URLs (it checks `has_any_cms()` and that every key is under an allowed §11 folder and well formed),
  PUTs each object straight to R2, then inserts the `media` row.
- Files uploaded by hand before the CMS existed are seeded as `media` rows with no `widths`.

## 7. Edge Functions

All functions: CORS for the app origins (`CMS_URL`, `AUTH_URL`, and `http://127.0.0.1:5173|5174` locally), JSON in and
out, the caller's JWT from `Authorization`, and errors as `{ error: { code, message } }` with a message safe to show.

| Function | Who | Actions |
|---|---|---|
| `email-2fa` | any signed-in user | `start {deviceToken?}` → `{status: 'verified' \| 'code-sent'}`; `send` (resend, rate limited); `verify {code}` → `{deviceToken, expiresAt}` |
| `admin-users` | `admin` | `list`, `invite {email, permissions}`, `resend {userId}`, `deactivate {userId}`, `reactivate {userId}`, `setPermissions {userId, permissions}` |
| `media` | any `cms.*` | `sign {objects: [{key, contentType, size}]}` → presigned PUT URLs; `delete {key}` (not for AI assistants) |
| `publish` | `start`: a member with the permission of each target; `complete`: a build (shared secret, no JWT) | `start {targets}`, `complete {target, ok}`. See "Publishing" below |
| `invite-link` | anyone (public, `verify_jwt = false`; the link token is the credential) | `open {code}` → `{tokenHash}`, once per member; 410 `link-used`. See "Invites" below |
| `contact` | anyone (public, `verify_jwt = false`) | POST `{name, email, department, subject, message, token}` → `{ok: true}`. See "Contact form" below |
| `donate` | anyone (public, `verify_jwt = false`) | POST `{amount_cents, item_id?, locale}` → `{url}` (Stripe Checkout). See "Donations" in §8 |
| `stripe-webhook` | Stripe (signature, `verify_jwt = false`) | records paid Checkout Sessions as `donations`. See "Donations" in §8 |

Secrets (Supabase → Edge Functions → Secrets): `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_S3_ENDPOINT`,
`R2_BUCKET_NAME`, `RESEND_API_KEY`, `AUTH_URL`, `CMS_URL`, `DEPLOY_HOOK_WEBSITE`, `DEPLOY_HOOK_LINKS`, `DEPLOY_HOOK_DONATE`, `PUBLISH_CALLBACK_SECRET`, `EMAIL_FROM`.
The `contact` function (below) also needs `TURNSTILE_SECRET_KEY`, `CONTACT_FROM_EMAIL`, `CONTACT_TO_EMAIL` and optionally `SITE_URL` / `CONTACT_ORIGINS`.
Locally `EMAIL_MODE=log` prints codes to the function log instead of sending.

### Contact form (`contact`)

The website's contact form (CLAUDE.md §3.9) posts JSON from the browser; the function stores nothing. In order it:
1. Allows only the website's origins and answers anything else (including requests with no `Origin`) with 403. The allowlist is
   `https://brickbot.ro`, `https://dev.brickbot.ro`, `http://localhost:4321`, `http://127.0.0.1:4321`, the origin of `SITE_URL`, and
   the comma-separated `CONTACT_ORIGINS` secret (optional). CORS headers are sent only for those.
2. Rejects bodies over 20 KB (413) and validates strictly (400): name ≤ 120, email ≤ 200 and well formed, subject ≤ 160, message ≤ 5000,
   `department` one of `general | pr | design | engineering | programming | sponsorships`. CR/LF are stripped from name, subject and email.
3. Verifies the Turnstile token (`token`, or the widget's `cf-turnstile-response`) with `TURNSTILE_SECRET_KEY` and the caller's IP
   (`cf-connecting-ip`, else the first `x-forwarded-for`). Fails closed with 403 when the secret or token is missing or the check fails.
4. Sends one email through Resend (`RESEND_API_KEY`): from `CONTACT_FROM_EMAIL`, to `CONTACT_TO_EMAIL` (default `contact@brickbot.ro`),
   CC the department (General: none; PR: `pr@`; Design: `design@`; Engineering: `engineering@`; Programming:
   `programming@`; Sponsorships: `sponsorships@brickbot.ro`), `reply_to` the sender, subject `[Website · {Department}] {subject}`,
   text and HTML bodies (every user value HTML-escaped). A Resend failure is 502.

Secrets: `TURNSTILE_SECRET_KEY`, `RESEND_API_KEY`, `CONTACT_FROM_EMAIL`, optional `CONTACT_TO_EMAIL`, `SITE_URL`, `CONTACT_ORIGINS`.
Errors never include secrets or Resend's response. Logic lives in `_shared/contact.ts` (tests: `_shared/contact_test.ts`). To locally try it
with Cloudflare's test secret `1x0000000000000000000000000000000AA` use the token `XXXX.DUMMY.TOKEN.XXXX` and an `Origin: http://localhost:4321` header.

---

## 8. Tables *(filled by the database agents)*

### Core (`supabase/migrations/20261127210000_core.sql`)

RLS is on for every table; the API roles start with no privileges and get back only what a policy uses.

| Table | Purpose | Access |
|---|---|---|
| `members` | Mirror of `auth.users` (`user_id`, `email`, `invited_at`, `invited_by`, `last_sign_in_at`, `deactivated_at`), filled by a trigger on `auth.users`. `email` is set once, at invite/creation, and never follows a later change of the Auth email (only `last_sign_in_at` syncs); it is the address second-factor codes go to | select: `has_any_cms()` or `admin`; writes: service role |
| `permissions` | Catalog (`id`, `label`, `description`, `sort`), seeded with `cms.website`, `cms.links`, `cms.donate`, `admin` | select: any verified member |
| `user_permissions` | `(user_id, permission)` grants with `granted_at/by` | select: own rows, or all for `admin` (plus `supabase_auth_admin` for the hook); writes: service role |
| `verified_sessions` | Sessions that passed the email second factor (`session_id` → `auth.sessions`, cascade) | service role only |
| `trusted_devices` | Hashed 30-day device tokens | service role only |
| `email_codes` | Hashed 6-digit codes with `expires_at`, `attempts`, `consumed_at` | service role only |
| `invite_links` | Hashed invite link tokens (`token_hash`, `user_id`, `created_at`); no expiry, deleted when one is opened (see "Invites") | service role only |
| `audit_log` | Append-only change record (§5). A trigger rejects update/delete even for the owner | select: `admin`; written by `audit_row()` |
| `activity` | "Lately on the team" feed (§5) | select/insert: `has_any_cms()` or `admin`; insert forced to `actor_id = auth.uid()` |
| `media` | One row per CDN file (§6); inserts must have `uploaded_by = auth.uid()` | select/insert: `has_any_cms()`; delete: service role |
| `publish_runs` | `id`, `targets text[]`, `state` building/live/failed, `started_at`, `finished_at`, `started_by`, `duration_sec` | select: `has_any_cms()`; writes: service role (publish function) |
| `publish_tables` | Registry of which content tables feed which site (`table_name`, `target`) | service role only |

### Functions defined by the core migration

| Function | Notes |
|---|---|
| `is_member()`, `has_permission(p)`, `has_any_cms()` | Policy helpers (§3). `security definer`, read tables only |
| `is_ai()` | True for a token issued to an AI assistant (it carries a signed `client_id`). See "AI assistants" |
| `ai_name()` | Which assistant a token belongs to. Used by the `via_ai` trigger only |
| `approve_ai()`, `ai_session()` | rpcs behind connecting an assistant. See "AI assistants" |
| `my_session()` | rpc `{ email, permissions, verified }`; permissions are `[]` until the session is verified |
| `custom_access_token_hook(event)` | Adds the `permissions` claim. Executable by `supabase_auth_admin` only |
| `set_permissions(user, perms[], actor)` | Service role only. Replaces a member's permissions atomically; `actor` is recorded in the audit log |
| `audit_row()` | Generic audit trigger. Trigger arguments name columns whose sole change is not logged. Actor is `auth.uid()`, else the `app.actor_id` setting (set by `set_permissions`) |
| `stamp_edited()` | Sets `created_*` / `updated_*`; columns a table lacks are ignored |
| `enable_content(tbl, publish_target default null)` | Service/migration only. Enables RLS, attaches `trg_stamp_edited` and `trg_audit`, and registers the table for `'website'` or `'links'` |
| `publish_status()` | rpc returning the `PublishStatus` shape. Needs `has_any_cms()` |

### How a content migration plugs in

```sql
create table public.blog_posts ( ... created_at timestamptz, created_by uuid references public.members (user_id),
                                 updated_at timestamptz, updated_by uuid references public.members (user_id) );
select public.enable_content('public.blog_posts', 'website');   -- 'links' for linktree and short URLs
create policy ... using (public.has_permission('cms.website'));
```

- A table feeding both sites is registered twice: `select public.enable_content('public.site_settings', 'website'); insert into public.publish_tables values ('site_settings', 'links');`.
- `publish_status().waiting` counts audit rows of registered tables newer than the start of the last live run of each target. Tables that are not registered (activity, media, members, permissions) never count.
- `public.media` is audited (migration `20261129120000_media_audit`): uploads under the uploader; deletes go through `media_delete(key, actor)` (service role only), called by the `media` function so the row names the member, not the service role.
- A run left in `building` for more than 15 minutes is reported as `failed`.
- `audit_log.item` for a table with `user_id` and no name column is the member's email (so permission rows read as emails).

### Content (`supabase/migrations/20261127220000_content.sql`)

Every table below has the four `created_at/created_by/updated_at/updated_by` columns (stamped by trigger; `*_by` → `members.user_id`), the audit trigger, RLS, and is registered for the publish target shown. Policy shorthand: **W** = all actions need `has_permission('cms.website')`, **L** = `cms.links`, **+read** = also readable by `has_any_cms()`. `anon` gets read-only, column-limited access to every table below (§4, `public_read.sql`; blog posts only when live). Seed: `supabase/seed.sql`, the starting content for local development (maintained by hand; the database is the source of truth).

| Table | Summary | Backs (module / type) | Permission | Publish |
|---|---|---|---|---|
| `seasons` | One row per season; `id` is the §11 slug; partial unique index = at most one `current`; generated `start_year` | seasons / `SeasonRecord` | W +read | website |
| `season_event_overrides` | Custom rank/result on an imported event; pk `(season_id, code)` | seasons / `EventOverride` | W | website |
| `season_events` | Extra events not on FTC Events (`Season.extraEvents`) | seasons / `ExtraEvent` | W | website |
| `awards` | Awards of every season (bilingual) | seasons / `Award` | W | website |
| `projects` | Projects = BrickLog project tags; `id` = slug at creation, unique `slug`, `sort` | projects / `Project` | W | website |
| `blog_topics` | Topic list (`id` = slug at creation), `sort` | blog / `Topic` | W | website |
| `blog_posts` | Posts (Tiptap JSON per language), one optional `season_id`, `topics[]`/`projects[]` checked by trigger, status rules | blog / `Post` | W | website |
| `timeline_milestones` | Our Story timeline | team / `Milestone` | W | website |
| `team_page` | Single row: mission, drive, values, students do, team photo | team / `Mission` | W | website |
| `impact_numbers` | The four fixed numbers (`years`, `awards`, `reached`, `events`) | team / `Impact.numbers` | W | website |
| `join_page` | Single row: requirements | team / `JoinPage.requirements` | W | website |
| `departments` | Join page departments, `sort` | team / `Department` | W | website |
| `gallery_items` | Photos, clips, YouTube embeds | gallery / `GalleryItem` | W | website |
| `sponsor_tiers` | Tiers (`name` bilingual, EUR `amount`, cumulative `benefits` count, `sort`); a tier with sponsors cannot be deleted | support / `TierDef` | W | website |
| `sponsor_benefits` | The ordered benefit list | support / `Benefit` | W | website |
| `sponsors` | Sponsors of a season; `tier_id` internal only. `sponsor_order()` (rpc, security definer, anon) gives the ids by package amount, then name, without the packages | support / `Sponsor` | W | website |
| `support_docs` | Single row: sample contract key, "how contracts work" | support / `SupportDocs` | W | website |
| `sponsor_decks` | Sponsor deck PDF per season | support / `SponsorDeck` | W | website |
| `home_hero` | Single row: tagline, intro, hero media | home-faq / `Hero` | W | website |
| `faq_items` | FAQ, `sort` | home-faq / `Faq` | W | website |
| `form230_callout` | Single row: callout window, text, link | home-faq / `Form230` | W | website |
| `press_kit` | Single row: marks, photos, descriptions, contact email | press / `PressKit` | W | website |
| `press_stories` | Press coverage, one row per story: bilingual `title`, `photo` (CDN key), `featured`, `articles` (`[{outlet, date, headline, url}]`, at least one). Added by `20261231100000_press_stories.sql` with the stories found up to 2026-12-31 | coverage / `Story` | W | website |
| `site_settings` | Single row: email, address, maps, association; `natie_bar` (CDN key of the footer's Nație prin Educație logo bar, nullable: no bar), `donate_photo` (CDN key of the donation pop-up's photo) | settings / `SiteSettings` | W | website |
| `social_links` | One row per network, `sort` = icon order; shared by both sites | settings + linktree / `SocialLink` | W +read (reorder through `reorder_socials`) | website + links |
| `link_cards` | Linktree cards, `sort`; highlighted cards also use `image` (CDN key), `image_position` (`"50% 35%"` object-position) and `note` (<= 80 chars) | linktree / `LinkCard` | L | links |
| `short_urls` | `brickbot.ro/<slug>` redirects; `slug` is the pk | short-urls / `ShortUrl` | L | links + website (`_redirects`) |

Single-row tables have `id int primary key default 1 check (id = 1)`: read with `.eq('id', 1).single()`, save with `upsert({ id: 1, … })`. Their generated `label` column ("Home hero", …) only makes audit rows readable; the CMS ignores it. `season_summaries` (view, caller's rights) is `listSeasons()`: `SeasonSummary`, newest first. Functions: `set_current_season(p_id)` (`setCurrent`), `reorder_socials(p_order text[])` (`reorderSocials`; any CMS member, because Linktree owns the order of icons that Site settings owns; its UPDATE carries a `WHERE` because PostgREST runs with pg-safeupdate, see `20261128000000_fix_reorder_socials.sql`).

Rules enforced by the database (surface the error message): kebab-case slugs on every slug/id; short URL slugs cannot be `en`, `ro`, a page route in either language, `sitemap`, `sitemap-index`, `robots`, `404`, `preview` (constraint `short_urls_slug_not_reserved`, same list as `apps/cms/src/modules/short-urls/reserved.ts`; the legacy `donate`/`doneaza`/`projects` are in it); http(s) targets; at most one current season (`23505`); a `scheduled`/`published` post needs title and excerpt in both languages (`23514`) and a `publish_at`/`published_at`; a post's topic/project ids must exist (`23503`) and deleting a topic or project removes it from every post; a post has one `season_id`. The "at least one topic to publish" rule stays in the CMS (so deleting a topic never fails on a published post).

**Type mapping** (TS camelCase ↔ column). Everywhere: `editedBy`/`editedAt` ↔ `updated_by` (email via the `members` embed) / `updated_at`; `createdBy`/`createdAt` ↔ `created_by`/`created_at`; `null` ↔ `null`; `Bilingual` ↔ jsonb `{en, ro}`. A record made of several rows (`TierPlan`, `SupportDocs`, `Impact`, socials) takes the latest `updated_at` of its rows as `Edited`. Fetch editors with `select('*, editor:members!updated_by(email)')` (members is readable by any CMS member).

- **blog**: `Post.id` ↔ `id`, `slug`, `title`, `excerpt`, `body` ↔ `body` (`{en: RichDoc, ro: RichDoc}`), `cover`, `topics`, `projects`, `season` ↔ `season_id`, `status`, `publishAt` ↔ `publish_at`, `publishedAt` ↔ `published_at`, `postDate` ↔ `post_date` (nullable `date`, set by the editor to back-date a post; the displayed and sorted date everywhere is `post_date ?? published_at ?? publish_at`, mapped in `packages/content`), `seo` ↔ `seo` (`{title, description}`). `Topic`: `id`, `slug`, `name`, `order` ↔ `sort`. `reorderTopics` = update `sort` by index.
- **seasons**: `SeasonRecord`: `id`, `game`, `years`, `ftc`, `current`, `gameLogo` ↔ `game_logo`, `teamPhoto` ↔ `team_photo`, `robot`, `onshape`, `portfolioPdf` ↔ `portfolio_pdf`, `portfolioCover` ↔ `portfolio_cover`. `EventOverride`: `season` ↔ `season_id`, `code`, `rank`, `result`, `note`. `ExtraEvent`: `id`, `season` ↔ `season_id`, `name`, `date`, `place`, `placeUrl` ↔ `place_url`, `result`. `Award`: `id`, `season` ↔ `season_id`, `name`, `event`, `eventCode` ↔ `event_code`, `extraId` ↔ `extra_id` (uuid of a `season_events` row), `type`. Imported events are not stored (FTC Events at build time). The seed's years use a plain en dash (the website's word joiners are display-only).
- **team**: `Milestone`: `id`, `when` ↔ `occurred_on` (`when` is an SQL keyword), `title`, `text`, `image`. `Mission`: `mission`, `drive`, `values` (jsonb `[{name, line}]`), `studentsDo` ↔ `students_do`, `teamPhoto` ↔ `team_photo`. `Impact.numbers` ↔ rows of `impact_numbers` ordered by `sort` (`id`, `value`, `suffix`, `label`). `JoinPage.requirements` ↔ `join_page.requirements`; `JoinPage.departments` ↔ `departments` (`id`, `name`, `description`, `photos` jsonb `[{file, alt}]`, order by `sort`); saving the page replaces the department rows.
- **gallery**: `id`, `kind`, `key`, `youtubeId` ↔ `youtube_id`, `width`, `height`, `season` ↔ `season_id`, `date` (`date`; `null` ↔ `null`, the seed uses the first of the month), `featured`, `alt`, `caption`.
- **projects**: `id`, `slug`, `name`, `summary`, `logo`, `icon` (nullable; the website menu's image, falls back to `logo`), `external`, `stats` (jsonb `[{value, label}]`, at most 4), `body` (jsonb `{en: string[], ro: string[]}`), `facts`, `photos`, `partners` (jsonb arrays as the TS types), `order` ↔ `sort`.
- **support**: `Sponsor`: `id`, `name`, `logo`, `website` (`''` when none), `season` ↔ `season_id`, `tier` ↔ `tier_id`. `TierPlan.tiers` ↔ `sponsor_tiers` (`id`, `name`, `amount`, `benefits`, order by `sort`); `TierPlan.benefits` ↔ `sponsor_benefits` (`text` ↔ `Benefit.text`, order by `sort`); `listTiers()` = tiers with `name.en`. `SupportDocs.decks` ↔ `sponsor_decks` (`season` ↔ `season_id`, `file`); `contract`, `contractText` ↔ `contract_text`. `numeric` columns come back as numbers.
- **home-faq**: `Hero`: `tagline`, `intro`, `mediaType` ↔ `media_type`, `media`, `poster`. `Faq`: `id`, `question`, `answer`, `order` ↔ `sort`. `Form230`: `start` ↔ `starts_on`, `end` ↔ `ends_on`, `text`, `link`. The seed dates the window for 2027 (start of year to 25 May); the owner rolls it forward each year.
- **press**: `PressKit`: `marks` (jsonb, exactly `PressMarks`), `photos` (jsonb `[{id, kind, file, alt}]`), `shortDescription` ↔ `short_description`, `longDescription` ↔ `long_description`, `contactEmail` ↔ `contact_email`.
- **settings**: `SiteSettings`: `email`, `address`, `mapsEmbed` ↔ `maps_embed`, `mapsLink` ↔ `maps_link`, `association` ↔ `{name: association_name, cif, bank, branch, iban (EUR, English pages), ibanRon ↔ iban_ron (RON, Romanian pages, nullable)}` (flat columns), `socials` ↔ `social_links` (`network`, `url`; order by `sort`; saving replaces the rows).
- **linktree**: `LinkCard`: `id`, `title`, `display` ↔ `display_url` (`''` ↔ `''`), `href` ↔ `url`, `icon`, `highlighted`, `image`, `position` ↔ `image_position` (`''` ↔ `null`), `note` (`''` ↔ `null`), `start` ↔ `starts_on`, `end` ↔ `ends_on` (`''` ↔ `null`), list order ↔ `sort`. Image, position and note matter only while `highlighted` (the CMS keeps them in the row when it is switched off). Saving the page replaces the card rows.
- **short-urls**: `ShortUrl`: `slug`, `to` ↔ `url`. Renaming = update `slug` (primary key).
- **audit labels** (`apps/cms/src/modules/audit/data/labels.ts`): table names are the ones above; add `season_event_overrides`, `blog_topics`, `timeline_milestones`, `departments`, `sponsor_tiers`, `sponsor_benefits`, `sponsor_decks`, `team_page`, `join_page`, `impact_numbers`, `support_docs`, `home_hero`, `form230_callout`, `press_kit`, `social_links` (`press_assets` is `press_kit`, `site_settings`/`faq_items`/`short_urls`/`link_cards`/`projects`/`gallery_items`/`sponsors`/`seasons`/`blog_posts` already match; the awards table is `awards`). Audit field names are the column names above (`starts_on`, `ends_on`, `display_url`, `url`, `cif`, `iban`, `address` already have labels).

### Stock (`supabase/migrations/20261130130000_stock.sql`, reshaped by `20261130140000_stock_shelf.sql`)

The parts inventory behind stock.brickbot.ro (`apps/stock`). One permission, **`stock`** ("Parts inventory"), seeded in `permissions` and **on by default** for every member (`default_on`, see §3); admins revoke it in the CMS Permissions page. Every member holding it can see and change everything. The tables are **not** registered for publishing (no `publish_tables` rows, nothing feeds a public site).

| Table | Summary |
|---|---|
| `stock_types` | `id`, `name` (unique, case-insensitive). Seed: Motor, Servo, Rev Control, Misc |
| `stock_parts` | `id`, `name`, `type_id` → `stock_types` (set null on delete), `location` (the part's one **shelf**, trimmed, blank = null; shown in the UI as Shelf). Identity = `(lower(name), type_id)`, unique, nulls not distinct. The shelf is not part of the identity |
| `stock_batches` | Shipments (one per CSV import): `id` uuid, `label`, `item_count`, stamps |
| `stock_lots` | Pieces of one part in one `status` (`stock_status`: `available`, `in_use`, `broken`, `in_shipment`), `quantity > 0`, optional `batch_id`. Unique `(part_id, status, batch_id)` nulls not distinct; a lot that would reach 0 is deleted. Cascade-deleted with its part. The migration `…140000` backfilled each part's shelf from its largest lot (ties: available first), summed lots that differed only by location, and dropped `stock_lots.location` |
| `stock_buckets` (view) | The list the UI reads: one row per part with `id`, `name`, `type_id`, `type_name`, `location` (the shelf), `updated_at` (latest of the part and its lots), `buckets` jsonb `[{status, quantity}]`: **always all four statuses, in enum order, zeros included**, summed across shipments, and `total`. `security_invoker`, so the `stock` policies apply |
| `stock_events` | The in-app history, append-only (a trigger rejects update/delete even for the owner; only deleting a part may null `part_id`). `at`, `actor_id`, `actor_email` (filled by trigger), `verb`, `part_id`, `part_name` (snapshot), `quantity`, `from_status`/`to_status`, `from_location`/`to_location`, `batch_id` (no FK, outlives the batch), `detail` jsonb. Indexes `(at desc)`, `(part_id, at desc)` |

- **Access:** RLS on, select only, `has_permission('stock')`. `authenticated` has `select` and nothing else; **all writes go through the functions below** (`security definer`, `has_permission('stock')` or `42501 not allowed`), so merges are atomic and every change is in `stock_events`. Clients read the list from the **`stock_buckets`** view; **a bucket (part, status) is the unit members see and edit, summed across lots and shipments; there are exactly four per part, so there is nothing to create** (lots and batch ids stay internal). `stock_parts`, `stock_types`, `stock_lots` stay selectable for other needs.
- **Audit:** `stock_types`, `stock_parts`, `stock_batches`, `stock_lots` carry `trg_stamp_edited` and `trg_audit`, so admins see changes in the CMS audit log (the item of a lot row is its id). The CMS audit labels can add these four table names.
- **Realtime:** all five tables are in the `supabase_realtime` publication (added only if the publication exists). RLS applies to the changes a client receives.
- **Errors** (PostgREST status in parentheses): `42501` not allowed (403), `22023` invalid input (400; includes `Row N: …` from the import and the unknown-type message listing valid types), `PT404` not found (404), `PT409` conflict or duplicate (409; also the "Someone else changed this part. Reload and try again." error).
- **Event verbs.** `added` / `merged` (pieces added to an existing lot, or a part merged into another: `detail.from_name`, `detail.reason`), `adjusted` (`quantity` is the signed change, `to_status` names the bucket, `detail {from, to}`), `moved` (from/to status, `detail.from_type`/`to_type`), `edited` (`detail.before`/`after`, each with `name`, `type`, `location`; a shelf change also fills `from_location`/`to_location`; `stock_add` logs one when it gives an existing shelf-less part its shelf), `added` carries the shelf it set in `to_location`. Events from before the shelf migration may hold a bucket's old place in `from_location`/`to_location` (History renders them as-is), `deleted` (`quantity` = pieces lost), `imported` (`batch_id`, `quantity` = pieces, `detail.created_parts`), `batch_status`, `batch_deleted`, `type_created`, `type_renamed` (`detail.from`, `detail.name`), `type_deleted` (`detail.name`).

| rpc | Arguments | Returns | Notes |
|---|---|---|---|
| `stock_add` | `p_name`, `p_type text` (null/blank = untyped), `p_quantity int >= 0`, `p_status` default `available`, `p_location` default null (the shelf) | `{ part_id, merged, created }` | Finds or creates the part, adds to the matching lot (`merged: true`) or creates it. `p_location` sets the shelf of a new part, and of an existing part only if it has none; it never creates a second part. Quantity 0 only creates the part. Unknown type: `22023` listing valid types |
| `stock_set_buckets` | `p_part_id`, `p_changes jsonb` | `{ part_id, changed, total }` | `[{ status, quantity, expected? }]`; `quantity` and `expected` are the **bucket totals** across shipments. `expected` = the total the editor started from; a mismatch aborts everything with `PT409`. The difference is a delta: increases go to the lot without a shipment (created if needed); decreases take from that lot first, then shipment lots, newest shipment first, deleting lots that reach 0. One `adjusted` event per changed bucket (signed delta, no `batch_id`) |
| `stock_move` | `p_part_id`, `p_from_status`, `p_quantity` (1..bucket total, all is fine), `p_to_status` (null keeps), `p_to_type` default null | `{ part_id, to_part_id }` | The old "split". Pieces are taken in the order above and each portion keeps its own shipment when it lands, so one move can create several lots. `p_to_type`: null keeps the type, `''` makes it untyped, a name moves the pieces to the same-named part under that type (created if needed, with the source's shelf; an existing one without a shelf takes it). One `moved` event. Empty bucket is `PT404`; the same status and type is `22023` |
| `stock_update_part` | `p_part_id`, `p_name`, `p_type` (blank = untyped), `p_location` (the shelf; blank = none) | `{ part_id, merged }` | Renames, retypes and/or changes the shelf (`edited` event). If another part already has that name and type, every lot merges into it and this part is deleted (`part_id` is the survivor; it keeps its shelf, or takes this part's, as typed, if it has none; same for `stock_delete_type` merges) |
| `stock_delete_part` | `p_part_id` | `{ part_id, pieces }` | Logged with the pieces lost |
| `stock_create_type` | `p_name` | `{ type_id, name }` | Duplicate (any case): `PT409` |
| `stock_rename_type` | `p_type_id`, `p_name` | `{ type_id, name }` | Migration `20261224100000_stock_rename_type.sql`. A case-only change is allowed; a name another type has is `PT409`. Logs `type_renamed` (`detail {from, name}`) |
| `stock_delete_type` | `p_type_id` | `{ type_id, untyped, merged }` | Parts lose their type; one that then collides with an untyped part of the same name merges into it |
| `stock_import` | `p_label`, `p_rows jsonb` | `{ batch_id, imported }` | `[{ name, quantity, tag?, status?, location? }]` (`location` = the shelf: sets it on new parts and on parts without one), parsed by the client (CSV header = row 1). Everything is validated first (`Row N: NAME is required`, `QTY must be a non-negative integer`, `unknown Status "x"`) so a bad file writes nothing. Missing tag = Misc, unknown tag is created, status is normalised (`In shipment`, `in-shipment` → `in_shipment`; default `available`). Same part and status inside one import merge; quantity 0 creates the part without a lot |
| `stock_batch_set_status` | `p_batch_id`, `p_status` | `{ batch_id, status, updated }` | Moves every lot of the shipment (merging on collision) |
| `stock_batch_delete` | `p_batch_id` | `{ batch_id, lots, pieces, parts }` | Deletes its lots and the shipment, plus the parts that import created and that are now empty (read from the `imported` event's `created_parts`) |
| `stock_shipments` | none | rows `id, label, created_at, created_by_email, item_count, total_pieces, first_part, statuses[]` | Newest first; mirrors the old `/api/import/batches`. A function (not a view) because the creator's email comes from `members`, which stock members cannot read |

Helpers prefixed `_stock_` are internal and not executable by API roles.

### Donations (`supabase/migrations/20261220100000_donate.sql`)

The season catalogue behind the donation site (`apps/donate`): what the team needs this season, with real prices, and how much of it is funded. Honest model: money goes into a season pool; items are bought top to bottom (highlighted items first, then by `sort`); anything given beyond an item's remaining need flows to the next open item.

| Table | Summary | Permission | Publish |
|---|---|---|---|
| `funding_categories` | `id`, `slug`, `name {en,ro}`, `sort` | `cms.donate` | `donate` |
| `funding_items` | `id`, `category_id` (restrict), `slug`, `name`, `description`, `image` (CDN key), `image_x` / `image_y` (focus point of the photo, 0-100 percent, default 50: the CSS object-position when the card crops it), `image_fit` `cover`/`contain` (`contain` shows the whole photo on a white tile), `kind` `unit`/`single`, `unit_price_cents` + `unit_label` + `quantity` (unit) or `price_cents` (single), `offline_cents` (Form 230, transfers, sponsors: entered in the CMS), `status` `open`/`bought`, `bought_on`, `highlight {en,ro}` (nullable: a short tag on the card; an item is highlighted iff set, both languages required; highlighted items sort first, `sort` orders within each group), `sort`, `published` | `cms.donate` | `donate` |
| `donations` | `stripe_session_id` (unique), `amount_cents`, `currency`, `item_id` (set null on item delete), `donor_name` (only when the donor typed one at checkout), `locale`, `created_at` | select: `cms.donate`; written by the webhook only | none |

Check constraints enforce the unit/single fields (unit: price, quantity > 0 and label, no `price_cents`; single: `price_cents` > 0 and none of the unit fields). Goal of an item = `unit_price_cents * quantity` or `price_cents`.

**Public read.** `anon` reads `funding_categories` (`id, slug, name, sort`) and published `funding_items` (everything except `offline_cents` and audit columns), at build time through `packages/content`. `donations` has no anon or authenticated-other read: it can hold names. Visitors see totals only through `funding_progress()`.

**`funding_progress()`** (rpc, security definer, anon + authenticated) returns `{ season_goal_cents, raised_cents, donors, items_total, items_paid, items: [{id, raised_cents, funded}] (highlighted first, then sort, id), recent: [{name, amount_cents, item_id, created_at}] }` (the 8 newest donations that have a name). Allocation, in SQL:
1. Each published item takes its own money first: `offline_cents` plus donations earmarked to it, capped at its goal.
2. The pool is everything else: earmark excess, offline excess, un-earmarked donations, and donations earmarked to an unpublished or deleted item.
3. The pool fills the remaining need of open published items in `(highlight is null, sort, id)` order.
4. A `bought` item counts as fully funded (`raised_cents` = goal); its own money is still capped at the goal, so it never drains the pool.
`raised_cents` is total donations plus the `offline_cents` of published items (it can exceed the goal). The pgTAP test is `supabase/tests/funding_progress.test.sql` (`supabase test db`).

**Publishing.** `donate` is a third publish target (`publish_runs.targets`, `publish_tables.target`, `publish_status().waiting.donate`, `DEPLOY_HOOK_DONATE`, permission `cms.donate`). Progress is live (a client call), so a donation never needs a rebuild; only catalogue edits do.

**Functions.**
- `donate` (public, `verify_jwt = false`): POST `{ amount_cents, item_id?, locale }` -> `{ url }`. Origin must be `DONATE_URL` or `http://127.0.0.1:4323`. Integer 200..1,000,000 cents; an `item_id` must be a published open item. Calls Stripe Checkout with plain `fetch` (`mode=payment`, `submit_type=donate`, EUR, one line item, an optional `public_name` custom field: blank means anonymous). Stripe errors are logged by status only, never returned.
  The website's pop-up sends `{ embedded: true, amount, email, locale, token }` instead (`amount` in minor units; `ro` pays in RON 10–50,000, `en` in EUR 2–10,000) and gets `{ client_secret }` of a card PaymentIntent (`metadata.source = website`, `receipt_email`). `token` is a Turnstile token, checked first (`_shared/turnstile.ts`, 403 `turnstile-failed`), so the endpoint can't be scripted to try stolen cards. Its origins are the contact form's (`contactOrigins`). Apple Pay and Google Pay need each website domain registered in Stripe (Payment method domains), in test and live mode.
- `stripe-webhook` (public, `verify_jwt = false`): verifies `Stripe-Signature` (HMAC-SHA256 over `t.rawBody`, constant-time, 5-minute tolerance), then on `checkout.session.completed` / `checkout.session.async_payment_succeeded` with `payment_status = paid` upserts into `donations` (ignoring duplicates, so retries are idempotent). If the earmarked item was deleted meanwhile the donation is kept un-earmarked. `payment_intent.succeeded` is recorded only with `metadata.source = website` (Checkout payments raise it too), with the `pi_…` id in `stripe_session_id`; RON is converted to euro cents at the stored `fx_rates` rate, because `funding_progress()` adds up euro cents. `charge.refunded` takes the money back out: a full refund deletes the donation, a partial one lowers it (a Checkout donation is found through Stripe's session list, so this needs `STRIPE_SECRET_KEY`). Lost card disputes are not handled. Other events get 200 and are ignored; a database failure returns 500 so Stripe retries.
Helpers and tests: `_shared/stripe.ts`, `_shared/stripe_test.ts` (`deno test supabase/functions/_shared`).

**Secrets** (Supabase function secrets): `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `DONATE_URL`, `DEPLOY_HOOK_DONATE`, and `TURNSTILE_SECRET_KEY` (shared with `contact`). Never in browser code.

## 9. Functions reference *(filled by the functions agent)*

Call as `POST ${SUPABASE_URL}/functions/v1/<name>` with `Authorization: Bearer <access token>`, `apikey: <anon key>` and a JSON
body `{ "action": "...", ...args }`. Success is the JSON result below. Failure is `{ "error": { "code", "message", "retryAfter"? } }`
with the HTTP status shown; `message` is plain and safe to show. A missing or invalid JWT is answered by the gateway itself
(401, shape `{ code, message }`, no `error` wrapper): treat any 401 as "sign in again".
Code: `supabase/functions/_shared/` (`http.ts` CORS + errors, `guard.ts` caller checks, `crypto.ts`, `email.ts`, `keys.ts`, `r2.ts`).
All three functions have `verify_jwt = true`; the guard then re-checks the user and the permission in the database
(`has_permission('admin')` / `has_any_cms()`, which also require a **verified** session).

### `email-2fa` (any signed-in user, verified or not)

| Action | Request | Response | Errors |
|---|---|---|---|
| `start` | `{ deviceToken? }` | `{ status: 'verified' }` or `{ status: 'code-sent' }` | 429 `rate-limited` (hourly cap), 403 `deactivated`, 502 `send-failed` |
| `send` | `{}` | `{ status: 'code-sent' }` (or `'verified'` if already verified) | 429 `rate-limited` with `retryAfter` seconds, 502 `send-failed` |
| `verify` | `{ code: '123456' }` | `{ deviceToken, expiresAt }` (30 days; store `deviceToken` in the browser) | 400 `wrong-code`, 400 `code-expired`, 429 `rate-limited` |

- `start` order: already verified → `verified`; session `amr` shows an inbox proof (an invite or recovery link) → verified, method `link`;
  `deviceToken` matches an unexpired trusted device of this user → verified, method `trusted-device`; else a code is emailed to
  **`members.email`** (fixed at invite time), never to the JWT's or Auth's current email.
  Calling `start` again within 45 s of the last code does not send another (still `code-sent`).
- Codes: 6 digits, valid 10 minutes, only the newest counts, at most 5 attempts (the 5th wrong try already answers `code-expired`),
  at most 5 codes per user per hour, 45 s between codes (`RESEND_AFTER`). Stored as SHA-256 of `code:<userId>:<code>`; compared in
  constant time. Device tokens: 32 random bytes (base64url), stored as SHA-256 of `device:<token>`.
- A banned or deactivated member gets 401/403 on every action.
- **amr observed on the local stack:** password sign-in → `[{method:'password'}]`; a session from an invite link or a recovery link
  verified with `verifyOtp({ type, token_hash })` → `[{method:'otp'}]` (both). The function accepts `otp`, `magiclink`, `invite`, `recovery`.

### `admin-users` (`admin`)

`AdminUser` is exactly `apps/cms/src/modules/users/data/types.ts`: `{ id, email, permissions, status, lastSignInAt, addedAt }`.

| Action | Request | Response | Notable errors |
|---|---|---|---|
| `list` | `{}` | `AdminUser[]` (oldest first) | |
| `invite` | `{ email, permissions }` | `AdminUser` (status `invited`) | 409 `email-taken`, 400 unknown permission, 429/502 mail |
| `resend` | `{ userId }` | `AdminUser` | 409 `already-active` (signed in or confirmed), 409 `deactivated` |
| `deactivate` | `{ userId }` | `AdminUser` (status `deactivated`) | 409 `self`, 409 `last-admin` |
| `reactivate` | `{ userId }` | `AdminUser` | |
| `setPermissions` | `{ userId, permissions }` | `AdminUser` | 409 `self` (removing your own `admin`), 409 `last-admin`, 400 unknown id |

- `invite` creates the account with `auth.admin.generateLink({type: 'invite'})` (Auth sends nothing), then calls `admin_set_member`
  (sets `members.invited_by`) and `set_permissions`, and emails its own invite link. `resend` emails another link.
- **Invites** (owner, 2026-12-15: an invite expires only once it has been opened). Auth's own invite tokens expire after at
  most 24 hours, so the link in the email is ours: `${AUTH_URL}/invite?code=<token>`, a 256-bit random token whose SHA-256
  (`invite:` prefix) is stored in `public.invite_links` (service role only), with no time limit. Every link sent to a member
  keeps working until one is opened. The auth app posts the code to `invite-link`, which deletes that row first (so two
  opens can't both succeed), calls `generateLink({type: 'invite'})` for the member's email and returns its `hashed_token`;
  the app verifies it at once (`verifyOtp({type: 'invite', token_hash})`, session `amr` `otp`), and every other link of the
  member is deleted. If Auth refuses because the account is already set up, the links are deleted and 410 `link-used`
  is returned; any other failure puts the link back. Someone who opens the link and leaves without a password uses
  "Forgot password". The `/invite?token=<hash>` route still accepts Auth's own invite links (sent before this change, and
  by `scripts/bootstrap-admin.mjs`).
- Status: `members.last_sign_in_at` is set from Auth's `last_sign_in_at`, or `email_confirmed_at` when that is missing
  (trigger `on_auth_user_change`, migration `20261215100000_invite_links.sql`), so accepting an invite always makes a member
  active. The CMS Users list re-reads every 15 s while anyone is still invited.
- `deactivate`: `admin_set_member` sets `members.deactivated_at` (locks out immediately) and, in the same transaction, deletes the member's
  `auth.sessions` (refresh tokens and `verified_sessions` cascade), `trusted_devices` and `email_codes`; then the function bans in Auth
  (`876000h`). So an old refresh token stays dead even after `reactivate`, which lifts the ban and clears `deactivated_at`.
- Rows changed by the service role have no `auth.uid()`, so member changes go through `public.admin_set_member(user, deactivated_at,
  invited_by, actor)` (service role only), which sets `app.actor_id` for `audit_row()`; with `set_permissions` this records the admin's
  email on every action. `deactivated_at` is written as given: null reactivates; `invited_by` is kept when null.

### `media` (`has_any_cms()`)

| Action | Request | Response | Notable errors |
|---|---|---|---|
| `sign` | `{ objects: [{ key, contentType, size }] }` (1 to 12) | `{ urls: [{ key, url }] }` | 400 `invalid-key` (message names the problem) |
| `delete` | `{ key }` (the `media` row's key) | `{ deleted: true }` | 404 `not-found` (no row), 502 `storage-failed` (nothing deleted) |
| `describe` | `{ key }` (a `media` row of kind `image`) | `{ alt: { en, ro } }` | 503 `not-configured` (no Workers AI secrets), 404 `not-found`, 400 `not-a-photo` / `too-large` (over 4 MB), 502 `ai-failed` |

- `describe` reads the photo's smallest generated width (or the single file) from R2 through a 60-second signed GET, so only library
  files can be sent, and asks Cloudflare Workers AI (`_shared/describe.ts`, Llama 3.2 11B Vision; secrets `CLOUDFLARE_ACCOUNT_ID`,
  `CLOUDFLARE_AI_TOKEN`) for one alt sentence per language. Nothing is stored: the CMS fills empty alt fields with it when a photo is
  picked, and editors can ask again with "Suggest from photo".
- `sign` returns SigV4 presigned **PUT** URLs for `${R2_S3_ENDPOINT}/${R2_BUCKET_NAME}/<key>`, valid 10 minutes, with `content-type` and
  `content-length` in the signed headers: the browser must PUT with exactly that `Content-Type`, and R2 refuses a body whose length differs
  from the declared `size` (the browser sets Content-Length from the Blob). For `image/svg+xml` the URL also signs
  `Content-Disposition: attachment`, which R2 stores and serves, so an SVG opened directly on the CDN host downloads instead of running; the
  upload must send that header (`media-live.ts` does). SVGs still render in `<img>`. Then insert the `media` row.
- `public.media` rows are checked by the `media_guard` trigger (`media_row_valid`): allowed top folder, lowercase kebab segments, no `..`/empty/
  absolute segments, the 6-character CMS id; `image` rows need 1 to 4 distinct `widths` in 1..2560 (the CMS also emits one small width for an
  original under 480 px, so the set {480, 960, 1600} is a subset, not the rule; the CMS stopped making 2560 on 2026-12-05, the guard still allows it), `svg`/`pdf`/`video` rows have none, a `poster` is only
  allowed on a video and must be its own `{name}.{id}.poster.webp`; kind `other` is refused. Hand-uploaded placeholders never get rows.
- `r2.ts` refuses (`assertSafeKey`) any key with `..`, `//`, a leading `/`, a backslash, `%`, control characters, `?`, `#` or a `.` segment
  before signing or deleting, whatever the caller validated.
- A key is accepted when: top folder is one of `brand site seasons gallery blog sponsors documents press projects links external`;
  every folder is lowercase kebab ASCII; the file is `{name}.{6-char id}[-{width ≤ 2560}].webp`, `{name}.{id}.svg|pdf|mp4` or
  `{name}.{id}.poster.webp`, or `brand/{name}.{id}.png` (press kit logos, kept as PNG); the extension matches the content type (`image/webp`, `image/png`, `image/svg+xml`, `application/pdf`, `video/mp4`);
  size within 15 MB (images), 30 MB (PDF), 100 MB (video). New top folders go in `TOP_FOLDERS` in `_shared/keys.ts`.
- `delete` removes every R2 object of the row (the `-{width}.webp` variants from `widths`, otherwise the single key, plus `poster`),
  then the row. Rows are member-written, so before touching R2 the function validates `key`, every derived variant key and `poster` with the
  same validator `sign` uses (`validatedObjectsOf` in `_shared/keys.ts`); a bad row is answered 400 `invalid-key` and nothing is deleted.
  If R2 fails the row is kept.

Tests: `deno test supabase/functions/_shared` (key validation, hashing, SigV4 against AWS's published example). The functions
themselves were exercised end to end against the local stack and the real R2 bucket (see the report in the PR/notes).

### Owner steps for production

1. Secrets (Dashboard → Edge Functions → Secrets, or `supabase secrets set --env-file <file>`): `R2_ACCESS_KEY_ID`,
   `R2_SECRET_ACCESS_KEY`, `R2_S3_ENDPOINT`, `R2_BUCKET_NAME`, `RESEND_API_KEY`, `EMAIL_FROM` (optional), `AUTH_URL=https://auth.brickbot.ro`,
   `CMS_URL=https://cms.brickbot.ro`. Do **not** set `EMAIL_MODE` in production. See `supabase/functions/.env.example`.
2. Deploy: `supabase functions deploy email-2fa admin-users media` (JWT verification stays on; `config.toml` already says so).
3. R2 bucket CORS (Cloudflare → R2 → the bucket → Settings → CORS): allow origins `https://cms.brickbot.ro` and, for local work,
   `http://127.0.0.1:5173`; methods `PUT`; allowed headers `*` (it must include `content-type` and `content-disposition`); max age 3600. (`http://localhost:5173` is a different origin.)
4. Paste the two email templates and subjects below into Authentication → Emails → Templates.
5. Resend: verify the `brickbot.ro` domain so `noreply@brickbot.ro` can send.

## 10. Local development *(filled by the agents)*

### Production Auth and CDN settings (owner, security audit)

- **Authentication → Providers → Email: "Secure email change" ON** (local: `double_confirm_changes = true` in `config.toml`, kept) and
  **"Confirm email" ON** (local: `enable_confirmations = true`; restart the stack to apply it). Even if these slip, the second-factor code goes to
  `members.email`, which an Auth email change does not move.
- **Cloudflare Transform Rule for SVGs on the CDN host** (also in `SETUP.md` §2): Rules → Transform Rules → *Modify Response Header* → *Create rule*.
  Match: hostname equals `cdn-next.brickbot.ro` or `cdn.brickbot.ro` **and** URI Path ends with `.svg`. Set static headers
  `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox` and `X-Content-Type-Options: nosniff`. The
  session cookie is on `.brickbot.ro` and readable by script, so a scripted SVG opened as a page on the CDN host could otherwise read it. New CMS SVGs
  are also stored with `Content-Disposition: attachment`; SVGs uploaded before this change (and hand-uploaded ones) only have the rule.
- **Response headers of auth and cms** come from `dist/_headers`, generated at build by a Vite plugin in each `vite.config.ts` (CSP built from
  `SUPABASE_URL` and `CDN_URL`, `frame-ancestors 'none'`, `nosniff`, referrer and permissions policy). The CMS also allows `https://i.ytimg.com`
  images (YouTube gallery thumbnails) and `https://*.r2.cloudflarestorage.com` for uploads; nothing embeds YouTube, so there is no `frame-src`.
  Any new external origin (analytics, fonts, embeds) has to be added there. `public/_headers` no longer exists in either app.
- R2 API token scoped to the CDN bucket only (SETUP.md) limits the blast radius of any key that slips past validation.

```bash
supabase start            # local stack; Studio :54323, Mailpit :54324
supabase db reset         # apply migrations (and seed.sql when it exists)
supabase test db          # pgTAP tests in supabase/tests
```

Run the Supabase CLI from the repo root (it reads `supabase/config.toml` there); no scratch folder or `--workdir` is needed.

The seed (`supabase/seed.sql`) is maintained by hand. It was generated once from the website's old data files; those are gone now that the sites read the database, so edit the seed directly when a migration needs starting data.
The pgTAP tests are independent of other rows in the database (dev users, sessions, publishes): they scope assertions to their
own fixtures, so `supabase test db` passes with a populated local stack.

The scripts below do this themselves. The CLI reads `supabase/config.toml` (it creates `config.jsonc` on `init`; we use the TOML).

- **Local keys:** `supabase status -o env` prints `API_URL`, `ANON_KEY` (use as `SUPABASE_DEV_ANON_KEY`) and `SERVICE_ROLE_KEY`; they are the CLI's public demo keys.
- **Types:** `supabase gen types typescript --local > packages/supabase/src/database.types.ts` (the output is unformatted).
- **Test users:** `node scripts/dev-user.mjs dev-admin@example.test 'a-password-10+' cms.website cms.links cms.donate admin` creates or updates a
  confirmed local user, signs in, marks the session verified and prints `{ access_token, refresh_token, session_id }`.
  It refuses non-local URLs. Re-running it for the same email revokes that user's earlier sessions (Auth does this on a password update).
  Passwords need at least 10 characters.
- **First admin:** `node scripts/bootstrap-admin.mjs <email> [--local]` invites the email (link to `${AUTH_URL}/invite?token=…`)
  and grants all three permissions. Without `--local` it uses `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` from `.env`.
  It is idempotent and never prints secrets.
- **Production setup the owner does once:** Dashboard → Authentication → Hooks → Custom access token → Postgres function
  `public.custom_access_token_hook`; Authentication → Providers → Email: disable "Allow new users to sign up"; password minimum
  length 10; add the auth app URLs to Redirect URLs. Then `supabase db push` and `node scripts/bootstrap-admin.mjs <email>`.

### Edge Functions and email templates locally *(functions agent)*

- **CLI location.** Run `supabase start`, `status`, `db reset`, `functions serve` … from the repo root. `config.toml` registers the auth email
  templates (`content_path = "./supabase/templates/…"`), which must live inside the project root.
- **Serve the functions** with a scratch env file that holds only what is needed (never the root `.env`):

  ```bash
  printf 'AUTH_URL=http://127.0.0.1:5174\nCMS_URL=http://127.0.0.1:5173\nEMAIL_MODE=log\n' > /tmp/fn.env   # add R2_* only to try uploads
  supabase functions serve --env-file /tmp/fn.env
  ```

  Function logs (including `[email:log] … code=123456`) are in `docker logs supabase_edge_runtime_brick-web`.
  Changes to the templates need the auth container to restart (`supabase stop` then `supabase start`; data persists, never `--no-backup` or
  `db reset`); until then Mailpit shows GoTrue's default invite and recovery emails. Checked locally: both emails render at 600px (black
  ground, exact `#FFEC17` button, Anek Latin with fallbacks) and their links open the set-password screen of the auth app.
- **Type check and tests** need Deno (not installed by default; `npm i deno` in a scratch folder works). Run it on a copy outside the
  repo or it rewrites the root `package.json`: `rsync -a supabase/functions/ /tmp/fn/ && cd /tmp/fn && echo '{"nodeModulesDir":"auto"}' > deno.json && deno check */index.ts && deno test _shared`.
- **Auth email templates** (`supabase/templates/invite.html`, `recovery.html`) link to `{{ .SiteURL }}/invite?token={{ .TokenHash }}` and
  `{{ .SiteURL }}/reset?token={{ .TokenHash }}`, the routes `apps/auth` has (`/invite`, `/reset`, query `token`). The app must call
  `supabase.auth.verifyOtp({ type: 'invite' | 'recovery', token_hash: token })` (the session then has `amr` method `otp`, which `email-2fa`
  treats as proof of the inbox). Production: set Site URL to `https://auth.brickbot.ro` and paste, with these subjects:
  - Invite: subject `You're invited to BrickBot`, body = `supabase/templates/invite.html`.
  - Reset password: subject `Reset your BrickBot password`, body = `supabase/templates/recovery.html`.
  - Both templates and the sign-in code email share one design, built by `emailShell` in `supabase/functions/_shared/email.ts` (table layout, inline
    styles, `color-scheme: dark`). `invite.html` and `recovery.html` are generated output of `authTemplate('invite' | 'recovery')` in that file: change
    the TS, then regenerate the two files (do not hand-edit them). The header image is `https://cdn-next.brickbot.ro/brand/email-lockup.png`
    (a transparent PNG, since email clients can't render SVG; listed in `docs/cdn-manifest.md`, uploaded by hand and live since 2026-12-19). `cdn-next` stays
    connected (SETUP.md §3), because emails already sent load the image from it. If the PNG is ever missing, the emails show the yellow "BrickBot" alt text.

### Running `apps/auth` live locally *(auth agent)*

```bash
# stack and `supabase functions serve --env-file <EMAIL_MODE=log, AUTH_URL, CMS_URL>` running (see above)
eval "$(cd /tmp/sb && supabase status --workdir "$PWD_OF_REPO" -o env | grep ^ANON_KEY)"
SUPABASE_DEV_URL=http://127.0.0.1:54321 SUPABASE_DEV_ANON_KEY=$ANON_KEY AUTH_PREVIEW=false pnpm --filter @brickbot/auth dev
```

- `vite dev` defaults to the in-memory preview (any password works) unless `AUTH_PREVIEW=false`; a build previews only with `AUTH_PREVIEW=true`.
  Selection in `src/lib/auth.ts`: preview flag, else live when `VITE_SUPABASE_URL` and the anon key are built in, else `unavailable` (fails closed).
- If port 5174 is taken, Vite picks the next free port; the flows work on any 127.0.0.1 port (the session cookie is host-only, shared across ports).
- The 6-digit code appears in `docker logs supabase_edge_runtime_brick-web` (`[email:log] … code=…`) when `EMAIL_MODE=log`.
- The trusted-device token is kept in `localStorage` key `bb-trusted-devices` (`{ [email]: { token, expiresAt } }`) on the auth origin.
- Email links: the BrickBot templates link straight to `/invite?token=<hash>` and `/reset?token=<hash>` on the auth app (Mailpit, :54324, has an
  HTTP API: `/api/v1/messages`, `/api/v1/message/<id>`). Tokens are single-use, and opening one (the app verifies it on load) also invalidates
  the member's other pending links: a reset link requested before the invite was opened reads "expired".
- After sign-in the app goes to `?redirect=` (https brickbot.ro hosts, or localhost in dev) or to `/apps`, the launcher, which lists apps from
  `my_session().permissions` (the CMS for any `cms.*` or `admin`) and has Sign out. A visitor who already holds a verified session is sent on immediately. The launcher shows one plain line per app (no host)
  and not the "invite-only" footer, which belongs to the signed-out screens.

### CMS access and editors *(final review)*

- **Route guard.** `apps/cms/src/router.tsx` renders a module's routes only if the session's permissions satisfy the module's `requires` in
  `lib/modules.ts` (Admin routes need `admin`); otherwise the member sees "You don't have access to this" in the page area. The rail
  already hides such modules; the guard covers typed URLs. Preview `?perms=` feeds the same session, so it keeps working.
- **Rows without an editor.** Seeded rows have null `created_by` / `updated_by`; `toEdited` then reads `editedBy: ''`. The shared editor frame shows
  "Not edited in the CMS yet", and the Short URLs list does the same instead of an empty name.
- **Typing.** `unwrap` (`lib/data/live-kit.ts`) returns the row for `.single()`, `Row | null` for `.maybeSingle()` and the array for lists, so
  modules need no local helpers or casts. `@brickbot/supabase` re-exports `Database`, `Json`, `Tables`, `TablesInsert` and `TablesUpdate`.

## AI assistants

Members can connect an AI assistant (Claude, ChatGPT, Gemini, Grok, or Claude Code and Codex on their computer) to the team apps. There is one MCP server for all of them,
`https://auth.brickbot.ro/mcp`. The assistant works **as the member**: same email, same permissions minus `admin`, and every change
is marked with the assistant's name, "via Claude" (`via_ai`, §5). It sees only the tools those permissions allow, checked again on every request, so a
permission an admin removes is gone at once.

**Connect:** `auth.brickbot.ro/apps` has the address, the Claude Code command and the steps. The same page lists the member's
assistants; Disconnect stops one at once, and so does deactivating the member.

- **Code:** `apps/auth/worker`: `server.ts` (protocol, sign-in, errors), `cms.ts` with `tables.ts` and `rules.ts` (content tools),
  `stock.ts` (one tool per `stock_*` rpc), `index.ts` (puts them together; a new team app adds its tools there). It is a Worker inside
  the auth app that runs only for `/mcp` and `/.well-known/*` (`run_worker_first`); the app itself stays static. It holds the public URL
  and anon key only, and RLS decides everything. `cms.ts` shares the CMS's own publishing and short-link rules by importing them.
- **Sign-in** is Supabase Auth's OAuth 2.1 server (`[auth.oauth_server]` in `config.toml`), with dynamic client registration. Auth
  sends the browser to `auth.brickbot.ro/connect`. Anyone can register an assistant under any name, so that page only allows known
  return addresses: this computer, or one in `apps/auth/src/lib/assistants.ts`. To support another assistant, add its address there,
  its name in the database's `ai_name()`, and its steps in `apps/auth/src/routes/apps.tsx`.
- **The name** in the histories comes from the return address for hosted assistants, which can't be faked. Apps on the member's own
  computer (Claude Code, Codex, Gemini CLI) all return to a local address, so there the name they registered with decides.
- **Gemini** returns through `oauth-redirect.googleusercontent.com`, which serves every Google developer's app. Only paths that start
  with `user_bound_custom-mcp-` are Gemini's own; never allow the whole host. Gemini registers as "Google".
- xAI doesn't document Grok's address; it comes from other projects' reports. If an assistant stops connecting ("Can't connect this"), compare its `redirect_uris` in `auth.oauth_clients` with the list.
- **Second factor.** An assistant's session starts unverified, like any password session. "Allow" calls `approve_ai()` from the
  member's verified browser session, which leaves a one-time approval (10 minutes, table `ai_approvals`); the assistant's first call
  (`ai_session()`) spends it and becomes verified. A member has one approval at a time: allow two assistants within the same second
  or two and one of them has to connect again.
- **Never through an assistant:** members, permissions and the audit log (`has_permission('admin')` is false for it), deleting files
  (`media` refuses, because that delete runs as the service role and would not be marked), uploading files, the association's bank
  details, and donors' data. Supabase Auth itself refuses these tokens for changing a password or an email.
- **A new content table** needs an entry in `apps/auth/worker/tables.ts`. A new history table needs a `via_ai` column and `trg_via_ai`.
- A function that writes with the service role loses the mark: write as the caller, or refuse when `claims.client_id` is set.
- **Test locally:** in `apps/auth`, build the Worker against the local stack (`SUPABASE_URL` and `SUPABASE_ANON_KEY` set to the local
  ones, `pnpm exec vite build -c vite.worker.config.ts`) and run `wrangler dev --port 5176`. Run the auth app live on 5174 (§10) for the
  approval page, and connect to `http://127.0.0.1:5176/mcp`. Tests: `pnpm test` in `apps/auth` and `supabase/tests/ai_changes.test.sql`.

## Public demo

`apps.brickbot.ro` (`apps/showcase`) serves a landing page and demo copies of auth, cms and stock under `/auth/`, `/cms/` and `/stock/`.
They are the real apps built with `DEMO_BUILD=true` (`apps/showcase/build-demos.mjs`), running on the same in-memory preview data as
`vite dev`. **They never touch the production project:** the build gets no Supabase address and fails if it finds one, and the site's CSP
(`connect-src 'self'`) makes the browser refuse such a call. Never make a demo account in the production project instead.

- **Account:** `DEMO_ACCOUNT` in `packages/supabase/src/demo.ts`; the landing page and the demo's sign-in page print it from there. It protects nothing, and the emailed code is skipped.
- **Notice:** `build-demos.mjs` puts a yellow `.devbar--demo` bar above every demo screen. Pinned or full-height parts of an app must use
  `var(--devbar, 0px)` and `var(--screen)`, not `top: 0` and `100svh`, or the bar covers them.
- **No AI assistants:** the demo has no MCP server, no approval page (`/connect`) and a note in place of the connect section. The account doesn't exist in
  Supabase, so the real `auth.brickbot.ro/mcp` can't be signed into with it either.
- **Session:** one flag in localStorage, shared because the three apps are on one origin. Content changes live in memory and a reload resets them.
- **Paths:** `historyUnder()` lets an app use plain paths ("/blog") while it lives under a folder. In an app, link with `AppLink`, `Link` or
  `router.history.createHref()`, and build file addresses with `cdn()`: a hardcoded `<a href="/…">` breaks in the demo.
- **Photos and PDFs from the real CMS** load from the CDN (`cdn()` sends any key with a CMS upload id there), never as copies in the repo. Deleting one
  in the CMS removes it from the demo too, where it then shows as broken. `media/data/preview-files.ts` lists them.
- **Sample data is public.** Put nothing real about members, donors or a sponsor's package in a module's `data/seed.ts`.
- **Run it:** in `apps/showcase`, `pnpm build && pnpm preview` (port 4325). `pnpm dev` serves the landing page only.
- The screenshots in `public/shots/` and `public/og.jpg` are taken by hand; retake them when an app's look changes.

## Publishing

The CMS Publish button starts a Cloudflare Workers Builds build of the website and/or links, and the build reports back
when it has deployed. Code: `supabase/functions/publish/`, pure helpers in `_shared/publish.ts`, migration
`20261130110000_publish_runs.sql`, callback `scripts/publish-done.mjs`.

```
member clicks Publish ─► publish {action:'start', targets}            (JWT; guard 'cms' + has_permission per target)
                           │  publish_start(): run row 'building' (409 if one with a target is building < 15 min)
                           ├─► POST DEPLOY_HOOK_WEBSITE / DEPLOY_HOOK_LINKS   (any failure: run 'failed', 502)
                           └─► { runId, targets }
CMS polls rpc publish_status() every 6 s while 'building'
Workers Builds: build ─► deploy ─► node scripts/publish-done.mjs <target>
                           └─► publish {action:'complete', target, ok:true}   (header x-publish-secret, no JWT)
                                 publish_complete(): add target to run.completed; all targets in ─► 'live'
```

**`start`** `{ targets: ('website'|'links'|'donate')[] }` → `{ runId, targets }`. Needs a verified member holding `cms.website` for
`website`, `cms.links` for `links` and `cms.donate` for `donate`, for every requested target. Errors: 400 (bad targets), 403 `forbidden`,
409 `already-building` (a run containing any requested target is `building` and younger than 15 minutes),
502 `build-not-started` (hook secret missing, not a URL, unreachable or refused: the run is marked `failed` with
`finished_at`; the message names the site and never the hook URL). A successful start also writes an `activity` row as the caller.

**`complete`** `{ target, ok }` → `{ matched, state }`. Called by the build, authenticated by header `x-publish-secret`
compared in constant time with `PUBLISH_CALLBACK_SECRET` (unset or empty secret: every call is refused, 401).
It applies to the latest `building` run younger than 15 minutes that contains the target. `ok:false` marks that run `failed`.
`ok:true` adds the target to `publish_runs.completed`; when every target of the run is in, the run becomes `live` with
`finished_at` and `duration_sec` (the CMS reads these through `publish_status()`).
A call with no matching run answers 200 `{ matched: false }` and changes nothing: builds from a git push or the
scheduler (`apps/scheduler`), or a build that outlived its window, are not CMS publishes, and the callback must never look like a failed deploy.

`publish_start` and `publish_complete` are service-role-only SQL functions that take an advisory lock, so two clicks or two
builds finishing together cannot race. `verify_jwt = false` for this function in `config.toml` (a build has no JWT);
`start` still goes through `guard()`, which validates the JWT with Auth and checks the permission in the database.

**Failed builds.** Workers Builds has no hook for failures, so a build that fails never calls back. The run stays
`building` until `publish_status()` reports it `failed` once it is older than 15 minutes (the rule already in the core
migration), which also lets a new `start` through. The header then shows "Publish failed", with Try again.

**Secrets.** Supabase function secrets: `DEPLOY_HOOK_WEBSITE`, `DEPLOY_HOOK_LINKS`, `PUBLISH_CALLBACK_SECRET`.
In the website and links Workers Builds: `SUPABASE_URL` and `PUBLISH_CALLBACK_SECRET` (build variables/secrets). Deploy command for
both apps (Workers Builds root is `apps/<app>`): `pnpm exec wrangler deploy && node ../../scripts/publish-done.mjs <website|links>`.
The script skips quietly (exit 0) when either variable is missing, so a build without them still deploys.

Tests: `deno test supabase/functions/_shared` (targets, permissions, secret check, hook URLs); pgTAP
`supabase/tests/publish_runs.test.sql` (conflicts, per-target completion, failure, stale and unrequested builds).

## Known gaps

- **Hand-uploaded CDN files are unprotected by the media guard on purpose** (they have no rows); only CMS keys are managed through the library.
- **Not fixed from the audit's hardening notes** (see `security-audit-skill/brick-web/run-1/REPORT.md` §5): `email-2fa verify` is not bound to
  `email_codes.session_id`; codes have no daily guess cap; trusted devices survive password reset; `media.sign` can still overwrite a known CMS
  key; `LOCAL_ORIGINS` are allowed in production CORS; last-admin checks are check-then-act.
- **Production Auth settings are the owner's** (§10 "Production Auth and CDN settings"); the repo cannot enforce them.
- **A failed build is only noticed after 15 minutes** (Workers Builds has no failure hook; see "Publishing").
- **Imported FTC events are not shown in the live CMS.** They need a server-side proxy (Edge Function) so the FTC Events API key stays out of the browser.
- **A media upload that fails midway can leave orphan R2 objects** (uploaded, but no `media` row points to them).
- **Hand-uploaded CDN files have no media rows**, so the Media library does not list them until they are re-uploaded through the CMS.
