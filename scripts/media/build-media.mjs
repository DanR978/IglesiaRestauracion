#!/usr/bin/env node
/**
 * scripts/media/build-media.mjs — responsive images + the home hero video (D-042)
 *
 * Downloads the originals from the public Supabase `web-images` bucket into a
 * gitignored cache (node_modules/.cache/ird-media) and writes same-origin,
 * right-sized files the pages reference:
 *   resources/media/img/<slug>-{640,1280,1920}.webp   (never upscaled)
 *   resources/media/video/home-hero-{540,720}.mp4     (ffmpeg, if installed)
 *   resources/media/img/home-hero-{640,1280,1920}.webp (poster: first frame)
 *
 * Video: the 104.8 MB original is trimmed to its first VIDEO_SECONDS seconds,
 * muted, H.264 + faststart:
 *   ffmpeg -ss 0 -t 12 -i hero-desktop.mp4 -an -vf scale=-2:720,fps=24 \
 *          -c:v libx264 -crf 28 -preset slow -profile:v high -pix_fmt yuv420p \
 *          -movflags +faststart home-hero-720.mp4
 *
 * Usage: node scripts/media/build-media.mjs   (needs `npm ci` for sharp)
 */
import { existsSync, mkdirSync, writeFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';

const ROOT = resolve(import.meta.dirname, '../..');
const BUCKET = 'https://snqwxgyhfiinouewxgiy.supabase.co/storage/v1/object/public/web-images/';
const CACHE = join(ROOT, 'node_modules/.cache/ird-media');
const IMG_OUT = join(ROOT, 'resources/media/img');
const VIDEO_OUT = join(ROOT, 'resources/media/video');
const WIDTHS = [640, 1280, 1920];
const VIDEO_SECONDS = 12;

const IMAGES = {
  estudio: 'bibleStudy.jpg',
  adoracion: 'worshipers.jpg',
  'adoracion-2': 'worshipers_2.jpg',
  pastor: 'pastor.jpg',
  'proximos-pasos': 'next_step.jpg',
  salvacion: 'salvation.jpg',
  bautismo: 'bautismo.jpg',
  servir: 'serve.jpg',
  visita: 'canonical_website_visit.png',
  biblia: 'content/open_bible.webp',
  iglesia: 'content/iglesia.webp',
  centro: 'content/center_piece.webp',
  personas: 'content/personas.webp',
  caida: 'content/caida.webp',
  'bautismo-2': 'content/bautismo.webp',
  hermanos: 'content/hermanos.webp',
};

for (const dir of [CACHE, IMG_OUT, VIDEO_OUT]) mkdirSync(dir, { recursive: true });

async function download(name) {
  const file = join(CACHE, name.replaceAll('/', '__'));
  if (existsSync(file)) return file;
  const res = await fetch(BUCKET + name);
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  return file;
}

async function webpSet(slug, input) {
  const meta = await sharp(input).metadata();
  for (const w of WIDTHS) {
    const width = Math.min(w, meta.width);
    const out = join(IMG_OUT, `${slug}-${w}.webp`);
    await sharp(input).rotate().resize({ width, withoutEnlargement: true })
      .webp({ quality: w === 640 ? 70 : 72, effort: 6 }).toFile(out);
  }
  const kb = (w) => Math.round(statSync(join(IMG_OUT, `${slug}-${w}.webp`)).size / 1024);
  console.log(`img ${slug}: ${meta.width}x${meta.height} → ${WIDTHS.map((w) => `${w}:${kb(w)}KB`).join(' ')}`);
}

for (const [slug, name] of Object.entries(IMAGES)) {
  await webpSet(slug, await download(name));
}

let ffmpeg = true;
try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); } catch { ffmpeg = false; }
if (!ffmpeg) {
  console.warn('ffmpeg not found: skipping the hero video (pages fall back to the poster).');
} else {
  const src = await download('hero-desktop.mp4');
  for (const h of [540, 720]) {
    const out = join(VIDEO_OUT, `home-hero-${h}.mp4`);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '0', '-t', String(VIDEO_SECONDS), '-i', src, '-an',
      '-vf', `scale=-2:${h},fps=24`, '-c:v', 'libx264', '-crf', h === 720 ? '28' : '30', '-preset', 'slow',
      '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out]);
    console.log(`video ${h}p: ${(statSync(out).size / 1048576).toFixed(2)} MB`);
  }
  const frame = join(CACHE, 'hero-poster.png');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '0.5', '-i', src, '-frames:v', '1', frame]);
  await webpSet('home-hero', frame);
}
