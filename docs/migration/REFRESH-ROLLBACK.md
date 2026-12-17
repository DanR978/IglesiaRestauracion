# Rolling back the public refresh release (D-044, 2026-12-17)

How to put www.irdlex.org back exactly as it was before the public refresh shipped on 2026-12-17.
Written for whoever runs it: the owner, or a Claude session the owner asks to do it.

## The anchor

| | |
|---|---|
| Production before the release | commit `9c119be` on `main`: the site after the brand rollback, service worker `ird-v15` |
| Tag | `prod-before-refresh-2026-12-17` → `9c119be` |
| The release | tag `prod-refresh-2026-12-17` → its merge commit on `main` (`develop` → `main`), service worker `ird-v17` |
| Ready-made rollback | branch `rollback/refresh-2026-12-17`: one commit whose files are exactly the tag's, apart from this document; `sw.js` at `ird-v19` |

The release changed no database objects (no migrations, policies or RPCs), no Edge Functions, no
Storage objects and no secrets. A rollback is files only.

### What shipped

`feat/public-refresh` (D-044, head `586e6dd`), merged into `develop` from `release/refresh-2026-12-17` together with this document:

- `bec4a89` feat(chrome): new header, menus and business-card footer; consent before analytics
- `4da76cb` feat(home): redesigned homepage, the real business card, forms and layout tests
- `f59913c` feat(legal): privacy policy, terms, cookie policy and accessibility pages
- `59ec29a` feat: navidad-style heroes, the homepage's own sections back, consent and content fixes (D-044)
- `1b449c1` feat(public): round 3 — homepage motion, bookcase, card that turns over
- `a4f0066` fix(home): drop the «1 de 6» counter from the events carousel
- `17e94f9` feat(home): leaders as a carousel in depth, one face per ministry
- `dd24f4c` feat(home): take the map out of «Dónde nos reunimos»
- `69061d6` feat(home): remove «Dónde nos reunimos» from the homepage
- `07363a6` feat(discipulado): the study workbooks — a carousel of levels on a phone, download and preview beside the pile
- `258735e` feat(home): «Conoce a todos» beside «Nuestros líderes»
- `9b2809b` feat(home): fewer buttons in «Próximos eventos»
- `ff94794` feat(linktree): the refresh look, and the profiles the rest of the site uses
- `c879d60` feat(home): the workbooks fan out, with arrows on the pile's edges
- `1df5350` feat(youth): the «I Am Legacy» logo on the youth ministry and youth albums
- `0ea5056` feat(discipulado): hide «Grupos activos» while there are no groups
- `080b5a0` feat(youth): the «I Am Legacy» logo as a badge at the end of its heading
- `b5def93` feat(youth): take the youth logo off /lideres/
- `fff7798` feat(public): the inner pages in the homepage's design (D-044)
- `586e6dd` fix(public): no sideways scroll on /discipulado/, room above the gallery filters

Not in this release, and so not touched by a rollback: the speed pass `perf/site-speed` (D-046; it
waits for its Storage uploads), the new admin's app shell `migrate/S37b-app-shell` (PR #66, held for
the owner's review), and the parked brand redesign `redesign/brand-restauracion`.

## Full rollback (about 10 minutes)

1. Open and merge the ready-made pull request:

   ```bash
   gh pr create --repo DanR978/IglesiaRestauracion --base main --head rollback/refresh-2026-12-17 \
     --title "Rollback: the site as it was before the public refresh" \
     --body "Restores 9c119be (tag prod-before-refresh-2026-12-17). sw.js -> ird-v19."
   gh pr merge <number> --merge
   ```

   Or on github.com: **Pull requests → New pull request**, base `main`, compare
   `rollback/refresh-2026-12-17`, then **Create** and **Merge**.
2. Watch the deploy, a few minutes: `gh run watch`, or the **Actions** tab ("Deploy to GitHub Pages").
3. Bring `develop` back in line, so the next release doesn't ship the refresh again: a second pull
   request from the same branch with base `develop`, then merge it.
