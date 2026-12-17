#!/usr/bin/env node
/**
 * scripts/check-contrast.mjs — the palette's promises, asserted (D-042)
 *
 * Resolves css/tokens/colors.css (light :root, the system-dark block and the
 * forced [data-theme="dark"] block) plus css/tokens/seasons.css, then checks:
 *   - every text/surface pair below meets WCAG AA (4.5, or 3 for non-text),
 *   - the two dark blocks agree on every brand token,
 *   - every season accent is ≥ 3:1 on --color-night (the only place it is used).
 *
 * Usage: node scripts/check-contrast.mjs   (exit 1 on any failure)
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const css = readFileSync(join(ROOT, 'css/tokens/colors.css'), 'utf8');
const seasons = readFileSync(join(ROOT, 'css/tokens/seasons.css'), 'utf8');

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
  for (const m of body.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) out[m[1]] = m[2].trim();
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

// [ink, surface, minimum]
const PAIRS = [
  ['color-text', 'color-paper', 4.5], ['color-text', 'color-surface', 4.5], ['color-text', 'color-vellum', 4.5],
  ['color-muted', 'color-paper', 4.5], ['color-muted', 'color-surface', 4.5], ['color-muted', 'color-vellum', 4.5],
  ['gold-ink', 'color-paper', 4.5], ['gold-ink', 'color-surface', 4.5], ['gold-ink', 'color-vellum', 4.5],
  ['color-secondary', 'color-paper', 4.5],
  ['color-link', 'color-paper', 4.5], ['color-link', 'color-surface', 4.5],
  ['night-ink', 'color-night', 4.5], ['night-muted', 'color-night', 4.5], ['night-gold', 'color-night', 4.5],
  ['band-ink', 'color-band', 4.5], ['band-muted', 'color-band', 4.5],
  ['cta-ink', 'cta-fill', 4.5], ['cta-ink', 'cta-fill-hover', 4.5],
  ['color-danger', 'color-paper', 4.5], ['color-danger', 'color-surface', 4.5],
  ['color-success', 'color-paper', 4.5], ['color-success', 'color-surface', 4.5],
  ['seam', 'color-paper', 3], ['seam-on-night', 'color-night', 3],
  ['color-paper', 'color-text', 4.5], // .ird-btn--ink: page-colour label on an ink fill
];

const failures = [];
for (const [label, theme] of [['light', light], ['dark (system)', darkMq], ['dark (forced)', darkForced]]) {
  for (const [ink, surface, min] of PAIRS) {
    try {
      const r = ratio(hex(theme, ink), hex(theme, surface));
      if (r < min) failures.push(`${label}: --${ink} on --${surface} = ${r.toFixed(2)} (< ${min})`);
    } catch (e) {
      failures.push(`${label}: ${e.message}`);
    }
  }
}

const BRAND = ['color-paper', 'color-surface', 'color-vellum', 'color-text', 'color-muted', 'color-night', 'gold-ink', 'seam', 'cta-fill', 'cta-ink', 'color-link', 'color-band'];
for (const t of BRAND) {
  if (darkMq[t] !== darkForced[t]) failures.push(`dark blocks disagree on --${t}: ${darkMq[t]} vs ${darkForced[t]}`);
}

let accents = 0;
for (const m of seasons.matchAll(/data-season-key="([\w-]+)"\]\s*\{\s*--season-accent:\s*(#[0-9a-fA-F]{6})/g)) {
  accents++;
  for (const [label, theme] of [['light', light], ['dark', darkMq]]) {
    const r = ratio(m[2], hex(theme, 'color-night'));
    if (r < 3) failures.push(`season ${m[1]} accent ${m[2]} on night (${label}) = ${r.toFixed(2)} (< 3)`);
  }
}

if (failures.length) {
  console.error(`check-contrast: ${failures.length} failure(s)\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log(`check-contrast: ${PAIRS.length} pairs × 3 palettes and ${accents} season accents pass`);
