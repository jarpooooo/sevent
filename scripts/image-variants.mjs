// Buat varian lebar kecil untuk tiap public/images/*.webp (nama.w256.webp, nama.w480.webp, nama.w960.webp).
// Static export tidak punya optimasi gambar Next; image-loader.ts memilih varian ini lewat srcset.
// Jalankan ulang setelah menambah atau mengganti gambar: node scripts/image-variants.mjs
// sharp ikut terpasang sebagai dependensi Next, jadi tidak ditambahkan ke package.json.
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

export const WIDTHS = [256, 480, 960];
const DIR = "public/images";

for (const f of await readdir(DIR)) {
  if (!f.endsWith(".webp") || /\.w\d+\.webp$/.test(f)) continue;
  const src = join(DIR, f);
  const { width = 0 } = await sharp(src).metadata();
  for (const w of WIDTHS) {
    // varian tidak pernah lebih besar dari aslinya
    const out = join(DIR, f.replace(/\.webp$/, `.w${w}.webp`));
    await sharp(src).resize({ width: Math.min(w, width), withoutEnlargement: true }).webp({ quality: 72 }).toFile(out);
  }
  console.log("varian", f);
}
