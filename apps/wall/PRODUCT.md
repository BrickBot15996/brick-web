# BrickBot Wall (prototype)

A donation site for individuals, meant to replace the catalogue (`apps/donate`). Every donation becomes bricks on one public wall.

**Status:** prototype. Sample donors, a fake payment, pieces kept in `localStorage`. Nothing is sent anywhere.

## Decisions (owner, 2026-12-23)
- No goals, sections to fill or challenges to unlock. The wall only grows and never resets; a season is a new layer.
- All bricks have one size and one price. Giving more means a bigger canvas: big letters take one brick each, and patterns stretch across the piece.
- Design first, pay last. The size of the piece is the amount control. Making it smaller is as easy as making it bigger; no countdowns, no guilt.
- Nothing physical in return (no printed wall, no 3D-printed bricks), so it stays a donation. Say "your donation appears as 6 bricks", never "buy bricks".
- Patterns come from our own set, no free drawing or uploads. Big letters and messages will need a member's approval before others see them.

## Open
- Price per brick (25 RON / €5 here), and whether the accountant agrees the wall is a symbolic thank-you.
- Backend: Stripe, storage, moderation, live updates.
