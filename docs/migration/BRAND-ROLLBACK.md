# Rolling back the «Amar hasta restaurar» release

How to put www.irdlex.org back exactly as it was before the redesign shipped on 2026-12-16 (the public
site, D-042; round 2 and the admin restyle, D-043; the discipleship study PDFs; the `/oracion/` prayer
page). Written for whoever runs it: the owner, or a Claude session the owner asks to do it.

## The anchor

| | |
|---|---|
| Production before the release | commit `74512a5` on `main` (deployed 2026-12-12, service worker `ird-v13`) |
| Tag | `prod-before-brand-2026-12-16` → `74512a5` |
| Ready-made rollback | branch `rollback/brand-restauracion`: one commit whose files are exactly the tag's, with `sw.js` at `ird-v15` |

The release changed no database objects (no migrations, policies, RPCs or secrets). A rollback is files
only, plus one optional Edge Function redeploy.

## Full rollback (about 10 minutes)

1. Open and merge the ready-made pull request:

   ```bash
   gh pr create --repo DanR978/IglesiaRestauracion --base main --head rollback/brand-restauracion \
     --title "Rollback: the site as it was before the brand release" \
     --body "Restores 74512a5 (tag prod-before-brand-2026-12-16). sw.js -> ird-v15."
   gh pr merge <number> --merge
   ```

   Or on github.com: **Pull requests → New pull request**, base `main`, compare
   `rollback/brand-restauracion`, then **Create** and **Merge**.
2. Watch the deploy, a few minutes: `gh run watch`, or the **Actions** tab ("Deploy to GitHub Pages").
3. Run the checks under [After a rollback](#after-a-rollback).

Before merging, read the pull request's file list. It should only undo the release. If anything was
merged to `main` after the release, it shows up there too; use
[Rollback that keeps later work](#rollback-that-keeps-later-work) instead.

### If the rollback branch is missing

```bash
git fetch origin --tags
git switch -c rollback/brand-restauracion origin/main
git restore --source=prod-before-brand-2026-12-16 --staged --worktree -- .
sed -i "s/CACHE_VERSION = 'ird-v13'/CACHE_VERSION = 'ird-v15'/" sw.js
git add sw.js
git commit -m "revert: restore www.irdlex.org to 74512a5, before the brand release"
git push -u origin rollback/brand-restauracion
```

Then step 1. `git restore --source=<tag> -- .` makes every tracked file match the tag and deletes the
files the release added.

## Rollback that keeps later work

When other changes have shipped since the release, undo only the release merge:

```bash
git fetch origin
git log --first-parent --oneline origin/main
git switch -c rollback/brand-restauracion origin/main
git revert -m 1 <sha>
```

In the log, `<sha>` is the release merge, shown as "Merge pull request #… from DanR978/develop";
`git show <sha>` prints its title, "release: «Amar hasta restaurar» …". Then set `CACHE_VERSION` in `sw.js` to the next number no
deploy has used (`ird-v15` if nothing else shipped), commit, push, and continue from step 1.

## Partial rollback

The parts that can stand alone shipped as their own commits. Revert one with `git revert <sha>` on a
branch, then a pull request to `main`. Bump `CACHE_VERSION` in the same branch.

| Part | Find the commit | What else it means |
|---|---|---|
| The admin restyle (D-043) | `git log origin/main --oneline --grep "feat(admin)"` | The admin goes back to its pre-redesign look. |
| The discipleship study PDFs | `git log origin/main --oneline --grep "feat(discipulado)"` | Also undoes the discipleship page's round-2 changes. |
| The prayer page `/oracion/` | `git log origin/main --oneline --grep "feat(oracion)"` | Also remove the three "Pide oración" links (two in `src/header.html`, one in `src/footer.html`) and run `npm run build:site`, or the menus lead to the 404 page. |

After reverting a commit that touched `css/`, run `npm run build:css` and commit `css/style.css`
(CI rebuilds it too). The round-2 page bodies are built on the round-1 header, menu and tokens, so the
public redesign itself is rolled back whole, never piece by piece.

## The contact-submit Edge Function (optional)

The release deploys a `contact-submit` that also accepts prayer requests from `/oracion/`. The contact
form's path through it is unchanged, so the old site works with it and leaving it in place is
harmless. Before the release the deployed function was version 1, from 2026-10-18; Supabase keeps no
copy to switch back to, so restoring it means deploying that code again from the tag:

```bash
git worktree add ../IR-rollback prod-before-brand-2026-12-16
cd ../IR-rollback
supabase functions deploy contact-submit --no-verify-jwt --project-ref snqwxgyhfiinouewxgiy
cd - && git worktree remove ../IR-rollback
```

## After a rollback

1. `curl -s https://www.irdlex.org/sw.js | grep CACHE_VERSION` prints `ird-v15`.
2. In a normal (not private) window that has visited the site before, open www.irdlex.org and reload
   once. The old homepage and header show. The very first load can still show the redesign while the
   browser installs the new worker; by the next page it is gone.
3. `/contacto/`: send one real test message and confirm it reaches contactanos@irdlex.org.
4. `/admin/`: sign in, then open Eventos and Tesorería.

## What a rollback does not undo

- Prayer requests already sent. They are emails in the church inbox; nothing is stored.
- Shared links to pages that exist only in the redesign (`/oracion/`, `/navidad/`, `/semana-santa/`,
  `/accion-de-gracias/`, the study PDFs) show the 404 page. Search engines drop them on their next crawl.
- Harmless leftovers in visitors' browsers: `localStorage` `ird.sky`, and `sessionStorage` `ird.seen`
  and `ird.nav`.

## Rehearsed

On 2026-12-16, before the release, both versions were rehearsed in Chromium. Each was built with the
deploy's own steps and served from one origin with GitHub Pages' caching (`max-age=600` plus ETag) and
the real service worker:

- **Production (`ird-v13`) to the release.** The first load, still under the old worker, showed the
  new homepage, and the menu opened. The new worker then took over (`ird-v14` only), and all 18 public
  pages rendered.
- **The release to this rollback (`ird-v15`).** The first load already showed the old homepage. The
  worker switched to `ird-v15` only, and all 14 pages of the old site rendered.

No phase had a page error or a failed same-origin request.
