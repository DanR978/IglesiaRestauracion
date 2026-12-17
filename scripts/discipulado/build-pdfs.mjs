#!/usr/bin/env node
/**
 * scripts/discipulado/build-pdfs.mjs — the discipleship workbooks (D-042)
 *
 * Source of truth: scripts/discipulado/fuentes/nivel-<n>-semana-<m>.html — the
 * study text exactly as the pastor wrote it, marked up with the classes in
 * cuaderno.css. <title> and <meta name="description"> are the card on
 * /discipulado/; the body is the workbook.
 * Writes:
 *   resources/discipulado/nivel-<n>-semana-<m>.pdf   Letter, tagged, with a
 *     bookmark outline, rendered in Chromium with the self-hosted fonts
 *   discipulado/index.html, between <!-- BUILD-MATERIALES --> markers: the
 *     download list (page count, size, ?v= content hash so the service
 *     worker never serves a stale copy of a re-rendered PDF)
 *   index.html, between <!-- BUILD-CUADERNOS --> markers: the homepage
 *     bookcase, one shelf per level (js/lib/discipleship.js): a level with
 *     workbooks shows them as a pile of books (same links), one without shows
 *     a note taped to the shelf, «Pronto» (components/bookshelf.css)
 * A new week: add its source file, run this, commit the PDF and both pages.
 *
 * Usage: node scripts/discipulado/build-pdfs.mjs --playwright <path-to-playwright/index.mjs>
 *        node scripts/discipulado/build-pdfs.mjs --lists-only    (PDFs unchanged)
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { extname, join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { html, raw } from '../../js/utils/escape.js';

const ROOT = resolve(import.meta.dirname, '../..');
const SRC = join(ROOT, 'scripts/discipulado/fuentes');
const OUT = join(ROOT, 'resources/discipulado');
const PAGE = join(ROOT, 'discipulado/index.html');
const HOME = join(ROOT, 'index.html');
const ORIGIN = 'https://cuaderno.irdlex.local';
const MIME = { '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const START = '<!-- BUILD-MATERIALES -->';
const END = '<!-- /BUILD-MATERIALES -->';

const { argv } = process;
// --lists-only: keep the PDFs as they are and rewrite only the two lists
// (pages, size and ?v= hash read from the existing files).
const listsOnly = argv.includes('--lists-only');
const pwPath = argv[argv.indexOf('--playwright') + 1];
if (!listsOnly && (!argv.includes('--playwright') || !pwPath)) {
  console.error('discipulado: pass --playwright <path to playwright/index.mjs> (or --lists-only)');
  process.exit(1);
}

// Level names come from the same list the page's level ladder renders.
const levelNames = new Map(
  [...readFileSync(join(ROOT, 'js/lib/discipleship.js'), 'utf8')
    .matchAll(/\{\s*n:\s*(\d+),\s*label:\s*'([^']+)'/g)]
    .map(([, n, label]) => [Number(n), label]),
);

const mark = readFileSync(join(ROOT, 'resources/brand/ird-mark.svg'), 'utf8')
  .replace(/^<svg[^>]*>/, '')
  .replace(/<\/svg>\s*$/, '');

const tagText = (src, tag) => src.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`))?.[1].trim() ?? '';

const docs = readdirSync(SRC)
  .filter((f) => /^nivel-\d+-semana-\d+\.html$/.test(f))
  .map((file) => {
    const src = readFileSync(join(SRC, file), 'utf8');
    const [, level, week] = file.match(/^nivel-(\d+)-semana-(\d+)/).map(Number);
    return {
      name: file.replace(/\.html$/, ''),
      level,
      week,
      title: tagText(src, 'title'),
      description: src.match(/<meta name="description" content="([^"]*)">/)?.[1] ?? '',
      // Runs of underscores are the author's blanks; draw them as writing lines.
      body: tagText(src, 'body').replace(/>([^<]*)</g, (_, text) =>
        `>${text.replace(/(_{2,})([.,;:”]*)/g, (m, u, punct) => {
          const line = `<span class="linea" style="--n: ${u.length}"></span>`;
          return punct ? `<span class="junto">${line}${punct}</span>` : line;
        })}<`),
    };
  })
  .sort((a, b) => a.level - b.level || a.week - b.week);

if (!docs.length) {
  console.error(`discipulado: no sources in ${relative(ROOT, SRC)}`);
  process.exit(1);
}

const label = (d) => `Discipulado nivel ${d.level}, semana ${d.week}`;

const workbook = (d) => String(html`<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>${label(d)}: ${d.title}</title>
<link rel="stylesheet" href="/scripts/discipulado/cuaderno.css">
<style>@page { @top-right { content: "${label(d)}"; } } @page :first { @top-right { content: none; } }</style>
</head>
<body>
<div class="membrete">
  <div class="membrete__marca">
    <svg viewBox="0 0 2142 858" aria-hidden="true">${raw(mark)}</svg>
    <span class="membrete__nombre"><span class="membrete__pre">Iglesia</span> Restauración Divina</span>
  </div>
  <p class="membrete__serie"><strong>Discipulado</strong>Nivel ${d.level}: ${levelNames.get(d.level) ?? ''}, semana ${d.week}</p>
</div>
<span class="membrete__veta" aria-hidden="true"></span>
${raw(d.body)}
</body>
</html>`);

/** Page count, size and content hash of a workbook's PDF. */
function measure(d, pdf) {
  d.pages = pdf.toString('latin1').match(/\/Type\s*\/Page\b(?!s)/g)?.length ?? 0;
  d.kb = Math.round(pdf.length / 1024);
  d.hash = createHash('sha256').update(pdf).digest('hex').slice(0, 10);
}

