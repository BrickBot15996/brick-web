# Setup

Accounts and infrastructure that must exist before (or while) the apps are built. Check items off as you go.

**Where to keep secrets.** Keep every key, token and password in the team's password manager. **Never commit them.**

**Where to paste them.** Copy `.env.example` to `.env` in the repo root (`cp .env.example .env`) and paste each value next to its name. `.env` is git-ignored. Each variable is labelled with the SETUP step that produces it, and with `[public]` or `[SECRET]`.

---

## Already done
- [x] DNS for brickbot.ro is managed by Cloudflare.
- [x] R2 bucket exists. It is served at `cdn.brickbot.ro` since 2026-12-31, and still at `cdn-next.brickbot.ro` (§3).
- [x] This repo belongs to the BrickBot GitHub org.
- [x] All five apps are deployed (checked 2026-12-29). `cms.`, `auth.` and `stock.brickbot.ro` serve the new builds on their final hostnames, and so does `links.brickbot.ro` since 2026-12-28 (`dev.links.brickbot.ro` no longer exists); `brickbot.ro` serves the new website since 2026-12-31, and `dev.brickbot.ro` redirects to it.

---

## 1. Do now

### Local machine
- [x] **Node 22+:** `brew install node@22`, or use nvm/fnm.
- [x] **pnpm:** `corepack enable`. Corepack ships with Node and provides pnpm.
- [x] **Docker Desktop:** needed to run Supabase locally.
- [x] **Supabase CLI:** `brew install supabase/tap/supabase`.

Wrangler (the Cloudflare CLI) is installed per project as a dev dependency, so there's nothing to install globally.

### Supabase
- [x] **Create the project.** Region **EU Central (Frankfurt)**; use a strong database password and store it.
  - Save these: **project ref** (the id in the URL), **Project URL**, **anon/publishable key** and **service_role/secret key** (Project Settings → API).
  - The service role key bypasses all security. It must only ever live in Edge Function secrets, never in a frontend.
- [x] **Disable public signups.** Go to Authentication → Sign In / Providers and turn off *Allow new users to sign up*. Admins can still invite users, because invites use the admin API.
- [x] **URL configuration.** Go to Authentication → URL Configuration.
  - **Site URL:** `https://auth.brickbot.ro`
  - **Redirect URLs:** add `https://*.brickbot.ro/**`
  - Localhost URLs are added later, once the apps' dev ports are fixed.

### Cloudflare
- [x] **R2 API token.** Go to R2 → *Manage R2 API Tokens* → *Create API token*.
  - Permission: **Object Read & Write**.
  - Scope: **only the CDN bucket**.
  - Save the **Access Key ID**, the **Secret Access Key**, the **S3 endpoint** (`https://<account-id>.r2.cloudflarestorage.com`) and the **bucket name**.
  - The CMS's upload Edge Function uses these to sign uploads.
- [x] **R2 CORS policy.** Go to the bucket → Settings → CORS Policy and paste the policy below. It allows the CMS (and local development) to upload straight from the browser.
  ```json
  [
    {
      "AllowedOrigins": ["https://cms.brickbot.ro", "http://localhost:5173", "https://stock.brickbot.ro", "http://127.0.0.1:5175"],
      "AllowedMethods": ["GET", "HEAD", "PUT"],
      "AllowedHeaders": ["*"],
      "ExposeHeaders": ["ETag"],
      "MaxAgeSeconds": 3600
    }
  ]
  ```
  The localhost port may change once the CMS exists; update this then.
