"use client";

/**
 * Loader next/image untuk static export: pilih varian siap pakai (scripts/image-variants.mjs) yang
 * paling kecil tapi masih cukup lebar. Gambar lain (unggahan data URL, logo kurir, SVG) dikirim apa adanya.
 */
const WIDTHS = [256, 480, 960];

/** Nama gambar duplikat yang sudah dihapus; data lama masih bisa merujuknya. */
const ALIAS: Record<string, string> = {
  "alur-umkm": "umkm",
  masuk: "umkm",
  "alur-pabrik": "gudang",
  "chip-1": "stage-2",
  "chip-2": "stage-1",
  "chip-3": "stage-3",
  cta: "stage-2",
  kontak: "hero",
};

export default function imageLoader({ src, width }: { src: string; width: number }) {
  const m = /^\/images\/([^/]+)\.webp$/.exec(src);
  if (!m) return src;
  if (/\.w\d+$/.test(m[1]!)) return src;
  const name = ALIAS[m[1]!] ?? m[1]!;
  const w = WIDTHS.find((v) => v >= width);
  return `/images/${name}${w ? `.w${w}` : ""}.webp`;
}
