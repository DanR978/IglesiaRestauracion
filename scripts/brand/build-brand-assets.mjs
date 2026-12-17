#!/usr/bin/env node
/**
 * scripts/brand/build-brand-assets.mjs — the mark, icons and share cards (D-042)
 *
 * Source of truth: resources/brand/ird-mark-original.svg (the owner's file).
 * Writes:
 *   resources/brand/ird-mark.svg        full lockup, currentColor
 *   resources/brand/ird-glyph.svg       arch + cross + road, currentColor
 *   resources/brand/favicon.svg, favicon-32.png, apple-touch-icon.png,
 *     icon-192.png, icon-512.png, icon-512-maskable.png   (cream on night)
 *   resources/brand/og-<name>.png       1200×630 share cards (needs Playwright,
 *     rendered with the self-hosted fonts in /fonts)
 *
 * Usage: node scripts/brand/build-brand-assets.mjs [--playwright <path-to-playwright/index.mjs>]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = join(ROOT, 'resources/brand');
const NIGHT = '#10262C';
const CREAM = '#F4E8D2';
const GLYPH_VIEWBOX = '720 -10 800 870';

const original = readFileSync(join(OUT, 'ird-mark-original.svg'), 'utf8');
const group = original
  .slice(original.indexOf('<g transform'), original.lastIndexOf('</svg>'))
  .replace(/\s*style="fill:rgb\(244,232,210\);"/, ' fill="currentColor" fill-rule="evenodd"')
  .replace(/>\s+</g, '><')
  .trim();

const svg = (viewBox, body, extra = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}"${extra}>${body}</svg>\n`;

writeFileSync(join(OUT, 'ird-mark.svg'), svg('0 0 2142 858', group, ' role="img" aria-label="Iglesia Restauración Divina"'));
writeFileSync(join(OUT, 'ird-glyph.svg'), svg(GLYPH_VIEWBOX, group, ' role="img" aria-label="Iglesia Restauración Divina"'));

// Small sizes thicken the line with a same-colour stroke so it survives 32px.
const icon = (size, { pad = 0.14, radius = 0.22, stroke = 18 } = {}) => {
  const [x, y, w, h] = GLYPH_VIEWBOX.split(' ').map(Number);
  const side = Math.max(w, h) / (1 - 2 * pad);
  const cx = x + w / 2;
  const cy = y + h / 2;
  const vb = `${cx - side / 2} ${cy - side / 2} ${side} ${side}`;
  const body = `<rect x="${cx - side / 2}" y="${cy - side / 2}" width="${side}" height="${side}" rx="${side * radius}" fill="${NIGHT}"/>`
    + `<g color="${CREAM}" stroke="${CREAM}" stroke-width="${stroke}" stroke-linejoin="round">${group}</g>`;
  return svg(vb, body, ` width="${size}" height="${size}"`);
};

writeFileSync(join(OUT, 'favicon.svg'), icon(64, { stroke: 14 }));
const png = (svgText, file) => sharp(Buffer.from(svgText)).png().toFile(join(OUT, file));
await png(icon(32, { pad: 0.06, stroke: 34 }), 'favicon-32.png');
await png(icon(180, { radius: 0, stroke: 8 }), 'apple-touch-icon.png');
await png(icon(192, { stroke: 8 }), 'icon-192.png');
await png(icon(512, { stroke: 4 }), 'icon-512.png');
await png(icon(512, { pad: 0.24, radius: 0, stroke: 4 }), 'icon-512-maskable.png');
console.log('brand: mark, glyph and icons written');

// ── Share cards ────────────────────────────────────────────────────────────
const CARDS = {
  default: { title: 'Amar hasta restaurar', sub: 'Iglesia Restauración Divina', note: 'Domingos 2:00 PM, en español. Lexington, KY.' },
  navidad: { title: 'La Navidad es Emanuel: Dios con nosotros', sub: 'Navidad en Restauración Divina', note: 'Lexington, KY' },
  'semana-santa': { title: 'De la cruz a la tumba vacía', sub: 'Semana Santa en Restauración Divina', note: 'Lexington, KY' },
  'accion-de-gracias': { title: 'Dad gracias en todo', sub: 'Acción de Gracias en Restauración Divina', note: 'Lexington, KY' },
};

const argv = process.argv.slice(2);
const pwPath = argv[argv.indexOf('--playwright') + 1];
if (!argv.includes('--playwright') || !pwPath) {
  console.log('brand: share cards skipped (pass --playwright <path to playwright/index.mjs>)');
  process.exit(0);
}
const { chromium } = await import(pathToFileURL(pwPath).href);
const fontUrl = (p) => pathToFileURL(join(ROOT, p)).href;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const [name, c] of Object.entries(CARDS)) {
  await page.setContent(`<!doctype html><html><head><style>
    @font-face{font-family:Geist;src:url(${fontUrl('fonts/geist/geist-latin.woff2')});font-weight:400 700}
    @font-face{font-family:Newsreader;src:url(${fontUrl('fonts/newsreader/newsreader-latin.woff2')});font-weight:400 600}
    html,body{margin:0;width:1200px;height:630px;background:${NIGHT};color:${CREAM};overflow:hidden}
    .card{position:relative;box-sizing:border-box;height:100%;padding:72px 80px;display:flex;flex-direction:column;justify-content:space-between}
    .mark{position:absolute;right:-120px;bottom:-40px;width:900px;color:${CREAM};opacity:.16}
    .mark svg{width:100%;height:auto;display:block}
    .sub{font:600 26px Geist,sans-serif;letter-spacing:-.01em;opacity:.85}
    h1{margin:0;max-width:820px;font:500 84px/1.02 Newsreader,serif;letter-spacing:-.02em}
    .seam{width:220px;height:4px;margin-top:28px;border-radius:4px;background:#C89858}
    .note{font:400 26px Geist,sans-serif;color:#B9C9CC}
  </style></head><body><div class="card"><div class="mark">${svg('0 0 2142 858', group)}</div>
    <div class="sub">${c.sub}</div><div><h1>${c.title}</h1><div class="seam"></div></div><div class="note">${c.note}</div></div></body></html>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(OUT, `og-${name}.png`) });
}
await browser.close();
console.log(`brand: ${Object.keys(CARDS).length} share cards written`);
