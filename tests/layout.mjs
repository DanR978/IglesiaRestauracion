// tests/layout.mjs
// ─────────────────────────────────────────────────────────────────────────────
// Layout checks for every public page — the "small things" a visitor notices:
// an icon off-centre in its circle, text spilling out of its box, anything
// past the edge of a phone screen, siblings overlapping, a container with
// unequal gutters, horizontal scroll. Light and dark, phone to desktop.
//
// Needs a running site and Playwright:
//   npm run dev                       (or any server for the repo root)
//   BASE=http://localhost:5173 npm run test:layout
// Playwright resolves from PLAYWRIGHT_MODULE (a path to playwright/index.mjs),
// the repo root, then web/node_modules (npm --prefix web ci).
// Options: WIDTHS=320,390,768,1024,1440  SCHEMES=light,dark  PAGES=/,/visitanos/
// Exits 1 when anything is found, printing where.
// ─────────────────────────────────────────────────────────────────────────────

import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

async function loadPlaywright() {
  if (process.env.PLAYWRIGHT_MODULE) return import(pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)).href);
  try { return await import('playwright'); } catch { /* not installed at the root */ }
  const local = resolve('web/node_modules/playwright/index.mjs');
  if (existsSync(local)) return import(pathToFileURL(local).href);
  console.error('[layout] Playwright not found. Run: npm --prefix web ci && npx --prefix web playwright install chromium');
  process.exit(2);
}

const PAGES = (process.env.PAGES || [
  '/', '/quienes-somos/', '/lideres/', '/vision-valores/', '/doctrina/', '/visitanos/', '/proximos-pasos/',
  '/discipulado/', '/oracion/', '/contacto/', '/eventos/', '/sermones/', '/galeria/', '/donacion/',
  '/navidad/', '/semana-santa/', '/accion-de-gracias/', '/linktree/', '/poliza-de-privacidad/', '/no-existe/',
].join(',')).split(',');
const WIDTHS = (process.env.WIDTHS || '320,390,768,1024,1440').split(',').map(Number);
const SCHEMES = (process.env.SCHEMES || 'light,dark').split(',');
const BASE = (process.env.BASE || 'http://localhost:5173').replace(/\/$/, '');

