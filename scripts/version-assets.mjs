#!/usr/bin/env node
/**
 * scripts/version-assets.mjs — cache-bust the stylesheet at deploy (D-042)
 *
 * GitHub Pages serves every file with max-age=600, so for ten minutes after a
 * deploy a returning visitor could pair fresh HTML with yesterday's
 * css/style.css. This stamps every public page's
 *   href="/css/style.css"  →  href="/css/style.css?v=<sha256-prefix>"
 * Runs in deploy.yml AFTER the generators (build-heads rewrites the bare URL),
 * so the committed pages keep the bare URL and local builds never churn.
 * sw.js matches style.css by pathname and falls back with ignoreSearch.
 *
 * Usage: node scripts/version-assets.mjs [--dry-run]
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const SKIP = new Set(['admin', 'app', 'src', 'seo', 'web', 'node_modules', 'docs', 'dist', 'supabase', 'scripts', 'tests', '.git', '.github']);
const dry = process.argv.includes('--dry-run');

const hash = createHash('sha256').update(readFileSync(join(ROOT, 'css/style.css'))).digest('hex').slice(0, 10);
const BARE = 'href="/css/style.css"';
const STAMPED = `href="/css/style.css?v=${hash}"`;

function* pages(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* pages(p);
    else if (name.endsWith('.html')) yield p;
  }
}

let count = 0;
for (const file of pages(ROOT)) {
  const html = readFileSync(file, 'utf8');
  if (!html.includes(BARE)) continue;
  count++;
  if (dry) console.log(`[version] would stamp ${relative(ROOT, file)}`);
  else writeFileSync(file, html.split(BARE).join(STAMPED));
}
console.log(`[version] style.css?v=${hash} → ${count} page(s)${dry ? ' (dry run)' : ''}`);
