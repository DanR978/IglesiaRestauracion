#!/usr/bin/env node
/**
 * scripts/media/build-media.mjs — responsive images + the home hero video (D-042)
 *
 * Downloads the originals from the public Supabase `web-images` bucket (IMAGES)
 * and a curated set of photos from the public `gallery` albums (GALLERY) into a
 * gitignored cache (node_modules/.cache/ird-media) and writes same-origin,
 * right-sized files the pages reference:
 *   resources/media/img/<slug>-{640,1280,1920}.webp   (IMAGES + GALLERY; never upscaled)
 *   resources/media/video/home-hero-{540,720}.mp4     (ffmpeg, if installed)
 *   resources/media/img/home-hero-{640,1280,1920}.webp (poster: first frame)
 *
 * Video: the 104.8 MB original is trimmed to its first VIDEO_SECONDS seconds,
 * muted, H.264 + faststart. The whole step is skipped while every home-hero
 * output above exists; delete them to re-encode:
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
const VIDEO_HEIGHTS = [540, 720];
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

// Photos from the public gallery albums, copied here so pages never hotlink storage.
const GALLERY = {
  oracion: 'https://snqwxgyhfiinouewxgiy.supabase.co/storage/v1/object/public/gallery/a694c28f-e3b3-45b8-9c0c-678397611154/18234e84-f4e7-4c1d-ad94-c106e0ced946.jpg',
  'oracion-2': 'https://snqwxgyhfiinouewxgiy.supabase.co/storage/v1/object/public/gallery/9b90bbac-2dcc-463a-8325-53c86f1c9cea/e31b5c28-5afd-4f7a-908a-2fd833487e9d.jpg',
  santuario: 'https://snqwxgyhfiinouewxgiy.supabase.co/storage/v1/object/public/gallery/9b90bbac-2dcc-463a-8325-53c86f1c9cea/4cb0d5e7-01b9-4c57-87a6-7303546de481.jpg',
  familia: 'https://snqwxgyhfiinouewxgiy.supabase.co/storage/v1/object/public/gallery/a3fe6f91-9a52-4d97-b33d-b39a12d3cf36/9ed8aae2-5c0d-47dc-b03b-959c98a7fae5.jpg',
  'familia-2': 'https://snqwxgyhfiinouewxgiy.supabase.co/storage/v1/object/public/gallery/a3fe6f91-9a52-4d97-b33d-b39a12d3cf36/ac7cc706-0aef-4c34-9239-85f8bdba19b1.jpg',
  'navidad-servicio': 'https://snqwxgyhfiinouewxgiy.supabase.co/storage/v1/object/public/gallery/f17e7595-3c2d-4f44-add3-e233f8589314/73690fdc-6715-404f-91ef-2352a8ec3a92.jpg',
  alabanza: 'https://snqwxgyhfiinouewxgiy.supabase.co/storage/v1/object/public/gallery/a694c28f-e3b3-45b8-9c0c-678397611154/4d369c6b-c56b-4fe4-ab3c-f3bb30341269.jpg',
  bienvenida: 'https://snqwxgyhfiinouewxgiy.supabase.co/storage/v1/object/public/gallery/f17e7595-3c2d-4f44-add3-e233f8589314/53ee65a4-3bb0-42e9-8c21-0d9780cb96b6.jpg',
  comunion: 'https://snqwxgyhfiinouewxgiy.supabase.co/storage/v1/object/public/gallery/16a8fb36-dfa7-47ed-b025-30d2112c7832/438e4271-ec2c-4561-9bfb-f7096404e172.jpg',
  ninos: 'https://snqwxgyhfiinouewxgiy.supabase.co/storage/v1/object/public/gallery/080fb779-77e7-4d04-8fb0-c41749748403/5414fd7a-6222-4243-854a-69525605b957.jpg',
  equipo: 'https://snqwxgyhfiinouewxgiy.supabase.co/storage/v1/object/public/gallery/080fb779-77e7-4d04-8fb0-c41749748403/3cac01b4-be4e-4952-9edc-d6b77b5ea59d.jpg',
  'ebv-alabanza': 'https://snqwxgyhfiinouewxgiy.supabase.co/storage/v1/object/public/gallery/6bcac01e-7576-40e9-a499-e7bf960a7e56/a21256ab-7a53-4499-87be-7f9a1ad8855d.jpg',
  predicacion: 'https://snqwxgyhfiinouewxgiy.supabase.co/storage/v1/object/public/gallery/a694c28f-e3b3-45b8-9c0c-678397611154/1f28929f-2605-4c3f-9003-f315dc3308d9.jpg',
  voces: 'https://snqwxgyhfiinouewxgiy.supabase.co/storage/v1/object/public/gallery/a694c28f-e3b3-45b8-9c0c-678397611154/e9a2a771-473a-4beb-97d7-b35da9d0218b.jpg',
  parejas: 'https://snqwxgyhfiinouewxgiy.supabase.co/storage/v1/object/public/gallery/bb421132-43f1-4ba6-be7a-78de1e49ee90/143bd5ac-7abe-4a85-b077-16f6c2043272.jpg',
  ebv: 'https://snqwxgyhfiinouewxgiy.supabase.co/storage/v1/object/public/gallery/6bcac01e-7576-40e9-a499-e7bf960a7e56/068ba9c9-af4d-4c28-a3ea-b8adac21e000.jpg',
  'nino-juego': 'https://snqwxgyhfiinouewxgiy.supabase.co/storage/v1/object/public/gallery/080fb779-77e7-4d04-8fb0-c41749748403/0e954d3e-5637-404d-b127-5d369bcb8e14.jpg',
  'estudio-jovenes': 'https://snqwxgyhfiinouewxgiy.supabase.co/storage/v1/object/public/gallery/9b90bbac-2dcc-463a-8325-53c86f1c9cea/ddf27b9b-60b0-4423-bf84-dfe6ffb4dc99.jpg',
  aniversario: 'https://snqwxgyhfiinouewxgiy.supabase.co/storage/v1/object/public/gallery/16a8fb36-dfa7-47ed-b025-30d2112c7832/fb627668-2a32-4058-8888-9a1c40e03881.jpg',
  'vigilia-navidad': 'https://snqwxgyhfiinouewxgiy.supabase.co/storage/v1/object/public/gallery/f17e7595-3c2d-4f44-add3-e233f8589314/451c670d-b48e-402e-8301-7e74453cb1e2.jpg',
  'madre-hija': 'https://snqwxgyhfiinouewxgiy.supabase.co/storage/v1/object/public/gallery/f17e7595-3c2d-4f44-add3-e233f8589314/a0ac6069-6e50-4117-b635-d5ffaa8ac539.jpg',
};

// Outdoor shots full of grass texture weigh 3-4x the rest at the same quality.
const QUALITY = { familia: 58, 'familia-2': 56, 'nino-juego': 62 };

for (const dir of [CACHE, IMG_OUT, VIDEO_OUT]) mkdirSync(dir, { recursive: true });

async function download(name, url = BUCKET + name) {
  const file = join(CACHE, name.replaceAll('/', '__'));
  if (existsSync(file)) return file;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  return file;
}

async function webpSet(slug, input, q = QUALITY[slug]) {
  const meta = await sharp(input).metadata();
  for (const w of WIDTHS) {
    const width = Math.min(w, meta.width);
    const out = join(IMG_OUT, `${slug}-${w}.webp`);
    await sharp(input).rotate().resize({ width, withoutEnlargement: true })
      .webp({ quality: q ?? (w === 640 ? 70 : 72), effort: 6 }).toFile(out);
  }
  const kb = (w) => Math.round(statSync(join(IMG_OUT, `${slug}-${w}.webp`)).size / 1024);
  console.log(`img ${slug}: ${meta.width}x${meta.height} → ${WIDTHS.map((w) => `${w}:${kb(w)}KB`).join(' ')}`);
}

for (const [slug, name] of Object.entries(IMAGES)) {
  await webpSet(slug, await download(name));
}

for (const [slug, url] of Object.entries(GALLERY)) {
  await webpSet(slug, await download(`gallery/${slug}.jpg`, url));
}

const heroBuilt = [
  ...VIDEO_HEIGHTS.map((h) => join(VIDEO_OUT, `home-hero-${h}.mp4`)),
  ...WIDTHS.map((w) => join(IMG_OUT, `home-hero-${w}.webp`)),
].every((file) => existsSync(file));
let ffmpeg = true;
try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); } catch { ffmpeg = false; }
if (heroBuilt) {
  console.log('video: home-hero outputs exist, skipped (delete them to re-encode).');
} else if (!ffmpeg) {
  console.warn('ffmpeg not found: skipping the hero video (pages fall back to the poster).');
} else {
  const src = await download('hero-desktop.mp4');
  for (const h of VIDEO_HEIGHTS) {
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
