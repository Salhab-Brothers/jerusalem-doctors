# Chart

Stack: Next.js 16 (App Router), React 19, Tailwind 4, Supabase, Vercel. Arabic, right to left, installable PWA.
Platforms: web only (phone first, desktop admin). Checked at 375, 768, 1280, 1920, light and dark, 200% zoom.
Visits: on

## Top tasks
1. A doctor finds a colleague and reveals their phone or email (/dashboard, search or featured cards).
2. A doctor keeps their own profile and visibility up to date (/profile).
3. An admin reviews and accepts new doctors, then keeps the lists tidy (/admin).

## Users and context
Licensed doctors in Jerusalem, mostly on a phone between patients, Arabic first. Admins are two people, on desktop or phone.

## Brand
- Color: monochrome primary with status colours (warn, info, success, danger) defined in app/globals.css, light and dark.
- Type: IBM Plex Sans (Arabic and Latin), loaded locally.
- Keep: the monochrome look and the logo; the amber "للأطباء فقط" note must stay noticeable (user decision, 2026-12-06).
- Style: none

## Accepted
- decorative-pulse: motion-safe only (reviewing-now dot, skeleton). Khaled, 2026-12-06.
- icon-tile: icon buttons, not decoration. 2026-12-06.
- status-dot: always beside a text label. 2026-12-06.
- placeholder-label: every field has a visible label; the placeholder is only a format example. 2026-12-06.
- focus-removed: tabIndex -1 targets focused by script. 2026-12-06.
- clickable-div: the admin panel backdrop is aria-hidden and Escape plus a Tab trap cover the keyboard; the filter menu list handles keys and Escape (tested in e2e/ui/keyboard.spec.ts). 2026-12-06.
- text-xs on admin metadata, the footer credit, the error digest and aria-hidden arrows. 2026-12-06.
- Repeated names that lead to the same place (header and footer "الخصوصية", stats tab and chip "الأطباء"): one destination, not two actions. 2026-12-06.
- The dashboard's lone featured card takes half the row, like the cards below it: consistent, and a full-width card packs its content to one side. 2026-12-06.
- /profile gap before the help card: the sticky save bar's own slot, only visible in full-page screenshots. 2026-12-06.

## Off limits
- app/(admin) sign-in flow (PR #290): owned by the password-only admin work.
