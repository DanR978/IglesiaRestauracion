// tests/layout.mjs
// ─────────────────────────────────────────────────────────────────────────────
// Layout and spacing checks for every public page, phone to wide desktop — the
// "small things" a visitor notices:
//   • horizontal scroll, anything past the screen edge
//   • text too close to the screen edge (minimum gutter by width)
//   • containers whose left and right gutters differ
//   • consecutive sections cramped together, or an empty void between them
//   • buttons in a row or stack with no room between them
//   • tap targets below 44px on touch layouts (≤1180px), links below 24px,
//     form fields under 16px text on phones (iOS zooms them); the days of a
//     month calendar sit edge to edge by design and need WCAG's 24px
//   • an icon off-centre in its circle, text spilling out of its box,
//     siblings overlapping
//
// Needs a running site and Playwright:
//   npm run dev                                    (or any server for the repo root)
//   BASE=http://localhost:5173 npm run test:layout
// Playwright resolves from PLAYWRIGHT_MODULE (a path to playwright/index.mjs), the
// repo root, then web/node_modules (npm --prefix web ci).
// Options: WIDTHS=320,390,768  SCHEMES=light,dark  PAGES=/,/visitanos/
// Each page loads once per theme and is resized through the widths. A justified
// exception is marked in the markup with data-layout-ignore (the element and
// everything inside it are skipped). Exits 1 when anything is found.
// ─────────────────────────────────────────────────────────────────────────────

import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

async function loadPlaywright() {
  if (process.env.PLAYWRIGHT_MODULE) return import(pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)).href);
  try { return await import('playwright'); } catch { /* not installed at the root */ }
  const local = resolve('web/node_modules/playwright/index.mjs');
  if (existsSync(local)) return import(pathToFileURL(local).href);
  console.error('[layout] Playwright not found. Set PLAYWRIGHT_MODULE, or run: npm --prefix web ci && npx --prefix web playwright install chromium');
  process.exit(2);
}

export const PAGES = (process.env.PAGES || [
  '/', '/quienes-somos/', '/lideres/', '/vision-valores/', '/doctrina/', '/visitanos/', '/proximos-pasos/',
  '/discipulado/', '/oracion/', '/contacto/', '/eventos/', '/calendario/', '/sermones/', '/galeria/', '/donacion/',
  '/navidad/', '/semana-santa/', '/accion-de-gracias/', '/linktree/', '/poliza-de-privacidad/', '/terminos/',
  '/cookies/', '/accesibilidad/', '/no-existe/',
].join(',')).split(',');
export const WIDTHS = (process.env.WIDTHS || '320,360,390,414,480,600,768,1024,1180,1181,1440,1920').split(',').map(Number);
const SCHEMES = (process.env.SCHEMES || 'light,dark').split(',');
const BASE = (process.env.BASE || 'http://localhost:5173').replace(/\/$/, '');

