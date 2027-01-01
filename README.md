<p align="center">
  <a href="https://brickbot.ro"><img src="docs/readme/header.svg" width="100%" alt="BrickBot, FIRST Tech Challenge team #15996. We build our future Brick by Brick!"></a>
</p>

<p align="center">
  <a href="https://brickbot.ro"><b>Website</b></a> ·
  <a href="https://links.brickbot.ro"><b>Links</b></a> ·
  <a href="https://apps.brickbot.ro"><b>Try the demos</b></a> ·
  <a href="https://instagram.com/brickbotcnu"><b>Instagram</b></a> ·
  <a href="mailto:contact@brickbot.ro"><b>Contact</b></a>
</p>

# brick-web

This is the web platform of **BrickBot**, the FIRST Tech Challenge robotics team of "Unirea" National College in Focșani, Romania. It holds our public website, the CMS behind it, our parts inventory and the accounts that tie them together, all running on free tiers.

<p align="center">
  <a href="https://brickbot.ro">
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcset="apps/showcase/public/shots/website-1440.webp">
      <img src="docs/readme/website.webp" width="880" alt="The brickbot.ro homepage: our robot in 3D turns around, then launches a ball">
    </picture>
  </a>
</p>

## The apps

| App | Live at | What it does | Built with |
|---|---|---|---|
| [`website`](apps/website) | [brickbot.ro](https://brickbot.ro) | The public site in English and Romanian, with our robot in 3D and results from FTC Events | Astro, three.js |
| [`links`](apps/links) | [links.brickbot.ro](https://links.brickbot.ro) | The page our social media bios link to | Astro |
| [`cms`](apps/cms) | cms.brickbot.ro · [demo](https://apps.brickbot.ro/cms/) | Edits everything on the website and links page; manages members and permissions | React, TanStack, Tiptap |
| [`stock`](apps/stock) | stock.brickbot.ro · [demo](https://apps.brickbot.ro/stock/) | Tracks which parts we have, where they are and who moved them | React, Supabase Realtime |
| [`auth`](apps/auth) | auth.brickbot.ro · [demo](https://apps.brickbot.ro/auth/) | One sign-in for the team's apps, and the MCP server for members' AI assistants | React, Supabase Auth |
| [`showcase`](apps/showcase) | [apps.brickbot.ro](https://apps.brickbot.ro) | Presents the apps and hosts the demos | Astro |

The CMS, Stock and sign-in are for team members only. Their demos are open to anyone and run on sample data; the sign-in details are on [apps.brickbot.ro](https://apps.brickbot.ro).

<table>
  <tr>
    <td width="50%"><a href="https://apps.brickbot.ro/cms/"><img src="apps/showcase/public/shots/cms-800.webp" alt="The CMS, editing a project in English and Romanian side by side"></a></td>
    <td width="50%"><a href="https://apps.brickbot.ro/stock/"><img src="apps/showcase/public/shots/stock-800.webp" alt="Stock, the parts inventory"></a></td>
  </tr>
  <tr>
    <td align="center"><b>CMS</b></td>
    <td align="center"><b>Stock</b></td>
  </tr>
</table>

## How it works

The public sites are static: they read their content from Supabase once, when they are built. Pressing **Publish** in the CMS starts a new build, which is live a minute or two later.

```mermaid
flowchart LR
  member([Team member]) --> cms[CMS]
  cms -- saves --> db[(Supabase)]
  cms -- uploads --> cdn[(Cloudflare R2)]
  cms -- Publish --> build[Build]
  cron[Scheduler] -- daily --> build
  db -- content --> build
  ftc[FTC Events API] -- results --> build
  build --> sites[Website and Links]
  cdn -- photos and files --> sites
  sites --> visitor([Visitor])
```

- **Hosting:** every app is served by Cloudflare Workers as static files.
- **Security:** the CMS and Stock talk to the database directly, and Postgres row-level security decides what each member can read or change.
- **Scheduler:** it rebuilds only the website, daily and more often in competition season, to publish scheduled posts and fetch new results.

## Run it locally

You need [Node](https://nodejs.org) 22.18 or newer and [pnpm](https://pnpm.io).

```bash
git clone https://github.com/BrickBot15996/brick-web.git
cd brick-web
pnpm install
```

**CMS, Stock and sign-in** start on sample data, with no accounts or keys:

```bash
pnpm --filter @brickbot/cms dev      # http://127.0.0.1:5173
pnpm --filter @brickbot/auth dev     # http://127.0.0.1:5174
pnpm --filter @brickbot/stock dev    # http://127.0.0.1:5175
```

**Website and Links** need a database to read from. With [Docker](https://www.docker.com) and the [Supabase CLI](https://supabase.com/docs/guides/local-development) installed:

```bash
cp .env.example .env
supabase start                       # creates the database and its starting content
supabase status -o env               # copy ANON_KEY into SUPABASE_DEV_ANON_KEY in .env

pnpm --filter @brickbot/website dev  # http://127.0.0.1:4321
pnpm --filter @brickbot/links dev    # http://127.0.0.1:4322
```

Run the tests with `pnpm -r test`, and the database tests with `supabase test db` while the local stack is running.

## What's where

```
apps/         the six apps above, plus scheduler (the cron job that rebuilds the website)
packages/
  ui/         shared design: fonts, colours, components
  content/    reads and validates the content for the public sites
  supabase/   typed database client and the shared session
supabase/     migrations, Edge Functions, email templates, database tests
assets/       brand files, CAD exports, robot decals
docs/         technical documentation
```

`apps/wall` is a prototype. `apps/donate` and `apps/fx` belong to a donation site we no longer run.

| Read this | For |
|---|---|
| [`CLAUDE.md`](CLAUDE.md) | The full spec: every page, decision and brand rule |
| [`docs/backend.md`](docs/backend.md) | Database, permissions, Edge Functions, publishing, local development |
| [`SETUP.md`](SETUP.md) | Accounts, keys and deployment |
| [`packages/ui`](packages/ui/README.md) | Using the shared design in an app |

Work happens on `dev`. `main` is what's live: every push to it deploys.

## Support the team

BrickBot is run by students. If you'd like to help us build the next robot, you can [donate](https://brickbot.ro/en/donate) or [become a partner](https://brickbot.ro/en/partners).
