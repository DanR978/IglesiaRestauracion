#!/usr/bin/env node
// scripts/build-heads.mjs
// ─────────────────────────────────────────────────────────────────────────────
// Single source of truth for the <head> of every public page.
//
// The generated region (<!-- BUILD-HEAD --> … <!-- /BUILD-HEAD -->) is built from:
//   1. the shared template below (fonts, icons, PWA, boot script, chrome JS),
//   2. the PAGES map (title + flags: noGa, notFound, crumb), and
//   3. the page's sidecar seo/heads/<slug>.json — description, robots,
//      canonical, ogImage and JSON-LD. Edit the sidecar, never the region.
// FAQPage JSON-LD is generated from the page's visible FAQ (.accordion-faq__*),
// so the answers search engines read are always the ones visitors read.
//
// Usage:
//   node scripts/build-heads.mjs                 every page
//   node scripts/build-heads.mjs --only <path>   one page (e.g. visitanos/index.html)
// ─────────────────────────────────────────────────────────────────────────────

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://www.irdlex.org';
const BRAND = 'Iglesia Restauración Divina';
const SUPABASE = 'https://snqwxgyhfiinouewxgiy.supabase.co';
const DEFAULT_OG = `${SITE}/resources/brand/og-default.png`;
const THEME = '#10262C';

const PAGES = {
  'index.html': {
    title: 'Iglesia Cristiana Hispana en Lexington, KY · Restauración Divina',
    ogTitle: `${BRAND} · Amar hasta restaurar`,
  },
  'quienes-somos/index.html':        { title: `Quiénes Somos · ${BRAND}` },
  'lideres/index.html':              { title: `Nuestros Líderes · ${BRAND}` },
  'vision-valores/index.html':       { title: `Visión y Valores · ${BRAND}` },
  'doctrina/index.html':             { title: `Nuestra Doctrina · ${BRAND}` },
  'contacto/index.html':             { title: `Contáctanos · ${BRAND}` },
  'visitanos/index.html':            { title: `Visítanos · ${BRAND}` },
  'proximos-pasos/index.html':       { title: `Próximos Pasos · ${BRAND}` },
  'discipulado/index.html':          { title: `Discipulado · ${BRAND}` },
  'oracion/index.html':              { title: `Pide oración · ${BRAND}` },
  'discipulado/grupo/index.html':    { title: `Unirme a Discipulado · ${BRAND}` },
  'eventos/index.html':              { title: `Eventos · ${BRAND}` },
  'calendario/index.html':           { title: `Calendario · ${BRAND}` },
  'sermones/index.html':             { title: `Sermones · ${BRAND}` },
  'galeria/index.html':              { title: `Galería · ${BRAND}` },
  'galeria/album/index.html':        { title: `Álbum · Galería · ${BRAND}` },
  'donacion/index.html':             { title: `Dar · ${BRAND}` },
  'linktree/index.html':             { title: `Enlaces · ${BRAND}` },
  'poliza-de-privacidad/index.html': { title: `Política de Privacidad · ${BRAND}` },
  'navidad/index.html':              { title: `Navidad: Emanuel, Dios con nosotros · ${BRAND}` },
  'semana-santa/index.html':         { title: `Semana Santa: de la cruz a la tumba vacía · ${BRAND}` },
  'accion-de-gracias/index.html':    { title: `Acción de Gracias · ${BRAND}` },
  'eventos/evento.html':             { title: `Evento · ${BRAND}`, noGa: true, crumb: false },
  'eventos/evento-especial.html':    { title: `Evento especial · ${BRAND}`, noGa: true, crumb: false },
  'eventos/registro.html':           { title: `Inscripción · ${BRAND}`, noGa: true, crumb: false },
  '404.html':                        { title: `Página no encontrada · ${BRAND}`, noGa: true, notFound: true, crumb: false },
};

const CRUMB = {
  '': 'Inicio',
  'quienes-somos': 'Quiénes Somos',
  'lideres': 'Nuestros Líderes',
  'vision-valores': 'Visión y Valores',
  'doctrina': 'Doctrina',
  'contacto': 'Contacto',
  'visitanos': 'Visítanos',
  'proximos-pasos': 'Próximos Pasos',
  'discipulado': 'Discipulado',
  'oracion': 'Pide oración',
  'discipulado/grupo': 'Unirme',
  'eventos': 'Eventos',
  'calendario': 'Calendario',
  'sermones': 'Sermones',
  'galeria': 'Galería',
  'galeria/album': 'Álbum',
  'donacion': 'Dar',
  'linktree': 'Enlaces',
  'poliza-de-privacidad': 'Política de Privacidad',
  'navidad': 'Navidad',
  'semana-santa': 'Semana Santa',
  'accion-de-gracias': 'Acción de Gracias',
};

