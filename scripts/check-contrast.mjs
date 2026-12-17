#!/usr/bin/env node
/**
 * scripts/check-contrast.mjs — the palette's promises, asserted (D-044)
 *
 * Resolves css/tokens/colors.css (light :root, the system-dark block and the
 * forced [data-theme="dark"] block), then checks:
 *   - every ink/surface pair the public site uses meets WCAG AA (4.5:1),
 *   - the two dark blocks agree on every token those pairs use.
 *
 * Usage: node scripts/check-contrast.mjs   (exit 1 on any failure)
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const css = readFileSync(join(ROOT, 'css/tokens/colors.css'), 'utf8');

function block(src, startMarker) {
  const i = src.indexOf(startMarker);
  if (i < 0) throw new Error(`block not found: ${startMarker}`);
  const open = src.indexOf('{', i);
  let depth = 0;
  for (let j = open; j < src.length; j++) {
    if (src[j] === '{') depth++;
    if (src[j] === '}' && --depth === 0) return src.slice(open + 1, j);
  }
  throw new Error(`unclosed block: ${startMarker}`);
}

function vars(body) {
  const out = {};
  // Only this block's own declarations: comments and nested rules are skipped.
  const own = body.replace(/\/\*[\s\S]*?\*\//g, '').replace(/[^{};]*\{[^{}]*\}/g, '');
  for (const m of own.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) out[m[1]] = m[2].replace(/!important/, '').trim();
  return out;
}

const light = vars(block(css, ':root {'));
const mqBody = block(css, '@media (prefers-color-scheme: dark)');
const darkMq = { ...light, ...vars(block(mqBody, ':root:not([data-theme="light"]):not([data-theme="dark"]) {')) };
const darkForced = { ...light, ...vars(block(css, ':root[data-theme="dark"] {')) };

function hex(theme, name, seen = new Set()) {
  const v = theme[name];
  if (v == null) throw new Error(`--${name} is not defined`);
  const ref = /^var\(--([\w-]+)\)$/.exec(v);
  if (ref) {
    if (seen.has(ref[1])) throw new Error(`cycle at --${name}`);
    return hex(theme, ref[1], seen.add(ref[1]));
  }
  if (!/^#[0-9a-fA-F]{6}$/.test(v)) throw new Error(`--${name} is not a 6-digit hex: ${v}`);
  return v;
}

const lum = (h) => {
  const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

// [ink, surface] — every pair must reach 4.5:1 in all three palettes.
const PAGE = ['color-bg-light', 'color-surface', 'color-95']; // the page, raised panels, stone bands
const PAIRS = [
  ...PAGE.map((s) => ['color-text', s]),
  ...PAGE.map((s) => ['color-muted', s]),
  ...PAGE.map((s) => ['color-gold-text', s]),   // kickers, scripture references, <strong>
  ['color-danger', 'color-bg-light'], ['color-danger', 'color-surface'],
  ['color-night-ink', 'color-night'], ['color-night-muted', 'color-night'], ['color-night-gold', 'color-night'],
  ['color-surface', 'color-text'],              // .ird-btn--ink: surface label on an ink fill
  ['color-night', 'color-night-gold'],          // .ird-btn--primary / --gold
  ['color-white', 'color-dark'],                // .ird-btn--teal
];

const failures = [];
for (const [label, theme] of [['light', light], ['dark (system)', darkMq], ['dark (forced)', darkForced]]) {
  for (const [ink, surface] of PAIRS) {
    try {
      const r = ratio(hex(theme, ink), hex(theme, surface));
      if (r < 4.5) failures.push(`${label}: --${ink} on --${surface} = ${r.toFixed(2)} (< 4.5)`);
    } catch (e) {
      failures.push(`${label}: ${e.message}`);
    }
  }
}

const USED = [...new Set(PAIRS.flat())];
for (const t of USED) {
  if (darkMq[t] !== darkForced[t]) failures.push(`dark blocks disagree on --${t}: ${darkMq[t]} vs ${darkForced[t]}`);
}

if (failures.length) {
  console.error(`check-contrast: ${failures.length} failure(s)\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log(`check-contrast: ${PAIRS.length} pairs × 3 palettes pass (AA 4.5:1)`);