// Runs in the page: returns the problems it can see.
function inspect() {
  const W = window.innerWidth;
  const found = [];
  const visible = (el) => {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const closed = (el) => !!el.closest('#siteMenu, .site-mega__panel, [hidden], dialog:not([open]), .ird-loader, .site-symbols');
  const name = (el) => {
    const own = el.tagName.toLowerCase() + (el.id ? `#${el.id}` : '') + [...el.classList].slice(0, 2).map((c) => `.${c}`).join('');
    const p = el.parentElement;
    return p && !el.id ? `${p.tagName.toLowerCase()}${p.id ? `#${p.id}` : p.classList[0] ? `.${p.classList[0]}` : ''} > ${own}` : own;
  };
  const clippedOrFixed = (el) => {
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (/(hidden|clip|auto|scroll)/.test(cs.overflowX) || cs.position === 'fixed') return true;
    }
    return false;
  };
  const all = [...document.querySelectorAll('body *')].filter((el) => !closed(el) && visible(el));

  const overflow = document.documentElement.scrollWidth - W;
  if (overflow > 0) found.push(`horizontal scroll: ${overflow}px`);

  for (const el of all) {
    const r = el.getBoundingClientRect();
    // Icons centred in round/boxed chips.
    if (r.width <= 96 && r.height <= 96 && r.width >= 16 && Math.abs(r.width - r.height) <= 3) {
      const cs = getComputedStyle(el);
      const radius = parseFloat(cs.borderTopLeftRadius) || 0;
      const boxed = cs.borderTopWidth !== '0px' || cs.backgroundColor !== 'rgba(0, 0, 0, 0)' || radius >= Math.min(r.width, r.height) * 0.3;
      const kids = [...el.children].filter(visible);
      if (boxed && kids.length === 1 && /^(I|SVG|IMG|SPAN)$/.test(kids[0].tagName) && kids[0].children.length <= 2) {
        const k = kids[0].getBoundingClientRect();
        if (k.width <= r.width * 0.9) {
          const b = parseFloat(cs.borderLeftWidth) || 0;
          const dx = k.left + k.width / 2 - (r.left + r.width / 2);
          const dy = k.top + k.height / 2 - (r.top + r.height / 2);
          if (Math.abs(dx) > 1.5 + b || Math.abs(dy) > 1.5 + b) found.push(`icon off-centre ${name(el)} (dx ${dx.toFixed(1)}, dy ${dy.toFixed(1)})`);
        }
      }
    }
    // Past the screen edge.
    if ((r.right > W + 0.5 || r.left < -0.5) && !clippedOrFixed(el)) found.push(`past the edge ${name(el)} (${Math.round(r.left)}…${Math.round(r.right)} of ${W})`);
    // Text spilling out of its own box.
    if (/^(H1|H2|H3|H4|P|A|BUTTON|LI|LABEL|FIGCAPTION|BLOCKQUOTE)$/.test(el.tagName)) {
      const cs = getComputedStyle(el);
      const inline = cs.display === 'inline';
      if (!inline && !/(hidden|clip|auto|scroll)/.test(cs.overflowX) && el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1) {
        found.push(`text overflows ${name(el)} (${el.scrollWidth} > ${el.clientWidth})`);
      }
    }
  }

  // Siblings in flow overlapping each other.
  const seen = new Set();
  for (const el of all) {
    const parent = el.parentElement;
    if (!parent || seen.has(parent)) continue;
    seen.add(parent);
    // Inline boxes wrap across lines, so their rectangles overlap by design.
    const kids = [...parent.children].filter((k) => {
      if (!visible(k) || closed(k)) return false;
      const cs = getComputedStyle(k);
      return !['absolute', 'fixed', 'sticky'].includes(cs.position) && !/^(inline|contents|table-cell|table-row)$/.test(cs.display);
    });
    for (let i = 0; i < kids.length; i++) for (let j = i + 1; j < kids.length; j++) {
      const a = kids[i].getBoundingClientRect(), c = kids[j].getBoundingClientRect();
      const ox = Math.min(a.right, c.right) - Math.max(a.left, c.left);
      const oy = Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top);
      if (ox > 4 && oy > 4) found.push(`overlap ${name(kids[i])} × ${name(kids[j])} (${Math.round(ox)}×${Math.round(oy)})`);
    }
  }

  // Containers with unequal gutters (a hero body is one column of a two-column grid).
  for (const el of document.querySelectorAll('.container:not(.page-hero__body), .site-bar__inner, .page-hero')) {
    if (!visible(el) || closed(el)) continue;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    const left = r.left + (parseFloat(cs.paddingLeft) || 0);
    const right = W - r.right + (parseFloat(cs.paddingRight) || 0);
    if (Math.abs(left - right) > 1.5) found.push(`unequal gutters ${name(el)} (${Math.round(left)} vs ${Math.round(right)})`);
  }
  return found;
}

const { chromium } = await loadPlaywright();
const browser = await chromium.launch();
let failures = 0;
for (const scheme of SCHEMES) {
  for (const width of WIDTHS) {
    const ctx = await browser.newContext({ viewport: { width, height: width < 700 ? 780 : 900 }, colorScheme: scheme, serviceWorkers: 'block' });
    await ctx.route(/googletagmanager|google-analytics|functions\/v1\/track/, (r) => r.abort());
    await ctx.addInitScript(() => { try { sessionStorage.setItem('ird.seen', '1'); } catch { /* private mode */ } });
    const page = await ctx.newPage();
    for (const path of PAGES) {
      const url = `${BASE}${path}${path.includes('?') ? '&' : '?'}loader=0`;
      await page.goto(url, { waitUntil: 'networkidle', timeout: 45_000 }).catch(() => {});
      // Scroll once so lazy images and data-driven blocks are in their final size.
      await page.evaluate(async () => {
        for (let y = 0; y < document.documentElement.scrollHeight; y += 700) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); }
        window.scrollTo(0, 0);
      });
      await page.waitForTimeout(600);
      const problems = [...new Set(await page.evaluate(inspect))];
      if (problems.length) {
        failures += problems.length;
        console.log(`\n✗ ${path} @${width} ${scheme}`);
        for (const p of problems.slice(0, 25)) console.log(`   ${p}`);
        if (problems.length > 25) console.log(`   … and ${problems.length - 25} more`);
      }
    }
    await ctx.close();
  }
}
await browser.close();
console.log(failures ? `\nlayout: ${failures} problem(s)` : `\nlayout: ${PAGES.length} pages × ${WIDTHS.length} widths × ${SCHEMES.length} themes clean`);
process.exit(failures ? 1 : 0);
