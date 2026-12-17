#!/usr/bin/env node
/**
 * scripts/check-verses.mjs — scripture is quoted verbatim (D-042)
 *
 * Checks every verse the site shows against the RVR1960 corpus in
 * resources/verses/all-verses.json:
 *   - js/lib/season-content.js  (each entry's `verse`)
 *   - every public HTML page: <figure … data-verse-ref="Juan 1:14"> whose
 *     .verse__text holds the quotation.
 * Whitespace is collapsed before comparing (the corpus has a few double
 * spaces); everything else — accents, capitals, punctuation — must match.
 *
 * Usage: node scripts/check-verses.mjs   (exit 1 on any mismatch)
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = resolve(import.meta.dirname, '..');
const BOOKS = [
  'Génesis', 'Éxodo', 'Levítico', 'Números', 'Deuteronomio', 'Josué', 'Jueces', 'Rut', '1 Samuel', '2 Samuel',
  '1 Reyes', '2 Reyes', '1 Crónicas', '2 Crónicas', 'Esdras', 'Nehemías', 'Ester', 'Job', 'Salmos', 'Proverbios',
  'Eclesiastés', 'Cantares', 'Isaías', 'Jeremías', 'Lamentaciones', 'Ezequiel', 'Daniel', 'Oseas', 'Joel', 'Amós',
  'Abdías', 'Jonás', 'Miqueas', 'Nahúm', 'Habacuc', 'Sofonías', 'Hageo', 'Zacarías', 'Malaquías', 'Mateo',
  'Marcos', 'Lucas', 'Juan', 'Hechos', 'Romanos', '1 Corintios', '2 Corintios', 'Gálatas', 'Efesios', 'Filipenses',
  'Colosenses', '1 Tesalonicenses', '2 Tesalonicenses', '1 Timoteo', '2 Timoteo', 'Tito', 'Filemón', 'Hebreos', 'Santiago', '1 Pedro',
  '2 Pedro', '1 Juan', '2 Juan', '3 Juan', 'Judas', 'Apocalipsis',
];

const corpus = JSON.parse(readFileSync(join(ROOT, 'resources/verses/all-verses.json'), 'utf8'));
const index = new Map(corpus.map((v) => [`${v.book_id}:${v.chapter}:${v.verse}`, v.text]));
const squash = (s) => String(s).replace(/\s+/g, ' ').trim();

function lookup(ref) {
  const m = /^(.+?) (\d+):(\d+)(?:[–-](\d+))?$/.exec(ref.trim());
  if (!m) return { error: `cannot parse reference "${ref}"` };
  const book = BOOKS.indexOf(m[1]) + 1;
  if (!book) return { error: `unknown book "${m[1]}"` };
  const parts = [];
  for (let v = +m[3]; v <= +(m[4] ?? m[3]); v++) {
    const t = index.get(`${book}:${m[2]}:${v}`);
    if (t == null) return { error: `${ref}: verse ${v} is not in the corpus` };
    parts.push(t);
  }
  return { text: squash(parts.join(' ')) };
}

const failures = [];
const check = (where, ref, text) => {
  const found = lookup(ref);
  if (found.error) return failures.push(`${where}: ${found.error}`);
  if (squash(text) !== found.text) {
    failures.push(`${where}: ${ref} does not match RVR1960\n    site:   ${squash(text)}\n    corpus: ${found.text}`);
  }
};

const { SEASON_CONTENT } = await import(pathToFileURL(join(ROOT, 'js/lib/season-content.js')).href);
let count = 0;
for (const [key, c] of Object.entries(SEASON_CONTENT)) {
  check(`season-content ${key}`, c.verse.ref, c.verse.text);
  count++;
}

const SKIP = new Set(['node_modules', 'web', 'dist', 'admin', '.git', 'docs', 'supabase', 'src', 'scripts', 'tests', 'app']);
function* htmlFiles(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* htmlFiles(p);
    else if (name.endsWith('.html')) yield p;
  }
}
const decode = (s) => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&laquo;/g, '«').replace(/&raquo;/g, '»');
const FIG = /<figure\b[^>]*\bdata-verse-ref="([^"]+)"[^>]*>([\s\S]*?)<\/figure>/g;
const TEXT = /class="[^"]*\bverse__text\b[^"]*"[^>]*>([\s\S]*?)<\/blockquote>/;
for (const file of [...htmlFiles(ROOT), join(ROOT, 'src/footer.html'), join(ROOT, 'src/header.html')]) {
  const html = readFileSync(file, 'utf8');
  for (const m of html.matchAll(FIG)) {
    const body = TEXT.exec(m[2]);
    if (!body) { failures.push(`${relative(ROOT, file)}: ${m[1]} has no .verse__text blockquote`); continue; }
    check(relative(ROOT, file), m[1], decode(body[1]));
    count++;
  }
}

if (failures.length) {
  console.error(`check-verses: ${failures.length} problem(s)\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log(`check-verses: ${count} quotations match RVR1960`);
