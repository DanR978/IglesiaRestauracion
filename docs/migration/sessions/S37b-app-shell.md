# Session S37b — The admin as a native app: tab bar, Más, large titles, lists, cache, install

**Stream:** admin
**Depends on:** S37 (the shell), S38 (`session` / `perms`), S41 (Inicio), S45 (Mi cuenta), PR-C2's primitives (`ActionSheet`, `ConfirmHost`, `Avatar`, `Icon`)   **PR:** not opened yet   **Branch:** `migrate/S37b-app-shell` (off `develop` at `2bf1ed7`)
**Status:** 🟨 built on the branch — held for review (not merged, not pushed)

## Goal (one sentence)
Make the new admin look, move and load like an installed app on a phone — and stay a sidebar app on a desktop — before the remaining tabs (S42–S63) are built on top of it (D-045).

## Why now
The owner asked for the admin to be "app performant and app look alike in all aspects" (2026-12-17). Every tab still to port renders inside this shell and is built from its lists, headers and data layer, so the foundation comes first: S42 and later build on it instead of being reworked afterwards.

## In scope
- The shell (`web/src/lib/components/admin/shell/`): `shell.ts` (tab layout, page motion, bar colour), `AdminShell`, `Topbar`, `Sidebar` (desktop only), the new `TabBar`, `PageHeader` (large title), `page-title.svelte.ts` (collapsed flag), `sign-out.svelte.ts` (`askToSignOut`).
- New primitives: `web/src/lib/components/ListGroup.svelte`, `ListRow.svelte`.
- New page: `web/src/routes/(admin)/admin/(app)/mas/+page.svelte` (`ROUTES.more`).
- Data layer: `web/src/lib/stores/query.svelte.ts` (replaces S41's `card-read.svelte.ts`); Inicio moved onto it.
- Install: `web/src/routes/(admin)/admin/manifest.webmanifest/+server.ts`, `web/static/icons/*`, `web/src/service-worker/` (+ its tsconfig), the admin layout's head and worker registration, `vite.config.ts` (`serviceWorker.register: false`), `tsconfig.json` (exclude), `package.json` `check`.
- Tests and gates: the shell's component and e2e specs, new unit / component / e2e specs, the Playwright configs, `budget.json` (one new page).

## Out of scope (do NOT touch)
- Legacy files (the legacy `sw.js` already skips `/app/admin/`), the database, every unported tab (S42+).
- The public pages' chrome and their worker (S35).

## What changed

### Phone navigation (≤900px)
- **A bottom tab bar replaces the drawer.** Up to five slots: the account's most-used ported places in `TAB_PRIORITY` order (Inicio, Calendario, Registros, Tesorería, Discipulado, Galería, Próximos, …), and **Más** in the last slot when more places exist than fit, or when the legacy panel still serves some (`tabsFor`). Mi cuenta is never a tab. Long labels get one word (`TAB_LABELS`: Registraciones → Registros, Configuración → Ajustes). Tabs are links with `aria-current`, a filled glyph and the word; the bar is a mostly opaque material (92% surface under a blur — at 82% bold figures read through its labels; solid under reduced transparency), pads the home indicator, and fetches every tab's code as soon as it renders (`data-sveltekit-preload-code="eager"`). Tapping the open tab scrolls its page to the top.
- **Más** (`/admin/mas/`) lists the places that did not fit, grouped as the sidebar groups them, then **En el panel actual** (each legacy place opens the legacy panel by a full page load — it has no per-section URLs), then **Cuenta** (Mi cuenta, Cerrar sesión).
- **The account is behind the avatar.** The top bar's trailing avatar button opens the action sheet: Mi cuenta, Abrir panel actual (while anything is unported), Cerrar sesión. Its name is hidden text, not `aria-label` (WCAG 2.5.3 — the initials are visible text).
- **Large title → compact bar title.** At ≤900px the page's h1 is `--fs-2xl`; once it scrolls under the bar (an `IntersectionObserver` in `PageHeader`), the bar fades the title in. At the top the bar shows nothing but the avatar.
- **Focus never rests behind a bar** (WCAG 2.4.11). `scroll-padding-bottom` — the tab bar's height with its 1px rule, `--adm-tabbar-h`, the same value the column keeps free at its end — joins the topbar's `scroll-padding-top`. WebKit ignores both when focus lands on an element already on screen, so `AdminShell`'s `keepFocusClear` (focusin on `<main>`, the next frame) brings such an element out with `scrollIntoView({ block: 'nearest' })`, which WebKit does pad (G-060). This also closes the same gap under the sticky topbar on desktop Safari.
- **Desktop is unchanged in kind:** the sidebar with groups, the legacy link and the account footer; no tab bar, no avatar button.

### Motion
`pageMotion(from, to)` decides push / pop / none; `AdminShell` runs it through `onNavigate` + `document.startViewTransition` only at ≤900px, only where the browser has view transitions and only without reduced motion. Switching tabs never moves (HIG: rare motion on frequent interactions). Going deeper inside a section, or from Más into a place it lists, slides the content column in from the trailing edge with the page underneath drifting a third as far; coming back is the reverse. The bars hold still (their own `view-transition-name`s). Pressed rows and tabs tint at once (`:active`), no motion.

### Lists
`ListGroup` (a section named by its small heading, a rounded panel, an optional footer that describes the list, optional sticky heading for a long log) and `ListRow` (a link with a chevron, an external link with the leave-the-app glyph, a button with a busy state, or a static row; leading icon tile or snippet, detail line, trailing value or control, a danger tone that keeps its words). Hairlines between rows are inset past the leading column. These are what S42's Actividad (day groups) and Configuración (switch rows) are built from.

### Data that outlives the page
`Query` (`#lib/stores/query.svelte.ts`) keeps each read by key after the page unmounts: showing a page again shows the last answer at once and re-reads only when it is older than 30 s, behind the content (stale-while-revalidate); requests for one key in flight are shared; answers belong to the account that read them; `set()` / `update()` show an optimistic save and return its undo; `invalidate(prefix)` marks related answers stale after a write. It keeps every CardRead rule (null until the first answer, newest load wins, a failed background refresh keeps good data, Retry shows its failure, a throw becomes the generic error) and replaces it. Inicio now comes back instantly from another tab.

### Installable
- `manifest.webmanifest` (prerendered under `/app/admin/`): standalone, `id` / `start_url` / `scope` = the admin, theme `#394548`, icons from `static/icons/` — the church logo on white in a square (180, 192, 512, maskable 512 inside the safe circle), rendered from the stored logo, which is 1280×1971 and was being letterboxed (G-059).
- The admin layout links it with `apple-touch-icon`, `apple-mobile-web-app-*`, a `theme-color` that follows the admin's own theme (the top bar's `--color-dark`, held in step by a test) and `viewport-fit=cover` (a second viewport `<meta>`; the public pages keep theirs).
- **A worker for the admin only** (`src/service-worker/`, registered by the admin layout with scope `/app/admin/`, never in dev): the build's content-hashed files cache-first, as they are used; pages network-first with the last copy (or any admin shell) offline; everything else — Supabase, the CDN, `version.json` — untouched. No `skipWaiting`; on taking over it drops the files the build no longer has.