const START = '<!-- BUILD-HEAD -->';
const END = '<!-- /BUILD-HEAD -->';

const sidecarSlug = (page) => page.replace(/\/index\.html$|\.html$/, '').replace(/\//g, '-') || 'index';
const attr = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const ldScript = (obj) => `<script type="application/ld+json">\n${JSON.stringify(obj, null, 2).replace(/</g, '\\u003c')}\n    </script>`;

function breadcrumb(page) {
  const route = page.replace(/index\.html$/, '').replace(/\/$/, '');
  if (!route) return null;
  const items = [{ name: CRUMB[''], item: `${SITE}/` }];
  let acc = '';
  for (const seg of route.split('/')) {
    acc = acc ? `${acc}/${seg}` : seg;
    items.push({ name: CRUMB[acc] || seg, item: `${SITE}/${acc}/` });
  }
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, ...it })),
  };
}

const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();

function faqPage(body) {
  const items = [];
  const re = /<button[^>]*class="[^"]*\baccordion-faq__question\b[^"]*"[^>]*>([\s\S]*?)<\/button>\s*<div[^>]*class="[^"]*\baccordion-faq__answer\b[^"]*"[^>]*>([\s\S]*?)<\/div>/g;
  for (const m of body.matchAll(re)) {
    const q = text(m[1].replace(/<span[^>]*accordion-faq__icon[\s\S]*?<\/span>/, ''));
    const a = text(m[2]);
    if (q && a) items.push({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } });
  }
  return items.length ? { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: items } : null;
}

function bootScript() {
  // Pre-paint: html.js, html.motion (unless reduced motion) and the loader
  // gate: «el hilo» covers a session's first page, a page reached from an
  // internal link (js/app/loader.js leaves the click time in ird.nav, so the
  // drawing continues where the link started it) and back/forward.
  // ?loader=0|1 skips or forces it.
  // Kept tiny: it blocks first paint.
  return `<script>(function(h){h.classList.add('js');var rm=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;if(!rm)h.classList.add('motion');try{var s=sessionStorage,n=performance.getEntriesByType('navigation')[0],q=new URLSearchParams(location.search).get('loader'),k=Number(s.getItem('ird.nav'))||0,w=k?'nav':n&&n.type==='back_forward'?'back':s.getItem('ird.seen')?'':'first';s.removeItem('ird.nav');s.setItem('ird.seen','1');if(q==='0')w='';else if(q==='1'&&!w)w='first';if(!rm&&w){h.classList.add('is-loading');h.dataset.loader=w;h.style.setProperty('--loader-elapsed',(w==='nav'?Math.min(Math.max(Date.now()-k,0),4500):0)+'ms')}}catch(e){}})(document.documentElement)</script>`;
}