if (listsOnly) {
  for (const d of docs) measure(d, readFileSync(join(OUT, `${d.name}.pdf`)));
} else {
  const { chromium } = await import(pathToFileURL(pwPath).href);
  const browser = await chromium.launch();
  const page = await browser.newPage();

  // The workbook resolves /fonts, /resources and /scripts like the site does,
  // served straight from the repo (and nowhere outside it).
  let current = '';
  await page.route(`${ORIGIN}/**`, (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/__cuaderno') {
      return route.fulfill({ contentType: 'text/html; charset=utf-8', body: current });
    }
    const file = join(ROOT, decodeURIComponent(pathname));
    if (!file.startsWith(ROOT + sep)) return route.fulfill({ status: 403 });
    return route.fulfill({ path: file, contentType: MIME[extname(file)] });
  });

  mkdirSync(OUT, { recursive: true });
  for (const d of docs) {
    current = workbook(d);
    await page.goto(`${ORIGIN}/__cuaderno`, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    const missing = await page.evaluate(() =>
      ['600 12px Geist', '500 12px Newsreader'].filter((f) => !document.fonts.check(f)));
    if (missing.length) throw new Error(`discipulado: fonts not loaded (${missing.join(', ')})`);

    const pdf = await page.pdf({
      printBackground: true,
      preferCSSPageSize: true,
      tagged: true,
      outline: true,
    });
    writeFileSync(join(OUT, `${d.name}.pdf`), pdf);
    measure(d, pdf);
    console.log(`discipulado: ${d.name}.pdf (${d.pages} pages, ${d.kb} KB)`);
  }
  await browser.close();
}

/* ── The download list on /discipulado/ ──────────────────────────────────── */
const levels = [...new Set(docs.map((d) => d.level))];
const list = String(html`
${levels.map((level) => html`<div class="dscp-materials__level">
  <h3 class="dscp-materials__level-title">Nivel ${level}: ${levelNames.get(level) ?? ''}</h3>
  <ol class="dscp-materials__list">
${docs.filter((d) => d.level === level).map((d) => html`    <li class="dscp-material">
      <p class="dscp-material__week"><span class="dscp-material__week-label">Semana</span> <span class="dscp-material__num">${d.week}</span></p>
      <div class="dscp-material__body">
        <h4 class="dscp-material__title">${d.title}</h4>
        <p class="dscp-material__desc">${d.description}</p>
      </div>
      <div class="dscp-material__action">
        <a class="ird-btn ird-btn--outline ird-btn--teal dscp-material__link" href="/resources/discipulado/${d.name}.pdf?v=${d.hash}" download="discipulado-${d.name}.pdf">Descargar PDF<span class="sr-only">: semana ${d.week}, ${d.title}</span></a>
        <p class="dscp-material__meta">${d.pages} páginas, ${d.kb} KB</p>
      </div>
    </li>
`)}  </ol>
</div>
`)}`);

