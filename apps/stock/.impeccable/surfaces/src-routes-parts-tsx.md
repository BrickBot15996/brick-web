---
version: 1
slug: "src-routes-parts-tsx"
primary_target: "src/routes/parts.tsx"
related_targets: ["src/components/Shell.tsx","src/components/PartSheet.tsx"]
---

MODE: operate
FORM: "One part, four buckets" (seed:cdc7b6b362f08dc3), locked by the owner 2026-11-30. Sketch: .impeccable/mocks/decision/status-bars.html
WORLD: inherited from apps/cms/DESIGN.md unchanged (Arena Lights working view). No new tokens.
FIRST VIEWPORT (phone): CMS phone top bar (logo, "Stock", ghost Add part, menu); search; type chips with counts; a lamp legend (Available solid, In use ring, Broken faint, Shipping dashed); count caption; part rows = name (Item), total (Expanded 800, right), Condensed meta TYPE · LOCATION, a 22px segmented bar of the four buckets with each bucket's count printed inside its segment (owner, 2026-11-30); empty buckets omitted, 28px minimum segment.
SIGNATURE: the bucket sheet. Tapping a part opens a bottom sheet (desktop: the right-hand detail panel of the CMS list→editor) with one row per bucket: lamp, label, location note, count, 48px −/+ steppers; "Move…" (the old split) moves N pieces to another bucket/location/type. Counts save on Save; an Undo toast follows every save.
DESKTOP: CMS shell with rail (Parts, Shipments, Types, History); master-detail at ≥1100px: 380px parts list beside the part panel.
STATES: empty shelf, no search results, a part with 0 pieces, offline/error (alarm), realtime update from a teammate (row flashes its lamp once), import errors per CSV row.