// Runs in the page at the current viewport width: returns the problems it sees.
function inspect() {
  const W = window.innerWidth;
  const TOUCH = W <= 1180;
  const PHONE = W <= 480;
  // The narrowest gap text may keep from the screen edge, and between sections.
  const MIN_EDGE = W <= 360 ? 12 : W <= 480 ? 16 : W <= 1024 ? 20 : 24;
  const MIN_SECTION_GAP = PHONE ? 32 : W <= 1024 ? 40 : 48;
  const MAX_SECTION_GAP = 360;
  const MIN_CONTROL_GAP = 8;
  const found = [];

  const visible = (el) => {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const closed = (el) => !!el.closest('#siteSheet, .site-nav__panel, [hidden], dialog:not([open]), .ird-symbols, .sr-only, [data-layout-ignore], .consent, script, style, template, noscript');
  const name = (el) => {
    const own = el.tagName.toLowerCase() + (el.id ? `#${el.id}` : '') + [...el.classList].slice(0, 2).map((c) => `.${c}`).join('');
    const p = el.parentElement;
    return p && !el.id ? `${p.tagName.toLowerCase()}${p.id ? `#${p.id}` : p.classList[0] ? `.${p.classList[0]}` : ''} > ${own}` : own;
  };
  // Inside something that scrolls, clips or is fixed: its own edge rules apply.
  const clippedOrFixed = (el) => {
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (/(hidden|clip|auto|scroll)/.test(cs.overflowX) || cs.position === 'fixed') return true;
    }
    return false;
  };
  const hasText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  const all = [...document.querySelectorAll('body *')].filter((el) => !closed(el) && visible(el));
  const targets = all.filter((el) => el.matches('a[href], button, input:not([type="hidden"]), select, textarea, [role="button"]'));
  // WCAG 2.5.8 spacing exception: a target under 24px passes when a 24px box
  // centred on it touches no other target.
  const spaced = (el, r) => {
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    return !targets.some((t) => {
      if (t === el || t.contains(el) || el.contains(t)) return false;
      const o = t.getBoundingClientRect();
      return o.left < cx + 12 && o.right > cx - 12 && o.top < cy + 12 && o.bottom > cy - 12;
    });
  };
  // A day of a month calendar: a button in a seven-column grid.
  const monthDay = (el) => el.tagName === 'BUTTON' && !!el.parentElement
    && getComputedStyle(el.parentElement).gridTemplateColumns.split(' ').length === 7;

  const overflow = document.documentElement.scrollWidth - W;
  if (overflow > 0) found.push(`horizontal scroll: ${overflow}px`);

  for (const el of all) {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);

    // Icons centred in round/boxed chips.
    if (r.width <= 96 && r.height <= 96 && r.width >= 16 && Math.abs(r.width - r.height) <= 3) {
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

    const edgeBound = !clippedOrFixed(el);
    // Past the screen edge.
    if (edgeBound && (r.right > W + 0.5 || r.left < -0.5)) found.push(`past the edge ${name(el)} (${Math.round(r.left)}…${Math.round(r.right)} of ${W})`);

    // Text hugging the screen edge.
    if (edgeBound && hasText(el) && cs.display !== 'inline' && (r.left < MIN_EDGE - 0.5 || W - r.right < MIN_EDGE - 0.5)) {
      const inner = el.getBoundingClientRect();
      const padL = parseFloat(cs.paddingLeft) || 0;
      const padR = parseFloat(cs.paddingRight) || 0;
      if (inner.left + padL < MIN_EDGE - 0.5 || W - inner.right + padR < MIN_EDGE - 0.5) {
        found.push(`text ${Math.round(Math.min(inner.left + padL, W - inner.right + padR))}px from the edge (min ${MIN_EDGE}) ${name(el)}`);
      }
    }

    // Text spilling out of its own box.
    if (/^(H1|H2|H3|H4|P|A|BUTTON|LI|LABEL|FIGCAPTION|BLOCKQUOTE)$/.test(el.tagName)) {
      if (cs.display !== 'inline' && !/(hidden|clip|auto|scroll)/.test(cs.overflowX) && el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1) {
        found.push(`text overflows ${name(el)} (${el.scrollWidth} > ${el.clientWidth})`);
      }
    }

    // Tap targets and form text on touch layouts.
    if (TOUCH) {
      const tag = el.tagName;
      const type = (el.getAttribute('type') || '').toLowerCase();
      const field = (tag === 'INPUT' && !['hidden', 'checkbox', 'radio', 'range', 'color', 'file'].includes(type)) || tag === 'SELECT' || tag === 'TEXTAREA';
      const control = tag === 'BUTTON' || field || (tag === 'A' && cs.display !== 'inline');
      const iconOnly = (tag === 'A' || tag === 'BUTTON') && !el.textContent.trim();
      if (field && r.height < 43.5) found.push(`field ${Math.round(r.height)}px tall (min 44) ${name(el)}`);
      else if (tag === 'BUTTON' && monthDay(el)) {
        if (r.width < 23.5 || r.height < 23.5) found.push(`calendar day ${Math.round(r.width)}×${Math.round(r.height)} (min 24) ${name(el)}`);
      }
      else if ((tag === 'BUTTON' || iconOnly) && (r.height < 43.5 || (iconOnly && r.width < 43.5))) found.push(`tap target ${Math.round(r.width)}×${Math.round(r.height)} (min 44) ${name(el)}`);
      else if (control && tag === 'A' && r.height < 23.5 && !spaced(el, r)) found.push(`link ${Math.round(r.height)}px tall, crowded (min 24) ${name(el)}`);
      if (field && W <= 768 && parseFloat(cs.fontSize) < 16) found.push(`field text ${cs.fontSize} (min 16px on phones) ${name(el)}`);
    }
  }

  // Siblings in flow overlapping each other; buttons in a row or stack touching.
  // Tabs in a tablist sit side by side by design (a segmented control), and so
  // do the days of a month (monthDay, checked against WCAG 2.5.8's 24px above).
  const isButton = (el) => el.getAttribute('role') !== 'tab' && !monthDay(el) && (el.tagName === 'BUTTON' || el.getAttribute('role') === 'button'
    || /(^|[\s_-])(btn|button|cta)([\s_-]|$)/i.test(el.className || '') || /ird-btn/.test(el.className || ''));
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
      else if (isButton(kids[i]) && isButton(kids[j])) {
        const sameRow = oy > Math.min(a.height, c.height) / 2;
        const sameColumn = ox > Math.min(a.width, c.width) / 2;
        const gap = sameRow ? Math.max(c.left - a.right, a.left - c.right) : sameColumn ? Math.max(c.top - a.bottom, a.top - c.bottom) : Infinity;
        if (gap < MIN_CONTROL_GAP - 0.5) found.push(`buttons ${Math.round(gap)}px apart (min ${MIN_CONTROL_GAP}) ${name(kids[i])} × ${name(kids[j])}`);
      }
    }
  }

  // Page-level containers whose left and right gutters differ (a hero body is
  // one column of a two-column grid, so it is left out).
  for (const el of document.querySelectorAll('.site-head__bar, .site-foot__inner, main > * > [class*="__inner"], main > * > .container:not(.page-hero__body), main .wrapper')) {
    if (!visible(el) || closed(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width >= W - 1) continue;
    const cs = getComputedStyle(el);
    const left = r.left + (parseFloat(cs.paddingLeft) || 0);
    const right = W - r.right + (parseFloat(cs.paddingRight) || 0);
    if (Math.abs(left - right) > 2) found.push(`unequal gutters ${name(el)} (${Math.round(left)} vs ${Math.round(right)})`);
  }

  // The space between consecutive sections, measured between their content.
  // Content: any element holding text, media, controls, and placeholders that
  // draw a block (a map before it loads is role="img"; anything else can opt in).
  const CONTENT = 'h1, h2, h3, h4, p, li, img, video, iframe, picture, figure, form, button, a, input, textarea, select, table, svg, canvas, [role="img"], [data-layout-content]';
  // What an element actually draws: its box cut by every ancestor that clips
  // overflow (the text of a collapsed accordion answer draws nothing).
  const drawn = (el) => {
    let { top, bottom, left, right } = el.getBoundingClientRect();
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (!/(hidden|clip|auto|scroll)/.test(cs.overflowX + cs.overflowY)) continue;
      const p = a.getBoundingClientRect();
      top = Math.max(top, p.top); bottom = Math.min(bottom, p.bottom);
      left = Math.max(left, p.left); right = Math.min(right, p.right);
    }
    return bottom - top > 0.5 && right - left > 0.5 ? { top, bottom } : null;
  };
  const extent = (section) => {
    let top = Infinity, bottom = -Infinity;
    for (const c of section.querySelectorAll('*')) {
      if (!c.matches(CONTENT) && !hasText(c)) continue;
      if (closed(c) || !visible(c)) continue;
      const r = drawn(c);
      if (!r) continue;
      top = Math.min(top, r.top);
      bottom = Math.max(bottom, r.bottom);
    }
    return top === Infinity ? null : { top, bottom };
  };
  const blocks = [
    document.querySelector('.hero-content'),
    ...[...document.querySelectorAll('main > *')].filter((el) => !/^(SCRIPT|STYLE|TEMPLATE)$/.test(el.tagName)),
    document.querySelector('#footer'),
  ].filter((el) => el && visible(el) && !closed(el));
  let prev = null;
  for (const block of blocks) {
    const ext = extent(block);
    if (!ext) continue;
    if (prev && ext.top >= prev.ext.bottom - 1) {
      const gap = ext.top - prev.ext.bottom;
      if (gap < MIN_SECTION_GAP - 0.5) found.push(`sections ${Math.round(gap)}px apart (min ${MIN_SECTION_GAP}) ${name(prev.el)} → ${name(block)}`);
      if (gap > MAX_SECTION_GAP) found.push(`empty gap of ${Math.round(gap)}px ${name(prev.el)} → ${name(block)}`);
    }
    prev = { el: block, ext };
  }
  return found;
}