/* ── The bookcase on the homepage: a shelf per level ─────────────────────── */
// The pile is a depth carousel (js/components/bookshelf.js): --d is a book's
// place in it, 0 in front; the static values are the pile without JavaScript.
// An arrow on each edge of the pile. After the shelf, download and preview for
// the book in front (bookshelf.js repoints them), drawn beside the pile or
// under the shelf; the cover already names the book, so its name is said only
// to a screen reader.
const ICON = (d) => raw(`<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`);
const DOWNLOAD = 'M12 4v11M7 10l5 5 5-5M5 20h14';
const PREVIEW = 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6z';
const meta = (d) => `PDF de ${d.pages} páginas`;
const pdf = (d) => `/resources/discipulado/${d.name}.pdf?v=${d.hash}`;
const book = (d, i) => html`        <a class="book" href="${pdf(d)}" download="discipulado-${d.name}.pdf" style="--d: ${i}"
           data-week="Semana ${d.week}" data-title="${d.title}" data-meta="${meta(d)}">
          <span class="book__cover" aria-hidden="true">
            <svg class="book__mark" viewBox="0 0 2142 858" focusable="false"><use href="#ird-mark"></use></svg>
            <span class="book__level">Nivel ${d.level}</span>
            <span class="book__week">Semana ${d.week}</span>
            <span class="book__title">${d.title}</span>
          </span>
          <span class="sr-only">Descargar el cuaderno de la semana ${d.week}, ${d.title} (${meta(d)})</span>
        </a>
`;
const shelf = String(html`
<ol class="shelves">
${[...levelNames.keys()].sort((a, b) => a - b).map((level) => {
  const mine = docs.filter((d) => d.level === level);
  const name = html`<h4 class="shelf__label">Nivel ${level}: ${levelNames.get(level)}</h4>`;
  if (!mine.length) {
    return html`  <li class="shelf shelf--soon">
    ${name}
    <div class="shelf__space"><p class="shelf__note">Pronto<span class="sr-only">: aquí estarán los cuadernos de este nivel</span></p></div>
  </li>
`;
  }
  const [front] = mine;
  return html`  <li class="shelf">
    ${name}
    <div class="shelf__space">
      <div class="books__stage">
        <button type="button" class="books__arrow books__arrow--prev" data-prev aria-label="Cuaderno anterior">${ICON('M15 6l-6 6 6 6')}</button>
        <div class="books" data-books style="--n: ${mine.length}">
${mine.map(book)}        </div>
        <button type="button" class="books__arrow books__arrow--next" data-next aria-label="Cuaderno siguiente">${ICON('M9 6l6 6-6 6')}</button>
      </div>
    </div>
    <div class="books__panel">
      <p class="books__now sr-only" aria-live="polite">Semana ${front.week}: ${front.title} (${meta(front)})</p>
      <a class="books__action books__action--download" href="${pdf(front)}" download="discipulado-${front.name}.pdf" data-download><span class="books__action-icon">${ICON(DOWNLOAD)}</span><span class="books__action-label">Descargar</span></a>
      <a class="books__action" href="${pdf(front)}" target="_blank" rel="noopener" data-preview><span class="books__action-icon">${ICON(PREVIEW)}</span><span class="books__action-label">Vista previa<span class="sr-only"> (se abre en una pestaña nueva)</span></span></a>
    </div>
  </li>
`;
})}</ol>
`);

function writeRegion(file, start, end, body) {
  const pageHtml = readFileSync(file, 'utf8');
  const from = pageHtml.indexOf(start);
  const to = pageHtml.indexOf(end);
  if (from < 0 || to < from) {
    console.error(`discipulado: ${relative(ROOT, file)} has no ${start} … ${end} region`);
    process.exit(1);
  }
  writeFileSync(file, pageHtml.slice(0, from + start.length) + body + pageHtml.slice(to));
}

writeRegion(PAGE, START, END, list);
console.log(`discipulado: ${relative(ROOT, PAGE)} lists ${docs.length} workbooks`);
// The end marker keeps its indentation inside the Discipulado column.
writeRegion(HOME, '<!-- BUILD-CUADERNOS -->', '<!-- /BUILD-CUADERNOS -->', `${shelf}            `);
console.log(`discipulado: ${relative(ROOT, HOME)} shelves ${docs.length} workbooks on ${levelNames.size} levels`);
