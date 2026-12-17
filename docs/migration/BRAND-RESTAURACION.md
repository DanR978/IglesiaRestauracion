# Brand spec — «Amar hasta restaurar» (D-042, round 2: D-043)

> The public-site brand, as built in legacy on 2026-12-15 (round 2 after the owner's review: 2026-12-16)
> and owed to the SvelteKit port (S23–S26).
> Port-neutral: the tokens, the season engine and the church facts are plain CSS / dependency-free JS
> the port can lift as-is. Where this conflicts with «La veta» (`PUBLIC-DESIGN.md`, parked S23 branch),
> this document wins.
> Released 2026-12-16 and rolled back 2026-12-17 at the owner's request. It waits on the branch `redesign/brand-restauracion`: to ship it again, open a pull request from that branch to `develop`, then release. Before merging, make sure `sw.js`'s `CACHE_VERSION` (`ird-v16` there) is a number no deploy has used, and build a new rollback branch, because the first one is already merged; [`BRAND-ROLLBACK.md`](BRAND-ROLLBACK.md) has the recipe.

## 1. The idea

**Iglesia Restauración Divina** — *amar hasta restaurar*. The owner's mark is one continuous line: a
horizon that rises into an arch, holds a cross, and returns to the horizon as a winding road.
That gold horizon line — **la veta** — is the brand's only signature device. Everything else stays quiet.

> **Owner decision (2026-12-16):** the parts of the mark carry **no assigned meaning** on the site.
> The door / cross / path / «la veta» readings were our own invention, never the church's; visitors
> are never told what the logo "means". «La veta» is only an internal name for the gold horizon.

**Laws reviewers check:**

- **Gold joins, it never decorates.** Gold (`--seam`, `--gold-ink`, `--cta-fill`) appears only as the
  seam (≤ 4 per page: under a statement or verse reference, between two sections, or ending under the
  primary CTA), verse references, and the one primary CTA per view. Hubs and tools carry no seam.
- **Dios habla en serif.** Newsreader sets scripture and whole pastoral statements. Geist sets
  everything else. Never a single serif or coloured "accent word" inside a sans headline.
- **Season accents live on night only.** They fail on limestone and on the band.
- Sentence case; no all-caps eyebrows over every heading; no middle-dot meta strings; no "→" glued to
  labels; numerals only for real sequences; one orchestrated motion moment per page.
- **Inspired by, never copied from, a reference site** (the owner's round-2 rule). Not ours, and not to be
  ported: full-bleed dark photo heroes with a giant bottom-left headline, scroll-lit paragraphs, offset
  hairline frames, film grain on page sections, a CTA band closing every page, journey/lap/stop toys,
  rotating badges, marquees, sans + serif-tail headlines. Ours: the **arch** (the door in the mark) as the
  window for people and places, **la veta** as the horizon those windows stand on, scripture in serif,
  and the church's own photos with truthful captions.
- **Our photos, truthfully.** Imagery comes from the church's public gallery albums, copied to
  `resources/media/img/<slug>-{640,1280,1920}.webp` by `scripts/media/build-media.mjs`. Alt text says what
  is in the picture; a caption names the real album; nobody is identified who isn't (the preachers in
  vigil photos are not "the pastor"). The thread through them is celebrating Christ in everything —
  worship, prayer, the Word, children, couples, youth, camp, a shared table (Colosenses 3:17).

## 2. The mark

| File | Use |
|---|---|
| `resources/brand/ird-mark-original.svg` | The owner's file. Source of truth. |
| `resources/brand/ird-mark.svg` | Full lockup, `currentColor` (viewBox `0 0 2142 858`). |
| `resources/brand/ird-glyph.svg` | Arch + cross + road crop (viewBox `720 -10 800 870`). |
| `favicon.svg`, `favicon-32.png`, `apple-touch-icon.png`, `icon-192/512(-maskable).png` | Cream glyph on night; small sizes thicken the line with a same-colour stroke. |
| `og-{default,navidad,semana-santa,accion-de-gracias}.png` | 1200×630 share cards. |

Regenerate with `node scripts/brand/build-brand-assets.mjs --playwright <path to playwright/index.mjs>`.
In pages the mark is the `<symbol id="ird-mark">` in the header partial, used via `<use href="#ird-mark">`.

## 3. Tokens (`css/tokens/*`)

| Token | Light | Dark («la vigilia») | Role |
|---|---|---|---|
| `--color-paper` | `#EEF0EA` | `#0E1D21` | Page — Kentucky limestone, cool on purpose |
| `--color-surface` | `#FAFBF8` | `#16292E` | Cards, fields, panels |
| `--color-vellum` | `#F4E8D2` | `#1D3137` | Scripture plates only |
| `--color-text` | `#1F3A42` | `#F1E9DC` | Ink |
| `--color-muted` | `#56605F` | `#B3A898` | Secondary ink |
| `--color-night` | `#10262C` | `#08171B` | Menu, footer, loader, spotlight |
| `--night-ink` / `--night-muted` / `--night-gold` | `#F4E8D2` / `#B9C9CC` / `#E2C08F` | same | Ink on night |
| `--color-band` / `--band-ink` | `#2D4E57` / `#F4E8D2` | `#1D333B` / same | Heritage teal band |
| `--gold-ink` | `#835A22` | `#D9AB66` | Gold as text |
| `--seam` / `--seam-on-night` | `#B07A35` / `#C89858` | `#C89858` | La veta (non-text, ≥ 3:1) |
| `--cta-fill` / `--cta-ink` | `#C89858` / `#241A10` | `#D9AB66` / `#241A10` | The one gold fill |
| `--color-link` | `#2D4E57` | `#8FC1CF` | Inline links |

All pairs are asserted in the three colour blocks by `node scripts/check-contrast.mjs`. Type: one
monotonic `--fs-*` ramp (360→1280px) plus `--fs-5xl` (page titles), `--fs-6xl` (home statement) and
`--fs-mega` (footer wordmark); `--font-sans` (Geist), `--font-serif` (Newsreader), self-hosted in
`/fonts/` (OFL), two preloads. Motion: `--ease-standard` (house curve), `--ease-in-out`,
`--ease-curtain`, `--dur-*` collapsing under reduced motion. Spacing: `--space-section(-tight)`,
`--gutter`, `--container(-wide)`, `--header-h`. Radius adds `--radius-2xl` and `--radius-arch`.

## 4. Chrome contracts

- **Header** (`src/header.html`, `css/sections/header.css`, `js/app/site-nav.js`): host
  `<header id="header">` (ink on every page — heroes are light). The bar turns to limestone glass past 80px and
  hides while scrolling down past 400px (never with a panel open or focus inside). Desktop ≥ 1181px:
  four mega panels (hover intent 80/160ms, click/keyboard toggle, Esc). ≤ 1180px: `#siteMenu` is a
  full-screen night dialog with its own close button, focus trap, inert page and a reference-counted,
  iOS-safe scroll lock (`js/app/a11y.js`). Nothing that contains `#siteMenu` may be transformed or filtered.
- **Footer** (`src/footer.html`): night; brand, tagline, weekly rhythm, site map, contact, newsletter,
  the wordmark rising out of the bottom edge (sized to fit the line at every width). No floating WhatsApp
  button, no mobile action bar, no season pill — the owner removed them.
- **Page hero «el umbral»** (`css/components/page-hero.css`): the title, lead and actions on the page
  (never on a photo); the photo in an arch-topped window (`--radius-arch`) standing on a full-width gold
  horizon (a masked wave line, `--seam`); phones stack text then window. `--plain` without a photo;
  `--hero-focus` positions the photo in the arch.
- **Sunday invitation** (`src/domingo.html`, inlined into `<section id="domingo" class="domingo-band">`):
  where a page ends with an invitation, it is this — when the family next meets (the countdown), where,
  and one primary action. Pages that are tools or already show the countdown end without it.
- **Loader «el hilo»** (`.ird-loader` in `src/header.html`, `css/components/loader.css`,
  `js/app/loader.js`): the mark is *drawn* from the left end to the right end in 2.5 s, held whole
  for 0.6 s, then cleared left to right if the page still isn't ready (4.5 s cycle). What appears is the
  real mark (`#ird-mark`) seen through a mask; the mask's pen (38 units wide) follows the mark's centre
  line, extracted from the owner's SVG by skeletonising it. The line crosses itself once (lower right:
  the arch's foot runs on under the road; the road's right line crosses it into the right horizon), so
  the pen is two passes split on the cross's stem, each limited to its own part of the mark
  (`#ird-zone-1/2`, with the crossing cut along the first stroke's own edges). One pen there showed the
  right horizon's start early, as a stub. The second pass's dash is shifted by the first pass's share
  (75.6%: `ird-draw-late`). The admin boot card uses the same marks (`adm-*`, `auth-animation.css`).
  The pre-paint boot gate (in every head) covers a session's first page, a page reached by an internal
  link (`sessionStorage['ird.nav']`, so the next page continues the same drawing) and back/forward;
  `pagehide`/`pageshow` cover the bfcache. It lifts only when the page is ready (fonts + hero image,
  2.6 s cap) *and* the mark is whole; CSS failsafe; never under reduced motion; `?loader=0|1`.
  Announces `ird:loaded` (the hero's `data-rise="hero"` waits for it).
- **Service countdown** (`js/components/countdown.js` on `js/lib/service-clock.js`): to the next start
  of a weekly service in church time (DST-safe), "Estamos reunidos ahora" during it with an optional
  live link, and la veta filling across the week since the last one ended. Spanish labels, a spoken
  summary for screen readers each minute, paused while the tab is hidden. Tests:
  `node tests/service-clock.test.mjs`.
- **Motion hooks** (`js/app/motion.js`, `css/utilities/motion.css`): `data-reveal`, `data-rise`
  (whole-phrase mask — never per word, it breaks page translation), `data-seam`.
  Content hides only under `html.motion`; a 3s failsafe reveals it if the module never runs.

## 5. Signature pages

- **«¿Por qué Restauración?»** (Quiénes somos): explains the *name*, not the logo — "Porque eso
  hace Dios: vuelve a poner en su lugar lo que se rompió." Four lines complete «Dios restaura…» (el
  corazón, el gozo, los años perdidos, todas las cosas), each with its verse (Salmos 147:3, 51:12,
  Joel 2:25, Hechos 3:21); each line starts cracked along a jagged split and mends as it reaches the
  reader (two aria-hidden copies, then the real text). It ends on the whole mark with its horizon in
  gold (a sweep, left to right) and «Amar hasta restaurar». No pinning; still under reduced motion.
- **«Una familia de muchas naciones»** (Quiénes somos, `src/naciones.html`): a night band, the call to
  be one family of all nations beside Efesios 2:19. The owner removed the map, then the interactive
  globe and its country picker (2026-12-16); text only.
- **Pide oración** (`/oracion/`): why we pray for each person by name, a step-by-step request (topics,
  the need, optional name and contact) sent privately through `contact-submit` with `kind: "oracion"`,
  a guided Lord's Prayer, and the countdown to Friday's prayer service.
- **Events**: compact agenda rows (date tile, title, when, place only if not at the church, small flyer)
  — four events in the space one card used to take.

## 6. Seasons and holidays (`js/lib/seasons.js`, `js/lib/season-content.js`)

Church time (America/New_York), UTC date arithmetic. Seasons: invierno (Dec 21), primavera (Mar 20),
verano (Jun 21), otoño (Sep 22). Holidays (E = Easter, computus):

| Key | Window | Core days |
|---|---|---|
| `ano-nuevo` | Dec 31 – Jan 5 | Dec 31, Jan 1 |
| `reyes` | Jan 6 | Jan 6 |
| `semana-santa` | E−7 … E−1 | Ramos, Jueves, Viernes |
| `resurreccion` | E … E+6 | E |
| `pentecostes` | E+43 … E+49 | E+49 |
| `dia-madres` | week to the US 2nd Sunday of May, stretched to include May 10 | that Sunday, May 10 |
| `dia-padre` | week to the 3rd Sunday of June | that Sunday |
| `accion-de-gracias` | Mon–Sun around the 4th Thursday of Nov | the Thursday |
| `adviento` | 1st Sunday of Advent … Dec 23 | — |
| `navidad` | Dec 24 – 30 | Dec 24, 25 |

A holiday's core day beats another's lead-up window; otherwise precedence (navidad, año nuevo, reyes,
resurrección, semana santa, pentecostés, madres, padre, acción de gracias, adviento). The chrome
promotes `/navidad/` (Advent → Jan 6), `/semana-santa/` (E−14 … E+6) and `/accion-de-gracias/`
(Nov 1 → the Sunday after Thanksgiving) through the homepage spotlight. Previews: `?temporada=<key>|auto`, `?fecha=YYYY-MM-DD`
(kept for the session). Each key has a name, greeting, line glyph, RVR1960 verse (checked verbatim by
`node scripts/check-verses.mjs`), message and call to action. Tests: `node tests/seasons.test.mjs`.

## 7. Facts

`js/lib/church.js`: Iglesia Restauración Divina, 2601 Clays Mill Rd, Lexington, KY 40503;
(859) 270-8521; contactanos@irdlex.org; Domingo 2:00–4:00 PM adoración (children's ministry the whole
service), Martes 7:00 PM estudio bíblico, Viernes 7:00 PM oración; non-denominational.

## 8. Verify

`node scripts/check-contrast.mjs` · `node scripts/check-verses.mjs` · `npm test` ·
`npm run test:layout` (every page at 320–1440, light and dark: icon centring, overflow, edges, overlaps,
gutters) · then the pages by eye at 360 and 1280, light and dark, reduced motion, and `?temporada=` for
each key.