## Approved behaviour diffs (review these)
| Before (S37) | Now | Why |
|---|---|---|
| ≤900px: burger → a drawer with the whole nav, the legacy link and the account | a tab bar (≤5) + Más + the avatar's account menu | D-045: the platform's own navigation; the drawer hid every place behind two taps |
| the bar always showed the page title | the title appears once the large title scrolls away | the large title already says it at the top |
| sidebar logout had its own confirm wiring | one `askToSignOut()` for the sidebar, the account menu and Más | three callers |
| Inicio re-read every card on each visit (skeletons) | last figures at once, refreshed behind them when stale | instant tab switches |
| no manifest, no icons, no worker for `/app` | installable admin; hashed files from the worker's cache | app launch speed; Pages lets the browser keep files 10 min |

## Decisions and deviations (with the reason)
1. **Tabs by priority, not by registry order.** A treasurer gets Inicio, Calendario, Tesorería, Próximos; a developer gets the four busiest places + Más. The priority list is one constant in `shell.ts` and is unit-tested per role.
2. **"Más" is a page, not a sheet.** Tabs navigate, never act (HIG tab-bars); a page also gives every unported place a visible home and a Back target.
3. **Legacy rows all open `/admin/`.** The legacy panel's URL parsing only knows the sign-in flows, so a per-section link would be a lie; the footer says where they open.
4. **The worker registers from the admin layout, not Kit.** Kit's default registers it on every page; the public pages are not the admin's to cache (asserted in `pwa.spec.ts`).
5. **Nothing is precached.** Precaching the build at install would download every admin chunk on the first visit; caching as files are used costs nothing extra.
6. **`ListGroup` renders its heading as three plain tags**, not `<svelte:element>` — the dynamic element with a dynamic `id` pulled Svelte's attribute-spreading runtime into the chunk every page loads (+1.2 kB on `/`; G-057).
7. **`clearQueries()` is exported for tests** (one module instance per test file); nothing in the app calls it — sign-out leaves by a full page load.

## Test counts
| Suite | Before | After |
|---|---|---|
| `unit/card-read` → `unit/stores/query` | 7 | 22 |
| `unit/admin-shell` | 13 | 28 |
| `unit/auth/session` (ROUTES) | — | `more` added |
| `component/AdminShell` | 27 (10 drawer) | 25 (8 phone layout) |
| `component/ListGroup` (new) · `component/MorePage` (new) | — | 8 · 5 |
| `component/Inicio` | 25 | 25 (cache cleared between tests) |
| `e2e/admin-shell` | 17 × 4 | 16 × 4 (6 phone-app tests replace 7 drawer tests) |
| `e2e/admin-reload` · `e2e/build-head` | every admin route listed | `/admin/mas/` added to both lists (a reload case; the CSP / noindex checks) |
| `e2e/admin-cuenta` | the leave-guard link appended to `<main>` | prepended: the end of `<main>` is under the tab bar at ≤900px |
| `e2e-app/pwa` (new, Chromium) | — | 4 |
| `e2e-app/base-path` Google callback | expected "Protege tu cuenta" (stale: fails on develop `2bf1ed7`) | expects Inicio — enrolment is optional (D-033 as amended), as `e2e/admin-acceso` already says |