const { chromium } = await loadPlaywright();
const browser = await chromium.launch();
let failures = 0;
for (const scheme of SCHEMES) {
  const ctx = await browser.newContext({ viewport: { width: WIDTHS[0], height: 800 }, colorScheme: scheme, serviceWorkers: 'block' });
  await ctx.route(/googletagmanager|google-analytics|functions\/v1\/track/, (r) => r.abort());
  // A visitor who already answered the cookie banner (it would cover the page).
  await ctx.addInitScript(() => {
    try { localStorage.setItem('ird.consent', JSON.stringify({ policy: 1, analytics: false, media: false, at: '2026-01-01T00:00:00Z' })); } catch { /* private mode */ }
    // Measure the layout at rest: older pages fade blocks in as they scroll
    // into view, and a half-revealed block reads as an empty void.
    document.addEventListener('DOMContentLoaded', () => {
      const at = document.createElement('style');
      at.textContent = `*, *::before, *::after { transition: none !important; }
        [class*="animate-"]:not(.animate-fade-out), .fade-in, .scroll-fade-up, .autoShow { opacity: 1 !important; transform: none !important; animation: none !important; }`;
      document.head.appendChild(at);
    });
  });
  const page = await ctx.newPage();
  // Scroll once so lazy images and data-driven blocks reach their final size.
  const measure = async () => {
    await page.evaluate(async () => {
      for (let y = 0; y < document.documentElement.scrollHeight; y += 900) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 30)); }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(350);
    return page.evaluate(inspect);
  };
  for (const path of PAGES) {
    await page.setViewportSize({ width: WIDTHS[0], height: 800 });
    await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle', timeout: 45_000 }).catch(() => {});
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: width < 700 ? 800 : 900 });
      // A dev server reloads the page when a file changes mid-run: measure again.
      const problems = [...new Set(await measure().catch(async () => {
        await page.waitForLoadState('load');
        await page.waitForTimeout(1000);
        return measure();
      }))];
      if (problems.length) {
        failures += problems.length;
        console.log(`\n✗ ${path} @${width} ${scheme}`);
        for (const p of problems.slice(0, 25)) console.log(`   ${p}`);
        if (problems.length > 25) console.log(`   … and ${problems.length - 25} more`);
      }
    }
  }
  await ctx.close();
}
await browser.close();
console.log(failures ? `\nlayout: ${failures} problem(s)` : `\nlayout: ${PAGES.length} pages × ${WIDTHS.length} widths × ${SCHEMES.length} themes clean`);
process.exit(failures ? 1 : 0);
