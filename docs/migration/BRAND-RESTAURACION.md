# Brand spec — «Amar hasta restaurar» (D-042)

> The public-site brand, as built in legacy on 2026-12-15 and owed to the SvelteKit port (S23–S26).
> Port-neutral: the tokens, the season engine and the church facts are plain CSS / dependency-free JS
> the port can lift as-is. Where this conflicts with «La veta» (`PUBLIC-DESIGN.md`, parked S23 branch),
> this document wins.

## 1. The idea

**Iglesia Restauración Divina** — *amar hasta restaurar*. The owner's mark is one continuous line: a
horizon that rises into an arch (a door), holds a cross, and returns to the horizon as a winding road.
That gold horizon line — **la veta** — is the brand's only signature device: grace that joins what
was broken. Everything else stays quiet.

**Laws reviewers check:**

- **Gold joins, it never decorates.** Gold (`--seam`, `--gold-ink`, `--cta-fill`) appears only as the
  seam (≤ 4 per page: under a statement or verse reference, between two sections, or ending under the
  primary CTA), verse references, and the one primary CTA per view. Hubs and tools carry no seam.
- **Dios habla en serif.** Newsreader sets scripture and whole pastoral statements. Geist sets
  everything else. Never a single serif or coloured "accent word" inside a sans headline.
- **Season accents live on night only.** They fail on limestone and on the band.
- Sentence case; no all-caps eyebrows over every heading; no middle-dot meta strings; no "→" glued to
  labels; numerals only for real sequences; one orchestrated motion moment per page.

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
| `--color-night` | `#10262C` | `#08171B` | Menu, footer, intro, spotlight |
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
  `<header id="header" data-tone="over-hero|solid">`. The bar turns to limestone glass past 80px and
  hides while scrolling down past 400px (never with a panel open or focus inside). Desktop ≥ 1181px:
  four mega panels (hover intent 80/160ms, click/keyboard toggle, Esc). ≤ 1180px: `#siteMenu` is a
  full-screen night dialog with its own close button, focus trap, inert page and a reference-counted,
  iOS-safe scroll lock (`js/app/a11y.js`). Nothing that contains `#siteMenu` may be transformed or filtered.
- **Footer** (`src/footer.html`): night; brand, tagline, weekly rhythm, site map, contact, newsletter,
  the wordmark rising out of the bottom edge. Pages end with their own `.closing-cta` band above it.
- **Intro** (`js/app/intro.js`): homepage only, once per tab session (`sessionStorage['ird.intro']`),
  never with reduced motion or a `#hash`; `?intro=1|0` to force/skip. A pre-paint night cover
  (`html.intro::after`) with a 3.2s CSS failsafe. ≈2.6s: the mark's outline traces in gold, fills
  cream, name and tagline rise, the night parts along the horizon; `ird:intro-reveal` starts the hero.
  Skippable (button, Esc, click). There are no navigation wipes anywhere.
- **Motion hooks** (`js/app/motion.js`, `css/utilities/motion.css`): `data-reveal`, `data-rise`
  (whole-phrase mask — never per word, it breaks page translation), `data-lit` (sentences), `data-seam`.
  Content hides only under `html.motion`; a 3s failsafe reveals it if the module never runs.

## 5. Seasons and holidays (`js/lib/seasons.js`, `js/lib/season-content.js`)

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
(Nov 1 → the Sunday after Thanksgiving). Previews: `?temporada=<key>|auto`, `?fecha=YYYY-MM-DD`
(kept for the session). Each key has a name, greeting, line glyph, RVR1960 verse (checked verbatim by
`node scripts/check-verses.mjs`), message and call to action. Tests: `node tests/seasons.test.mjs`.

## 6. Facts

`js/lib/church.js`: Iglesia Restauración Divina, 2601 Clays Mill Rd, Lexington, KY 40503;
(859) 270-8521; contactanos@irdlex.org; Domingo 2:00–4:00 PM adoración (children's ministry the whole
service), Martes 7:00 PM estudio bíblico, Viernes 7:00 PM oración; non-denominational.

## 7. Verify

`node scripts/check-contrast.mjs` · `node scripts/check-verses.mjs` · `npm test` · then the pages
at 360 and 1280, light and dark, reduced motion, and `?temporada=` for each key.