function buildHead(page, data, body) {
  const file = resolve(ROOT, 'seo/heads', `${sidecarSlug(page)}.json`);
  const seo = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
  const description = seo.description ?? '';
  const robots = seo.robots ?? (data.notFound ? 'noindex, follow' : 'index, follow');
  const canonical = data.notFound ? '' : (seo.canonical ?? `${SITE}/${page.replace(/index\.html$/, '')}`);
  const ogImage = seo.ogImage ?? DEFAULT_OG;
  const ogTitle = seo.ogTitle ?? data.ogTitle ?? data.title;

  const ld = [...(seo.jsonld ?? [])];
  const faq = faqPage(body);
  if (faq) ld.push(faq);
  const crumb = data.crumb === false ? null : breadcrumb(page);
  if (crumb) ld.push(crumb);

  const analytics = `<script defer src="/js/lib/analytics.js"${data.noGa ? ' data-no-ga' : ''}${data.notFound ? ' data-not-found' : ''}></script>`;

  return `${START}
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
    <meta name="robots" content="${attr(robots)}">
    <title>${data.title}</title>
    <meta name="description" content="${attr(description)}">
    <meta name="author" content="${BRAND}">${canonical ? `\n    <link rel="canonical" href="${attr(canonical)}">` : ''}
    <meta name="color-scheme" content="light dark">
    <meta name="theme-color" content="${THEME}">
    ${bootScript()}

    <link rel="preconnect" href="${SUPABASE}" crossorigin>
    <link rel="preload" href="/fonts/geist/geist-latin.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="preload" href="/fonts/newsreader/newsreader-latin.woff2" as="font" type="font/woff2" crossorigin>

    <link rel="icon" href="/resources/brand/favicon.svg" type="image/svg+xml">
    <link rel="icon" href="/resources/brand/favicon-32.png" sizes="32x32" type="image/png">
    <link rel="apple-touch-icon" href="/resources/brand/apple-touch-icon.png">
    <link rel="manifest" href="/manifest.json">
    <meta name="application-name" content="IRDLex">
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
    <meta name="mobile-web-app-capable" content="yes">
    <meta name="format-detection" content="telephone=no">

    <meta property="og:site_name" content="${BRAND}">
    <meta property="og:title" content="${attr(ogTitle)}">
    <meta property="og:description" content="${attr(description)}">${canonical ? `\n    <meta property="og:url" content="${attr(canonical)}">` : ''}
    <meta property="og:type" content="website">
    <meta property="og:locale" content="es_US">
    <meta property="og:image" content="${attr(ogImage)}">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${attr(ogTitle)}">
    <meta name="twitter:description" content="${attr(description)}">
    <meta name="twitter:image" content="${attr(ogImage)}">

    <base href="/">

    <link rel="stylesheet" href="/css/style.css">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.0/css/all.min.css" integrity="sha512-Avb2QiuDEEvB4bZJYdft2mNjVShBftLdPG8FJ0V7irTLQ8Uo0qcPxh4Plq7G5tGm0rU+1SPhVotteLpBERwTkw==" crossorigin="anonymous" referrerpolicy="no-referrer" media="print" onload="this.media='all'">
    <noscript><link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.0/css/all.min.css"></noscript>

    <!-- Legacy reveal classes start hidden until JS adds .visible; without JS,
         show them. (The new [data-reveal] hooks only hide under html.motion.) -->
    <noscript><style>
      .animate-fade-in,.animate-fade-up,.animate-slide-in-left,.animate-slide-in-right,
      .animate-reveal-image,.animate-reveal-text,.scroll-blur-in,.scroll-fade,.scroll-fade-up,
      .scroll-fade-left,.scroll-fade-right,.scroll-fade-scale,.reveal-stagger,.fade-in,
      .image-swipe-reveal{opacity:1!important;transform:none!important;filter:none!important}
    </style></noscript>

    <script type="module" src="/js/app/site.js"></script>
    ${analytics}
${ld.map((o) => `    ${ldScript(o)}`).join('\n')}
    ${END}`;
}

function processPage(page, data) {
  const file = resolve(ROOT, page);
  if (!existsSync(file)) { console.warn(`[head] missing: ${page}`); return false; }
  const html = readFileSync(file, 'utf8');
  const headOpen = html.indexOf('<head>');
  const headClose = html.indexOf('</head>');
  if (headOpen === -1 || headClose === -1) { console.warn(`[head] no <head> in ${page}`); return false; }

  const headInner = html.slice(headOpen + 6, headClose);
  const generated = buildHead(page, data, html.slice(headClose));
  const newInner = headInner.includes(START) && headInner.includes(END)
    ? headInner.replace(new RegExp(`${START}[\\s\\S]*?${END}`), () => generated)
    : `\n    ${generated}\n  `;          // first run: the whole head becomes the region

  if (newInner === headInner) return false;
  writeFileSync(file, html.slice(0, headOpen + 6) + newInner + html.slice(headClose), 'utf8');
  return true;
}

const onlyIdx = process.argv.indexOf('--only');
const only = onlyIdx > -1 ? process.argv[onlyIdx + 1]?.replace(/\\/g, '/') : null;
if (only && !PAGES[only]) {
  console.error(`[head] --only: "${only}" is not in PAGES`);
  process.exit(1);
}

let changed = 0;
const targets = only ? [[only, PAGES[only]]] : Object.entries(PAGES);
for (const [page, data] of targets) {
  if (processPage(page, data)) { changed++; console.log(`[head] rebuilt ${page}`); }
}
console.log(`[head] done — ${changed}/${targets.length} pages`);