## Verification gate
```
[ ]  1. Install clean     not re-run (lockfile unchanged)
[x]  2. Typecheck         npm run check → 893 FILES 0 ERRORS 0 WARNINGS, then tsc -p src/service-worker clean
[x]  3. Lint / format     npx eslint . → exit 0 · prettier --check on every changed file → pass
                          (the whole-tree check flags ~430 untouched files on this Windows checkout:
                          CRLF from core.autocrlf, G-025; CI on Linux is unaffected)
[~]  4. Unit tests        npm run test → 134 passed | 2 skipped files · 3406 passed | 4 skipped · 1 failed:
                          activity-format "has a phrase for each of them" — `event_presets` (audited since
                          de5d00f on develop) has no phrase. Fails on develop too; S42 (Actividad) owns it.
[x]  6. Build             npm run build → done; build/admin/mas/index.html, build/admin/manifest.webmanifest,
                          build/service-worker.js (160 hashed files listed)
[x]  8. Legacy untouched  only web/**, MIGRATION.md, docs/migration/**
[x] 12. Secrets/PII clean no keys; invented names, example.org addresses, synthetic UUIDs
[x] 13. Ledger updated    D-045, G-057–G-060, board, Current state, ROADMAP row
[x] 14. E2E               main config, 4 projects, full run: 1620 passed | 16 skipped | 11 failed — all
                          load on 4 workers: 7 page.goto timeouts (30 s) on Mobile Chrome kit pages and 4 kit
                          LCPs at 2.51–2.6 s against 2.5 s. Those specs again: 175/175 (Mobile Chrome);
                          perf.spec alone 37/37 (`/` LCP 2.1 s; `/admin/` 9.0 s, recorded only — S37 had
                          9.1 s, S39 landmine 1). The run before caught three real ones, fixed: admin-reload
                          and build-head did not list /admin/mas/; admin-cuenta's test link sat under the bar.
                          /app config (playwright.app.config.ts): 106 passed | 8 skipped (pwa.spec is
                          Chromium-only). Fixed: the pwa head test compares the icon link's resolved path
                          (asset() is absolute in the browser); base-path's Google test (stale, see counts).
[x] 15. axe               admin-shell desktop light/dark and Más with the tab bar at 360px light/dark, all
                          4 projects; admin-cuenta light/dark; a11y.spec (kit) — no serious or critical.
                          Found and fixed on the way: label-content-name-mismatch on the avatar button.
[x] 17. Budget            36 pages within budget. `/` 42.0 kB vs 41.9 kB on develop (+0.1 kB: two more
                          routes in Kit's route table); `/admin/` 154.9 kB vs 152.7 kB. New baseline:
                          `/admin/mas/` 149268 B (now 146.0 kB, +0.2%). No other entry changed.
[x] 19. Security          the worker never touches Supabase or another origin; no API response is cached;
                          scope is the admin; CSP unchanged (manifest and worker are same-origin, D-037)
```

## How to resume if interrupted
- Worktree `IR-admin-port`, branch `migrate/S37b-app-shell` off `develop` (`2bf1ed7`).
- S42's data layer is stashed on `migrate/S42-activity-settings` (`git stash list` → "S42 data layer (Switch, settings repo, activity filters, staff directory)"). Rebase that branch onto this one, pop the stash, and change `settings.ts`'s "D-045" (the cosmetic flags) to **D-046** — D-045 is this session's.

## Landmines
1. **Kit 3's service worker is not Kit 2's** (G-058): `$service-worker` is gone; paths from `$app/manifest` are relative to the base, without a leading slash; the worker must live in its own folder with its own tsconfig, and svelte-check does not type-check it.
2. **A registered worker hides requests from `page.route()`** — every Playwright config blocks workers; `pwa.spec.ts` alone allows them.
3. **Two viewport `<meta>`s on admin pages.** The later one (the admin's) wins in Blink and WebKit; don't "clean up" either — the public pages need theirs without `viewport-fit=cover`.
4. **`installed id` follows the base path**: after the cutover (`/app` → '') an installed copy is a different app and must be installed again.
5. **The activity-format failure is not this branch's** (gate box 4).
6. **At ≤900px the last 57px of the page are under the tab bar.** Page content is safe (it renders inside the column, which keeps that room); a test that injects an element at the end of `<main>` is not — put it at the top or inside the column.
7. **Don't drop `keepFocusClear` because Chromium passes without it** (G-060): the e2e focus test fails on both WebKit projects without it.

## On completion
- [ ] Owner review of the branch; then into `develop` with a merge commit (D-041).
- [ ] S42 rebases onto it (above).
