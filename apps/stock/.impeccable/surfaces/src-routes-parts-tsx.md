---
version: 1
slug: "src-routes-parts-tsx"
primary_target: "src/routes/parts.tsx"
related_targets: ["src/components/Shell.tsx","src/components/PartSheet.tsx"]
---

MODE: operate
FORM: "One part, four buckets" (seed:cdc7b6b362f08dc3), locked by the owner 2026-11-30. Updated by the owner 2026-11-30: the four buckets are fixed and keyed by status only, and a part has one shelf shown on its card. Sketch: .impeccable/mocks/decision/status-bars.html
WORLD: inherited from apps/cms/DESIGN.md unchanged (Arena Lights working view). No new tokens.
FIRST VIEWPORT (phone): top bar; sticky search; one row of two selects (Type, Status) with counts; part rows = name, total, shelf and type, then a status line (dot available, ring in use, cross broken, dashed box in shipment; only non-zero, each with its words). (2026-12-24 overhaul; replaces the chips, legend and segmented bar.)
SIGNATURE: the part sheet (desktop: the right-hand panel). A "How many" stepper and big Take / Return / Mark broken / Arrived buttons that move pieces at once, with Undo; the four counts, large and read-only; "Correct the count" turns them into steppers with Save/Discard; then Other move, Edit part, Delete part.
DESKTOP: CMS shell with rail (Parts, Shipments, Types, History); master-detail at ≥1100px: 380px parts list beside the part panel.
STATES: empty shelf, no search results, a part with 0 pieces, offline/error (alarm), realtime update from a teammate (row flashes its lamp once), import errors per CSV row.
