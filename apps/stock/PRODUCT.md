# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

BrickBot team members: CNU students (about 13–19) and a few mentors, signed in through auth.brickbot.ro. Every member who holds the `stock` permission can see and change everything (owner, 2026-11-30). Most use happens **on a phone in the workshop** (owner, 2026-11-30): standing at the shelves or the robot, often one-handed, finding a part, taking some out, marking one broken, putting a delivery away. A laptop is used for CSV imports and tidying up.

## Product Purpose

stock.brickbot.ro tracks the team's parts: what they have, how many, where it lives, and whether it is available, in use, broken or still in shipment. It replaces the standalone brick-stock app (Express + SQLite) and keeps all of its functions:

- parts with a name, one type and one **shelf** (owner, 2026-11-30: all parts of a kind live in the same place), counted in four fixed buckets, always the same: Available, In use, Broken, In shipment. The shelf shows on the part's card in the list;
- search across names, types and shelves; filter by type and by status (one row of two selects);
- on an open part, one tap moves pieces with Undo: Take (Available → In use), Return, Mark broken and, for pieces on the way, Arrived;
- add a part; a part that matches an existing one by name and type is merged into it (quantities add up), on add and on edit; a part's shelf is set when it has none, never creates a second part;
- edit a part (name, type, shelf), correct its counts after a recount ("Correct the count": steppers, Save or Discard, asked before anything would lose them), delete it;
- move some of a part's pieces to another bucket, or to the same part under another type (e.g. 2 of 6 servos go from Available to In use);
- types (tags): create, rename and delete; deleting one leaves its parts with no type;
- CSV import (NAME and QTY required; TAG, Status and SHELF optional; missing TAG becomes Misc); each import is a shipment batch; CSV export (NAME, QTY, TAG, Status, Shelf), confirmed before it downloads;
- shipments: list imported batches, set the status of every part in a batch at once (e.g. a delivery arrives: In shipment → Available; a batch with mixed statuses is confirmed first), delete a batch with its parts;
- a change history: who changed what, in the app (owner, 2026-11-30), and in the CMS audit log for admins.

Success: a member in the workshop finds a part and records what they did to it in a couple of taps, and anyone can see who last touched it.

## Positioning

The team's parts shelf, seen through the same control room as the CMS: same club, same working view, a phone-first tool for the workshop.

## Operating Context

- Vite + React SPA in the brick-web monorepo (`apps/stock`), TanStack Router + Query, talking to Supabase directly; Row Level Security enforces the `stock` permission. Session cookie shared on `.brickbot.ro`; unauthenticated visitors go to `auth.brickbot.ro?redirect=…`.
- No server of its own: merge, split, import and batch operations run as Postgres functions so they stay atomic.
- Changes are live immediately (no publish step). Other members' changes appear without a refresh (Supabase Realtime).
- Free tiers only.

## Brand Commitments

Must match the CMS exactly (owner, 2026-11-30): `apps/cms/DESIGN.md` governs, i.e. Arena Lights: exact #FFEC17, black ground, Anek Latin only, the logo mark and BRICKBOT wordmark with the optical nudge from root `CLAUDE.md` §12, concentric squircles, alarm only for errors. Voice: confident teens, plain words, short. English UI only.

## Product Principles

1. **Two taps at the shelf.** Find a part and change its count or status without opening a form.
2. **Know who touched it.** Every change records its author; a part shows its last change.
3. **Never lose stock silently.** Merges, splits and deletes say what happened and can be undone or confirmed.
4. **Same club, working view.** It is the CMS's sibling: same shell, components and type.

## Accessibility & Inclusion

WCAG 2.2 AA. No text under 14px; status is told apart by shape as well as colour. Touch targets at least 44px (48px for the count steppers), keyboard reachable, visible focus, reduced motion respected. Works from 320px wide.
