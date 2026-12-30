// Converts the design stand-in photos (docs/design/assets/photos/*.png, not committed) to
// WebP under 150 KB in apps/member/src/assets/photos, bundled by Vite and never loaded from
// a remote host. Uses the local ffmpeg (as npm run capture does); no new dependency.
//   node scripts/optimise-photos.mjs
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = join(root, 'docs/design/assets/photos');
const outDir = join(root, 'apps/member/src/assets/photos');
const FFMPEG = process.env.FFMPEG ?? 'ffmpeg';
const LIMIT = 150 * 1024;

/** name -> ffmpeg video filter. Crops keep the subject; sizes cover a 3x phone screen. */
const PHOTOS = {
  welcome: 'scale=1080:-2', // full-bleed portrait, 1080 x 1920
  avatar: "crop='min(iw,ih)':'min(iw,ih)',scale=256:256", // round avatar, 46 px at up to 5x
  serum: "crop='min(iw,ih*4/3)':'min(ih,iw*3/4)',scale=600:450", // product card photo, 4:3
  cream: "crop='min(iw,ih*4/3)':'min(ih,iw*3/4)',scale=600:450",
  petals: 'scale=800:-2', // insight card background
};

mkdirSync(outDir, { recursive: true });
const missing = [];
for (const [name, filter] of Object.entries(PHOTOS)) {
  const src = join(srcDir, `${name}.png`);
  if (!existsSync(src)) {
    missing.push(name);
    continue;
  }
  const out = join(outDir, `${name}.webp`);
  let quality = 82;
  for (;;) {
    const r = spawnSync(
      FFMPEG,
      [
        '-v',
        'error',
        '-y',
        '-i',
        src,
        '-vf',
        filter,
        '-c:v',
        'libwebp',
        '-quality',
        String(quality),
        '-compression_level',
        '6',
        '-preset',
        'photo',
        out,
      ],
      { stdio: 'inherit' },
    );
    if (r.status !== 0) throw new Error(`ffmpeg failed for ${name}`);
    const size = statSync(out).size;
    if (size <= LIMIT || quality <= 40) {
      console.log(`${name}.webp  ${Math.round(size / 1024)} KB  quality ${quality}`);
      if (size > LIMIT) throw new Error(`${name}.webp is still over 150 KB`);
      break;
    }
    quality -= 6;
  }
}
if (missing.length) console.log(`Missing (use the gradient placeholder): ${missing.join(', ')}`);
