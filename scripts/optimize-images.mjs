// Re-encodes the heavy images into web formats. Run: npm run images
// Originals are left in place; the site references the optimized copies.
import sharp from 'sharp';
import { mkdirSync, statSync } from 'node:fs';

const OUT = 'assets/opt';
mkdirSync(OUT, { recursive: true });
const kb = (f) => Math.round(statSync(f).size / 1024) + ' KB';

const jobs = [
  // Hero engraving (LCP). One 1920px size: phones scale it up to cover the hero, so smaller looks soft.
  ...[1920].flatMap((w) => [
    { src: 'assets/Vintage New England Countryside Engraving.png', out: `${OUT}/hero-${w}.avif`, w, fmt: 'avif', q: 55 },
    { src: 'assets/Vintage New England Countryside Engraving.png', out: `${OUT}/hero-${w}.webp`, w, fmt: 'webp', q: 74 },
    { src: 'assets/Vintage New England Countryside Engraving.png', out: `${OUT}/hero-${w}.jpg`, w, fmt: 'jpeg', q: 78 },
  ]),
  { src: 'assets/cta-landscape.jpg', out: `${OUT}/cta-landscape.avif`, w: 1024, fmt: 'avif', q: 55 },
  { src: 'assets/cta-landscape.jpg', out: `${OUT}/cta-landscape.webp`, w: 1024, fmt: 'webp', q: 74 },
  // Wordmark is shown at most 235px wide: 2x = 470px.
  { src: 'assets/sunday-wordmark.png', out: `${OUT}/sunday-wordmark.png`, w: 470, fmt: 'png' },
  { src: 'assets/sunday-wordmark.png', out: `${OUT}/sunday-wordmark.webp`, w: 470, fmt: 'webp', q: 90 },
  // System art is shown at 342px wide: 2x is the source size, so only re-encode.
  ...['essential', 'soft', 'complete'].map((n) => ({ src: `assets/price-${n}.png`, out: `${OUT}/price-${n}.webp`, fmt: 'webp', q: 82 })),
];

for (const j of jobs) {
  let img = sharp(j.src);
  if (j.w) img = img.resize({ width: j.w, withoutEnlargement: true });
  if (j.fmt === 'avif') img = img.avif({ quality: j.q, effort: 6 });
  if (j.fmt === 'webp') img = img.webp({ quality: j.q, effort: 6 });
  if (j.fmt === 'jpeg') img = img.jpeg({ quality: j.q, mozjpeg: true, progressive: true });
  if (j.fmt === 'png') img = img.png({ palette: true, quality: 90, compressionLevel: 9 });
  await img.toFile(j.out);
  console.log(`${j.out.padEnd(36)} ${kb(j.src).padStart(8)} -> ${kb(j.out)}`);
}

// Social share card: 1200x630 crop of the engraving with the wordmark.
const mark = await sharp('assets/sunday-wordmark.png').resize({ width: 420 }).toBuffer();
await sharp('assets/Vintage New England Countryside Engraving.png')
  .resize(1200, 630, { fit: 'cover', position: 'bottom' })
  .composite([{ input: mark, gravity: 'northwest', top: 48, left: 56 }])
  .jpeg({ quality: 82, mozjpeg: true })
  .toFile(`${OUT}/og-image.jpg`);
console.log(`${OUT}/og-image.jpg`.padEnd(36), kb(`${OUT}/og-image.jpg`));