- [x] **Turnstile** (the contact form's bot check). Go to Turnstile → *Add widget*.
  - Hostnames: `brickbot.ro` only. Turnstile won't accept `localhost`, and you don't need it: local development uses Cloudflare's dummy test keys (see `.env.example`), which work on any hostname.
  - Mode: *Managed*.
  - Save the **site key** (public, goes in the website) and the **secret key** (private, goes in Supabase Edge Function secrets).
- [x] **Web Analytics.** Go to Analytics & Logs → Web Analytics → *Add a site*: `brickbot.ro`, then `links.brickbot.ro`. Save the snippet token if it shows one.
- [x] **Account ID.** Copy it from the right sidebar of any zone overview page. Wrangler and the build setup need it.

### Email (Resend)
- [x] **Create a Resend account** and add the domain `brickbot.ro`.
  - Resend shows DNS records: DKIM, SPF (on a `send` subdomain) and optionally DMARC.
  - Add them in Cloudflare DNS with **proxy off (grey cloud)**, then click *Verify*.
  - These records don't affect your existing inboxes, because they live on separate subdomains.
- [x] **Create an API key** (sending access) and save it.
- [x] **Connect Resend to Supabase Auth.** Go to Supabase → Authentication → Emails → SMTP Settings and enable custom SMTP:
  - Host `smtp.resend.com`, port `465`, username `resend`, password = the Resend API key.
  - Sender: `noreply@brickbot.ro`, name `BrickBot`.
  - Then go to Authentication → Rate Limits and raise the email limit. The built-in limit is only a few per hour.
- [x] **Check the department inboxes.** Confirm these receive mail, since the contact form CCs them: `pr@`, `design@`, `engineering@`, `programming@`, `sponsorships@brickbot.ro`.

### FTC Events
- [x] **API access.** Register at https://ftc-events.firstinspires.org/services/API/register (use a real email: it must be confirmed; answer "Yes" to the FTC team question and enter 15996).
  - FIRST emails an authorization key. Put the username in `FTC_EVENTS_USERNAME` and the key in `FTC_EVENTS_TOKEN` in the root `.env`.
  - Also add both as build environment variables (secrets) to the `website` Workers Build, so production builds get the results.

### Google
- [x] **Google Maps embed link.** Open the BrickBot Business Profile in Google Maps → *Share* → *Embed a map* and copy the `src` URL from the iframe code. Also copy the normal *Send a link* URL, used for the "Open in Google Maps" button. Both get stored in the CMS site settings.

---

## 2. Deployment checklist (the code exists; an agent will tell you the exact values)
- [x] **Custom access token hook.** Go to Supabase → Authentication → Hooks and enable *Customize Access Token (JWT) Claims*, pointing at the function created by the migration. It adds each user's permissions to their login token.
- [x] **Edge Function secrets.** Use Supabase → Edge Functions → Secrets. Expected secrets:
  - R2 keys and endpoint
  - Resend API key
  - Turnstile secret (`TURNSTILE_SECRET_KEY`)
  - Contact form: `CONTACT_FROM_EMAIL`, `CONTACT_TO_EMAIL`, and `SITE_URL=https://brickbot.ro` (the `contact` function accepts only the website's origin)
  - Cloudflare deploy hook URLs
- [x] **Workers Builds.** For each app (`website`, `links`, `cms`, `auth`, `scheduler`), go to Workers & Pages → *Create* → *Import a repository*. Pick this repo, then set the app's root directory and build command (agents will give the exact values). Then attach the custom domain (`brickbot.ro`, `links.`, `cms.`, `auth.`). (`scheduler` is still to be deployed: see "Scheduler" below.)
  Concrete values (build command `pnpm build`, deploy command `pnpm exec wrangler deploy`, Git branch `main`). Both are static Workers with assets. `links` has no Worker script; `website` has a tiny one (`apps/website/worker/index.ts`) that only answers `/` (Accept-Language redirect, `run_worker_first: ["/"]`), so it needs no extra setting. Until its cutover, `website` runs on a dev domain, which is never indexed (the build detects any host other than `brickbot.ro` / `links.brickbot.ro`). `links`, `cms`, `auth` and `stock` are already on their final hostnames.

  | App | Root directory | Worker name | Domain for now | Build variables |
  |---|---|---|---|---|
  | `website` | `apps/website` | `brickbot-website` | `brickbot.ro` (final) | `SITE_URL=https://brickbot.ro`, `LINKS_URL=https://links.brickbot.ro`, `CDN_URL=https://cdn.brickbot.ro`; secrets `FTC_EVENTS_USERNAME`, `FTC_EVENTS_TOKEN` (website only). Also `SUPABASE_URL` and `SUPABASE_ANON_KEY` (the production project's URL and anon key, both public): the build reads all content from Supabase through `@brickbot/content` (anon read, `supabase/migrations/20261130100000_public_read.sql`) and fails without them. The contact form uses the same `SUPABASE_URL` once its Edge Function exists. |
  | `links` | `apps/links` | `brickbot-links` | `links.brickbot.ro` (final) | `SITE_URL=https://brickbot.ro` (the logo links to the website), `LINKS_URL=https://links.brickbot.ro`, `CDN_URL=https://cdn.brickbot.ro`, `SUPABASE_URL` and `SUPABASE_ANON_KEY` (same values as `website`: the cards and social links are read from Supabase at build time, and the build fails without them) |
- [x] **R2 CORS for the site origins.** The logo and wordmark are CSS masks, which browsers fetch with CORS, so the bucket's CORS policy must allow `GET` from these origins (add to AllowedOrigins): `https://dev.brickbot.ro`, `https://brickbot.ro`, `https://links.brickbot.ro`, `http://127.0.0.1:4321`, `http://127.0.0.1:4322`.
- [x] **Deploy hooks.** Create a deploy hook for `website` and for `links` in each project's build settings. The CMS "Publish" button and the scheduler call these URLs.
- **What a push rebuilds:** a push to `main` builds an app only when its own folder or something shared (e.g. `packages/`) changed. After changing a build variable, retry the latest build of each app that uses it (Workers & Pages → the app → Deployments).
- [x] **Localhost redirect URLs** in Supabase, and the final dev ports in the R2 CORS policy.
- [x] **Response header rule for SVGs on the CDN** (security; both hostnames checked 2026-12-31). Go to Rules → Transform Rules → *Modify Response Header* → *Create rule*.
  - Match: hostname is `cdn-next.brickbot.ro` or `cdn.brickbot.ro`, **and** URI Path ends with `.svg`.
  - Set static headers: `Content-Security-Policy` = `default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox` and `X-Content-Type-Options` = `nosniff`.
  - Why: the login cookie is shared with every `brickbot.ro` subdomain, so a scripted SVG opened as a page on the CDN could read it. SVGs still show up inside `<img>` tags.
- [x] **Secure email change.** Supabase → Authentication → Sign In / Providers → Email: turn **Secure email change** ON and **Confirm email** ON.
- [x] **R2 CORS allowed headers** must stay `*` (or include `content-type` and `content-disposition`), since SVG uploads now send `Content-Disposition`.

### Stock (parts inventory)
The app is `apps/stock` (deployed on `stock.brickbot.ro`; details in `apps/stock/PRODUCT.md` and `docs/backend.md` "Stock"). The steps below are kept as the record of setup.
- [x] **Apply the migration.** `supabase db push` applies `supabase/migrations/20261130130000_stock.sql` (the `stock` permission and the inventory tables) and `20261130140000_stock_shelf.sql` (one shelf per part, four fixed buckets).
- [x] **Apply the type-rename migration** to the production project (`supabase db push --remote`, done 2026-12-24): `20261224100000_stock_rename_type.sql`.
- [x] **Workers Builds.** Create the Worker `brickbot-stock` (Workers & Pages → *Create* → *Import a repository*): root directory `apps/stock`, build command `pnpm build`, deploy command `pnpm exec wrangler deploy`, Git branch `main`. Then attach the custom domain `stock.brickbot.ro`.
- [x] **Build variables** for `brickbot-stock`, the same ones the CMS build uses: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `AUTH_URL=https://auth.brickbot.ro` and `STOCK_URL=https://stock.brickbot.ro`. Also `CDN_URL=https://cdn.brickbot.ro` (the brand logo is loaded from the CDN).
- [x] **R2 CORS policy for Stock.** Add `https://stock.brickbot.ro` and `http://127.0.0.1:5175` to the bucket's AllowedOrigins (Cloudflare section above). The logo and wordmark are CSS masks, which browsers fetch with CORS.
- [x] **Supabase redirect URLs.** Nothing to add: `https://*.brickbot.ro/**` (see Supabase above) already covers `stock.brickbot.ro`.
- [x] **Grant access.** Automatic: the migration grants `stock` to every existing member and new members get it on creation (invites pre-tick it). To remove someone's access, untick `stock` for them in the CMS → Admin → Permissions page and save.

### Apps showcase (apps.brickbot.ro)
The landing page and the public demos (`apps/showcase`; details in `docs/backend.md` "Public demo"). Nothing to set up in Supabase.
- [ ] **Workers Builds.** Workers & Pages → *Create* → *Import a repository* → this repo. Worker name `brickbot-apps`, root directory `apps/showcase`, build command `pnpm build`, deploy command `pnpm exec wrangler deploy`, Git branch `main`. Then attach the custom domain `apps.brickbot.ro`.
- [ ] **Build variables:** `SITE_URL=https://dev.brickbot.ro` (change to `https://brickbot.ro` at cutover), `LINKS_URL=https://links.brickbot.ro` and `CDN_URL=https://cdn.brickbot.ro` (the CMS demo loads its photos from the CDN). Optional: `CF_BEACON_TOKEN`. **Never add the Supabase variables here.**

### AI assistants (CMS and Stock)
Lets members connect an AI assistant to the CMS and Stock at `auth.brickbot.ro/mcp`; its changes are marked with the assistant's name, like "via Claude" (`docs/backend.md` "AI assistants"). Done 2026-12-25, in this order:
- [x] **Apply the migration** to the production project: `supabase db push --remote` (`20261225100000_ai_changes.sql`).
- [x] **Deploy the function:** `supabase functions deploy media`.
- [x] **Turn on sign-in for assistants.** Supabase → Authentication → OAuth Server: enable it, authorization path `/connect`, and allow dynamic client registration. The Site URL must be `https://auth.brickbot.ro` (it already is).
- [x] **Push `main`** so the CMS, Stock and auth apps deploy. No new build variables or secrets.
- [x] **Apply the provider-name migration** (done 2026-12-25): `supabase db push --remote` (`20261225140000_ai_provider.sql`).

### Press kit PNGs
PNGs uploaded to `brand/` stay PNG. Until both steps are done, the CMS refuses them (SVGs work). In this order:
- [x] **Apply the migration** to the production project (done 2026-12-28): `supabase db push --remote` (`20261229120000_media_brand_png.sql`).
- [x] **Deploy the function** (done 2026-12-28): `supabase functions deploy media`.

### In the press
The articles about the team (CMS → In the press). The website page is hidden until the owner says so (`SHOW_COVERAGE` in `apps/website/src/lib/site.ts`).
- [ ] **Apply the migration** to the production project before `main` is pushed, or the new CMS section shows an error: `supabase db push --remote` (`20261231100000_press_stories.sql`; it also adds the first 32 stories).

### Publish button
The CMS Publish button needs these steps (the code is ready; details in `docs/backend.md` "Publishing").
- [x] **Deploy hooks.** Workers & Pages → the project (`brickbot-website`, then `brickbot-links`) → Settings → Build → *Deploy Hooks* → add one for branch `main`. Copy each URL into the root `.env` as `DEPLOY_HOOK_WEBSITE` and `DEPLOY_HOOK_LINKS`.
- [x] **Callback secret.** Run `openssl rand -hex 32` and put the value in `.env` as `PUBLISH_CALLBACK_SECRET`.
- [x] **Function secrets.** Supabase → Edge Functions → Secrets: set `DEPLOY_HOOK_WEBSITE`, `DEPLOY_HOOK_LINKS` and `PUBLISH_CALLBACK_SECRET`. Then deploy with `supabase functions deploy publish --no-verify-jwt` (config.toml says the same; the build has no login token).
- [x] **Deploy command** in both builds (Settings → Build → Deploy command). Root directory is `apps/<app>`, so the script is two folders up:
  - website: `pnpm exec wrangler deploy && node ../../scripts/publish-done.mjs website`
  - links: `pnpm exec wrangler deploy && node ../../scripts/publish-done.mjs links`
- [x] **Build variables** in both builds: `SUPABASE_URL` (your project URL) and `PUBLISH_CALLBACK_SECRET` (as a secret). Without them the build still deploys, but the CMS keeps showing "Building…" until it reports failed after 15 minutes.
- Note: Workers Builds has no failure hook, so a failed build also shows as "Publish failed" only after 15 minutes.

---

### Scheduler
`apps/scheduler` rebuilds the website and keeps Supabase awake: every day at 03:00 UTC, and from November to April also every 3 hours from 06:00 to 21:00 UTC. Without it, scheduled posts and new FTC results only appear when someone publishes. The code must be on `main` first.
- [ ] **Workers Builds.** Workers & Pages → *Create* → *Import a repository* → this repo. Worker name `brickbot-scheduler`, root directory `apps/scheduler`, build command `pnpm build`, deploy command `pnpm exec wrangler deploy`, Git branch `main`. No domain or route.
- [ ] **Runtime variables** (not build variables). Workers & Pages → `brickbot-scheduler` → Settings → *Variables and Secrets*: secret `DEPLOY_HOOK_WEBSITE` (same value as in `.env`), and texts `SUPABASE_URL` (no slash at the end) and `SUPABASE_ANON_KEY` (same values as the website build).
- [ ] **Check.** Settings → *Trigger Events* shows both crons. After the next run, *Logs* shows `website build: ok` and `supabase ping: ok`, and `brickbot-website` has a new build. A failed run logs which of the two failed.

### Donation site (donate.brickbot.ro)
The backend is ready (migration `20261220100000_donate.sql`, functions `donate` and `stripe-webhook`; details in `docs/backend.md` "Donations"). Nothing below is applied yet.
- [x] **Apply the migrations** to the production project (`supabase db push`, done 2026-12-21): `20261220100000_donate.sql`, `20261220110000_donation_name_moderation.sql`, `20261220120000_donate_highlight.sql`, `20261221100000_iban_ron.sql` and `20261221110000_fx_rate.sql`. It also removes two stale `publish_tables` rows (the dropped budget tables). Do not push the dev seed: its donation section is placeholder data.
- [x] **Workers Builds.** Workers & Pages → *Create* → *Import a repository* → this repo. Worker name `brickbot-donate`, root directory `apps/donate`, build command `pnpm build`, deploy command `pnpm exec wrangler deploy && node ../../scripts/publish-done.mjs donate`, Git branch `main`. Then Settings → Domains & Routes → add the custom domain `dev.donate.brickbot.ro` (`donate.brickbot.ro` at cutover).
- [x] **Build variables** for `brickbot-donate`: `SUPABASE_URL`, `SUPABASE_ANON_KEY` (same as `website`), `DONATE_URL=https://dev.donate.brickbot.ro`, `SITE_URL=https://dev.brickbot.ro` (links to the website), `CDN_URL=https://cdn-next.brickbot.ro`; secret `PUBLISH_CALLBACK_SECRET`. Never set `DONATE_SAMPLE` there. Any host other than `donate.brickbot.ro` is built with the development banner and never indexed.
- [x] **R2 CORS.** Add `https://dev.donate.brickbot.ro`, `https://donate.brickbot.ro` and `http://127.0.0.1:4323` to the bucket's AllowedOrigins (the logo is a CSS mask).
- [x] **Stripe test mode first.** Stripe Dashboard → toggle *Test mode* → Developers → API keys → copy the secret key (`sk_test_…`) into `.env` as `STRIPE_SECRET_KEY`.
- [x] **Webhook endpoint.** Developers → Webhooks → *Add endpoint*: URL `https://<project-ref>.supabase.co/functions/v1/stripe-webhook`, events `payment_intent.succeeded` (the website's pop-up), `charge.refunded` (takes refunds out of the total), `checkout.session.completed` and `checkout.session.async_payment_succeeded`. Copy its signing secret (`whsec_…`) into `.env` as `STRIPE_WEBHOOK_SECRET`.
- [ ] **Deploy hook** for the donate Worker (Workers & Pages → `brickbot-donate` → Settings → Build → *Deploy Hooks*, branch `main`) into `.env` as `DEPLOY_HOOK_DONATE`.
- [ ] **Function secrets.** (Stripe secrets and `DONATE_URL` set, `donate` and `stripe-webhook` deployed 2026-12-23; `publish` not checked.) Supabase → Edge Functions → Secrets: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `DEPLOY_HOOK_DONATE`, `DONATE_URL` (`https://dev.donate.brickbot.ro` for now, `https://donate.brickbot.ro` at cutover). Then deploy: `supabase functions deploy donate --no-verify-jwt`, `supabase functions deploy stripe-webhook --no-verify-jwt` and `supabase functions deploy publish` (it learned the third target).
- [x] **Website pop-up.** Add `STRIPE_PUBLISHABLE_KEY` (`pk_test_…`, later `pk_live_…`) to the build variables of `brickbot-website`. Without it the Donate button opens the old Stripe payment link.
- [x] **Test a payment** (pop-up, 2026-12-23) with card `4242 4242 4242 4242`, then check a row appeared in `donations`.
- [ ] **EUR→RON rate Worker** (`apps/fx`, Romanian prices). Created from GitHub like the other apps: Workers & Pages → *Create* → *Import a repository* → this repo. Worker name `brickbot-fx`, root directory `apps/fx`, build command `pnpm build`, deploy command `pnpm exec wrangler deploy`, Git branch `main`. It needs no domain or route: it only runs on its hourly cron, which `wrangler.jsonc` sets.
  - Then Workers & Pages → `brickbot-fx` → Settings → *Variables and Secrets* → *Add*: type **Text**, name `SUPABASE_URL`, value the project URL (same as the website build's `SUPABASE_URL`); and type **Secret**, name `SUPABASE_SERVICE_ROLE_KEY`, value the service-role key (`[SECRET]`; Supabase → Project Settings → API keys). These are the Worker's runtime variables, not build variables. `keep_vars` keeps them across deploys.
  - Check: Settings → *Trigger Events* shows the cron `0 * * * *`. After the next full hour, *Logs* (Observability) shows `EUR/RON <rate> (<date>)`, and the `fx_rates` row's `fetched_at` moves. A failure logs a reason and keeps the last rate. The Worker answers 404 to any visit: it has no public API.
  - The donate site reads the row at build time and every 30 minutes in the visitor's browser.
- [x] **Go live** (live keys and webhook in place 2026-12-23, on both `dev.brickbot.ro` and `dev.donate.brickbot.ro`: real cards are charged; a first real donation is still to be checked). Repeat the three Stripe steps with live-mode keys and a live-mode webhook endpoint, and replace the two secrets. Also in live mode: register `brickbot.ro` and `dev.brickbot.ro` under Payment method domains, turn on Google Pay under Payment methods, and fill in the public support email, address and privacy policy link (they appear on receipts). Stripe emails receipts in live mode only.

---

### Alt text suggestions (CMS)

The CMS suggests alt text (English and Romanian) for photos, using Cloudflare Workers AI (model `@cf/meta/llama-3.2-11b-vision-instruct`, free allowance 10,000 neurons a day). Cloudflare keeps no inputs or outputs and doesn't train on them.
- [x] **Workers AI token.** Cloudflare dashboard → AI → Workers AI → *Use REST API* → *Create a Workers AI API Token* → *Create API Token*. Copy the token (it's shown once) into the root `.env` as `CLOUDFLARE_AI_TOKEN`. The account ID on the same page is `CLOUDFLARE_ACCOUNT_ID` (already in `.env` if you did "Account ID" above).
- [x] **Accept the Llama licence** (once per account; the model refuses requests until you do):
  ```sh
  curl https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID/ai/run/@cf/meta/llama-3.2-11b-vision-instruct \
    -H "Authorization: Bearer $CLOUDFLARE_AI_TOKEN" -d '{"prompt":"agree"}'
  ```
- [x] **Function secrets.** Supabase → Edge Functions → Secrets: set `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_AI_TOKEN`. Then redeploy: `supabase functions deploy media`.

## 3. Cutover (the website and the CDN moved on 2026-12-31; the clean-up is pending)
The website moves first; the CDN moves an hour or more later. `brickbot.ro` is already proxied by Cloudflare in front of Vercel, so a Worker Route takes over at once, without a DNS change, and deleting it brings the old site back.

### Before launch day
- [x] **Push the favicon** (done 2026-12-31).
- [x] **SVG header rule** (done and checked 2026-12-31): fix it (§2 "Response header rule for SVGs on the CDN") and make it match both `cdn-next.brickbot.ro` and `cdn.brickbot.ro`.
- [x] **Redirect `www`** (done and checked 2026-12-31). Rules → Redirect Rules → *Create rule*: hostname equals `www.brickbot.ro` → dynamic redirect to `concat("https://brickbot.ro", http.request.uri.path)`, status **301**, *Preserve query string* on. It runs before Vercel, so no DNS change is needed yet. Check: `curl -I https://www.brickbot.ro/en/team/` answers 301 to `https://brickbot.ro/en/team/`.
- [x] **Google Search Console** (done). Confirm that `brickbot.ro` is a verified *Domain* property (TXT record in Cloudflare DNS; it covers every subdomain) and export the current queries and pages as a baseline.
- [ ] **Old Cache Rules.** Caching → Cache Rules: disable "Cache everything 1 month" (it matches all requests, on every subdomain). Leave "Cache media 1 month" (`cdn.brickbot.ro`) for the CDN step below. There are no Page Rules.
- [ ] **Freeze CMS publishing** until the website has switched.

### Website
1. [x] **Turn indexing on.** In the `brickbot-website` build variables set `SITE_URL=https://brickbot.ro` and keep `CDN_URL=https://cdn-next.brickbot.ro`, then rebuild. Search engines are allowed automatically only when the host is exactly `brickbot.ro`.
2. [x] **Check the build on `dev.brickbot.ro`:** `/robots.txt` says `Allow: /`, there is no development banner, and canonicals point to `brickbot.ro`.
3. [x] **Go live** (2026-12-31). `brickbot-website` → Settings → Domains & Routes → add the **Route** `brickbot.ro/*`. Not `*.brickbot.ro/*` (it would catch the other apps), and not a Custom Domain (it needs the existing DNS record deleted first, which leaves a gap).
4. [ ] **Purge** the hostname `brickbot.ro` (Caching → Purge Cache → Hostname).
5. [x] **Test** on a phone and a computer: `/`, `/en/`, `/ro/`, `/en/our-team`, `/apply`, a `www` link, a real contact message and a small donation.
6. [ ] **Links from the other apps.** Set `SITE_URL=https://brickbot.ro` in the `brickbot-apps` build, and in the CMS and auth builds if it is set there, then rebuild them.
7. [x] **Retire the development domain,** once production is confirmed (browsers remember a 301): Redirect Rule from `dev.brickbot.ro` to `brickbot.ro`, 301, keeping path and query string.

**To undo:** delete the Route (and the `dev` redirect). Since the CDN move the old site has no images.

### CDN (done 2026-12-31; all 692 files compared with `cdn-next`)
The database stores keys, not URLs, so only the build variables changed.
1. [x] R2 → old bucket → Settings → Custom Domains: remove `cdn.brickbot.ro`.
2. [x] **Purge** the hostname `cdn.brickbot.ro`: Cloudflare keeps the old answers, 404s included, after the domain is removed.
3. [x] R2 → new bucket → Settings → Custom Domains: connect `cdn.brickbot.ro` and wait for **Active**.
4. [x] Check that `https://cdn.brickbot.ro/brand/logo.svg` loads and carries the security headers of the SVG rule.
5. [x] Set `CDN_URL=https://cdn.brickbot.ro` in the root `.env` and in the website, links, CMS, auth, stock and showcase builds, then rebuild all six.
6. [x] **Keep `cdn-next.brickbot.ro` connected.** Emails already sent, link previews and open tabs still load from it, and the email templates point to it.
7. [x] **Cache Rule.** Caching → Cache Rules: "Cache media 1 month" matches hostname equals `cdn.brickbot.ro` and URI Path does not start with `/brand/` or `/external/`. Eligible for cache, **Edge TTL = 1 year** (ignore origin), **Browser TTL = 1 year**. The two folders are left out because their files keep the same name when replaced.

### Search engines, right after the website is live
- [x] Search Console → Sitemaps: submit `https://brickbot.ro/sitemap.xml`. Then URL Inspection → *Request indexing* for `/en/`, `/ro/`, `/en/partners/` and `/ro/parteneri/`. The Change of Address tool is not needed: the domain stays the same.
- [x] Refresh old link previews in Facebook's Sharing Debugger and LinkedIn's Post Inspector.
- [ ] Run `/en/` through Google's Rich Results Test.
- [ ] Check Search Console's Pages report weekly for a month.

### A week later
- [ ] **DNS.** Edit the `brickbot.ro` and `www` records in place to proxied `AAAA` `100::` (they point to Vercel). Don't delete them, and keep the Route.
- [ ] Delete the Vercel project, and later the old R2 bucket.
- [ ] Optional, speed only: a long cache for the website's CSS and JS. Add to `apps/website/public/_headers` (the names under `/_astro/` change with their contents):
  ```
  /_astro/*
    Cache-Control: public, max-age=31536000, immutable
  ```

---

## Content the team needs to gather
- [x] Gallery photos and videos
- [ ] Join page: department texts and photos
- [ ] Timeline milestones
- [ ] Mission / "what drives us" text
- [x] Impact numbers: years active, total awards, people reached, outreach events
- [ ] Onshape links for each robot
- [ ] Sponsor deck PDF
- [ ] Press kit assets and descriptions (EN + RO)
- [x] Event results from before 2019