4. Run the checks under [After a rollback](#after-a-rollback).

Before merging, read the pull request's file list. It should only undo the refresh. If anything was
merged to `main` after the release, it shows up there too; use
[Rollback that keeps later work](#rollback-that-keeps-later-work) instead.

### If the rollback branch is missing

```bash
git fetch origin --tags
git switch -c rollback/refresh-2026-12-17 origin/main
git restore --source=prod-before-refresh-2026-12-17 --staged --worktree -- .
git restore --source=origin/main --staged --worktree -- docs/migration/REFRESH-ROLLBACK.md
sed -i "s/CACHE_VERSION = 'ird-v15'/CACHE_VERSION = 'ird-v19'/" sw.js
git add sw.js
git commit -m "revert: restore www.irdlex.org to 9c119be, before the public refresh"
git push -u origin rollback/refresh-2026-12-17
```

Then step 1. `git restore --source=<tag> -- .` makes every tracked file match the tag and deletes the
files the release added. The second `restore` keeps this document. Use `ird-v19` only if no deploy has
used it since: `git log -S"ird-v19" --oneline origin/main` prints nothing when it is free.

## Rollback that keeps later work

When other changes have shipped since the release, undo only the release merge:

```bash
git fetch origin
git log --first-parent --oneline origin/main
git switch -c rollback/refresh-2026-12-17 origin/main
git revert -m 1 prod-refresh-2026-12-17
```

Then set `CACHE_VERSION` in `sw.js` to the next number no deploy has used, commit, push, and continue
from step 1.

## Partial rollback

Revert one part with `git revert <sha>` on a branch, then a pull request to `main` (and the same to
`develop`). Bump `CACHE_VERSION` in the same branch. After reverting a commit that touched `css/`, run
`npm run build:css` and commit `css/style.css`; after one that touched a page `<head>` or `src/`, run
`npm run build:site`.

| Part | Commits (revert newest first) | What else it means |
|---|---|---|
| The inner pages in the homepage's design | `586e6dd`, then `fff7798` | The inner pages, the footer layout and the seven corrected Scripture quotations go back to the earlier refresh state. That brings back the footer's sideways scroll on 320px phones. |
| The «I Am Legacy» youth logo | `b5def93`, then `080b5a0`, then `1df5350` | Gallery cards, the album page and the home gallery lose the youth seal. The owner had not yet approved these placements when this shipped. |
| The linktree restyle | `ff94794` | /linktree/ goes back to its old look and profiles. |
| Hiding «Grupos activos» with no groups | `0ea5056` | /discipulado/ shows the empty «Grupos activos» box again. |

The chrome, homepage and legal commits build on one another, so the refresh itself is rolled back
whole, never piece by piece.

## After a rollback

1. `curl -s https://www.irdlex.org/sw.js | grep CACHE_VERSION` prints `ird-v19`.
2. In a normal (not private) window that has visited the site before, open www.irdlex.org and reload
   once. The old homepage and header show. The very first load can still show the refresh while the
   browser installs the new worker; by the next page it is gone.
3. `/contacto/`: send one real test message and confirm it reaches contactanos@irdlex.org.
4. `/admin/`: sign in, then open Eventos.

## What a rollback does not undo, and what it brings back

- **Compliance goes back too.** The refresh added cookie consent (Google Analytics and YouTube wait for
  a yes) and the `/poliza-de-privacidad/`, `/terminos/`, `/cookies/` and `/accesibilidad/` pages, and
  corrected the denominational and kids-ministry claims. The site before it loads Google Analytics
  without asking and makes those old claims. Prefer a partial rollback when only one part is the
  problem.
- Shared links to pages that exist only in the refresh (`/accesibilidad/`, `/cookies/`, `/terminos/`,
  `/oracion/`, `/navidad/`, `/semana-santa/`, `/accion-de-gracias/`) show the 404 page. Search engines
  drop them on their next crawl.
- Harmless leftovers in visitors' browsers: `localStorage` `ird.consent` (the consent choice).
- Messages and sign-ups already sent stay where they went; nothing is deleted.

## Bringing the refresh back after a rollback

The refresh's commits stay in `main`'s and `develop`'s history, so merging `feat/public-refresh` again
does nothing. Revert the rollback commit instead, on a new branch off `develop`, with `CACHE_VERSION`
set to the next unused number, then pull request → `develop` → release.

## Rehearsed

On 2026-12-17, before the release, both directions were rehearsed in Chromium. Each version was built
with the deploy's own steps and served from one origin with GitHub Pages' caching (`max-age=600`), the
real service worker, and a returning visitor's browser profile:

- **Production (`ird-v15`) to the release (`ird-v17`).** The first load after the switch, still under
  the old worker, rendered the homepage. The worker then moved to `ird-v17` only, and all 21 public pages
  rendered with no page error and no failed same-origin request.
- **The release to this rollback (`ird-v19`).** The first load rendered. The worker moved to `ird-v19`
  only, and all 16 pages of the earlier site rendered.

Also checked before the release: every public page at 1280px and 360px (no errors);
`tests/layout.mjs` on every page, every width, light and dark (no sideways scroll anywhere); and no page
imports an export that production's copy of a shared module lacks.
