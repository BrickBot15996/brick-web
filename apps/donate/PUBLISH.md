# Publishing donate.brickbot.ro

What to do to take the donation site from `dev.donate.brickbot.ro` to its public address, `donate.brickbot.ro`.

The donate site launches **before** the main website moves from the old Vercel project to `brickbot.ro`
(SETUP.md §3 "Cutover"). Most of the decisions below come from that order. The one-time account setup
(Workers Builds, Stripe, webhooks, the rate Worker) is in SETUP.md "Donation site". This file covers only the
launch itself and what to check afterwards.

## 1. Before launch: decide

- [ ] **Where the links to the website point (`SITE_URL`).** The donate site links to the website in five places:
  - the footer: the website, Terms and Privacy;
  - the "For companies" button: Partner with us;
  - the `NGO` structured data: `url`;
  - the no-JavaScript fallback of every Donate button: the short URL `/stripe`.

  The build variable `SITE_URL` sets all five. Today it is `https://dev.brickbot.ro`, which shows the development banner and is not indexed. Options:
  - Keep `https://dev.brickbot.ro` until the website cutover. It works, but public donors land on a site marked "Development version".
  - Use `https://brickbot.ro`. The links then go to the **old** site until the cutover, so check each link resolves there first, especially Terms (`/en/terms`, `/ro/termeni-si-conditii`), Privacy (`/en/privacy`, `/ro/politica-de-confidentialitate`), `/en/partners` and `/stripe`. Any that don't exist on the old site will 404.
- [ ] **Terms and Privacy must be reachable** wherever `SITE_URL` points. A site that takes payments needs both, and the footer only links to them.
- [ ] **Card payments.** Until Stripe is set up (SETUP.md "Donation site"), every Donate button fails with "We could not start the payment… use a bank transfer below". Either launch only after the Stripe steps, including the live-mode keys, or launch with bank transfer as the only working method and accept that error message.

## 2. Launch

1. **Custom domain.** Workers & Pages → `brickbot-donate` → Settings → Domains & Routes → add `donate.brickbot.ro`. Keep `dev.donate.brickbot.ro` until the new domain is checked.
2. **Build variables** (Workers & Pages → `brickbot-donate` → Settings → Build → Variables):
   - `DONATE_URL=https://donate.brickbot.ro`. **This is the switch that turns indexing on.** Only a build for exactly this host has no `noindex`, no development banner, `robots.txt` with `Allow: /`, and a `sitemap.xml`.
   - `SITE_URL`: as decided in §1.
   - `CDN_URL=https://cdn-next.brickbot.ro`: **keep it.** The new media (including `brand/logo.svg`, used by the favicon, the logo and the structured data) exists only at `cdn-next` until the website cutover moves the bucket to `cdn.brickbot.ro`. Change it then, together with every other app (SETUP.md §3, "Move `cdn.brickbot.ro`", step 3).
   - `CF_BEACON_TOKEN`: the Web Analytics token for `donate.brickbot.ro`. Add the site in Cloudflare → Web Analytics first; the token for the dev host does not count the new one.
3. **Supabase Edge Function secret** `DONATE_URL=https://donate.brickbot.ro`, then redeploy the function that reads it: `supabase functions deploy donate --no-verify-jwt`. It builds Stripe's success and cancel links from it.
4. **Stripe** (when card payments go live): the live-mode keys and live webhook endpoint replace the test ones (SETUP.md "Go live"). The RON requirement in CLAUDE.md §2 "Donations" applies.
5. **Rebuild** the Worker (push to `main`, or *Retry deployment*), so the new variables take effect.

## 3. After launch: check

Run these against `https://donate.brickbot.ro`:

- [ ] `curl -sI https://donate.brickbot.ro/en/` shows **no** `X-Robots-Tag` header, and the page source has no `<meta name="robots" content="noindex…">` and no development banner.
- [ ] The bare domain picks the language (`worker/index.ts`, the website's Worker reused):
  - `curl -sI -H 'Accept-Language: ro-RO,ro;q=0.9' https://donate.brickbot.ro/` answers `302` to `/ro/`;
  - the same request without the header answers `302` to `/en/`.
  - Link-preview bots (WhatsApp, Facebook, Discord) usually send no language or English, so a shared bare link mostly previews in English. Share `donate.brickbot.ro/ro/` with Romanian audiences to get the Romanian preview.
- [ ] `https://donate.brickbot.ro/robots.txt` says `Allow: /`, and `https://donate.brickbot.ro/sitemap.xml` answers 200 and lists `/en/` and `/ro/`.
- [ ] The thank-you pages stay `noindex` (on purpose).
- [ ] Logo, photos and fonts load, and the browser console shows no CORS errors. R2 CORS already allows `https://donate.brickbot.ro`.
- [ ] The structured data validates: paste `https://donate.brickbot.ro/en/` into Google's Rich Results Test or validator.schema.org and expect one `NGO` with a `DonateAction`. Its `logo` points at `cdn-next` until the CDN move (see above).
- [ ] The Romanian page shows prices in RON and "Curs BNR: …" with a recent date. The `brickbot-fx` Worker must be running (SETUP.md).
- [ ] A test donation (Stripe test mode, card `4242 4242 4242 4242`) adds a row to `donations`, and the totals on the page update. Only once Stripe exists.
- [ ] CMS → Publish → *Donate site* triggers a rebuild. This needs `DEPLOY_HOOK_DONATE` (SETUP.md "Deploy hook").
- [ ] Every link in the footer and the "For companies" button opens a page that exists (see §1).
- [ ] Web Analytics shows the first visits for `donate.brickbot.ro`.
- [ ] Google Search Console: add `donate.brickbot.ro` (or the `brickbot.ro` domain property, which covers it) and submit `https://donate.brickbot.ro/sitemap.xml`.

## 4. Later, at the website cutover

- [ ] `CDN_URL=https://cdn.brickbot.ro` in this Worker too, then rebuild (SETUP.md §3).
- [ ] `SITE_URL=https://brickbot.ro`, if §1 kept the dev address.
- [ ] Remove the `dev.donate.brickbot.ro` custom domain, if it is no longer wanted.
