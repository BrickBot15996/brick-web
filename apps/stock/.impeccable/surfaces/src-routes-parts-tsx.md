---
version: 1
slug: "src-routes-parts-tsx"
primary_target: "src/routes/parts.tsx"
related_targets: ["src/components/Shell.tsx","src/components/PartSheet.tsx"]
---

MODE: operate
FORM: "One part, four buckets" (seed:cdc7b6b362f08dc3), locked by the owner 2026-11-30. Updated by the owner 2026-11-30: the four buckets are fixed and keyed by status only, and a part has one shelf shown on its card. Sketch: .impeccable/mocks/decision/status-bars.html
WORLD: inherited from apps/cms/DESIGN.md unchanged (Arena Lights working view). No new tokens.
FIRST VIEWPORT (phone): CMS phone top bar (logo, "Stock", ghost Add part, menu); search; type chips with counts; a lamp legend (Available solid, In use ring, Broken faint, Shipping dashed); count caption; part rows = name (Item), total (Expanded 800, right), Condensed meta line = a shelf badge (Tag-shaped: Raised Board, inset hairline, tiny SHELF caption + the value in Expanded 800 ink; absent without a shelf) then TYPE, a 22px segmented bar of the four buckets with each bucket's count printed inside its segment (owner, 2026-11-30); empty buckets omitted, 28px minimum segment.
SIGNATURE: the bucket sheet. Tapping a part opens a bottom sheet (desktop: the right-hand detail panel of the CMS list→editor) with the four fixed rows (Available, In use, Broken, In shipment; zeros included): lamp, label, count, 48px −/+ steppers; the header reads "N total · TYPE · Shelf B1". "Move…" moves N pieces to another status and/or type; "Edit part" changes name, type and shelf. Counts save on Save; an Undo toast follows every save.
DESKTOP: CMS shell with rail (Parts, Shipments, Types, History); master-detail at ≥1100px: 380px parts list beside the part panel.
STATES: empty shelf, no search results, a part with 0 pieces, offline/error (alarm), realtime update from a teammate (row flashes its lamp once), import errors per CSV row.
