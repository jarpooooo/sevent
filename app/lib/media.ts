/**
 * Alamat foto konten (lot, produk, workshop, kegiatan lapangan). Bila Supabase dikonfigurasi, fotonya dibaca dari
 * Supabase Storage (folder `konten/` di bucket); bila tidak, dari berkas bawaan di /images (tetap ada sebagai cadangan).
 * Foto situs (hero, logo, ilustrasi) tidak lewat sini: tetap disajikan Hosting.
 */
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "").replace(/\/(rest|storage)\/v1$/, "") ?? "";
const BUCKET = process.env.NEXT_PUBLIC_SUPABASE_BUCKET || "kainara-media";

export const media = (path: string) => (URL_ ? `${URL_}/storage/v1/object/public/${BUCKET}/konten/${path}` : `/images/${path}`);

/** Gambar cadangan aman bila dokumen lama di database tidak punya alamat foto. */
export const FALLBACK_IMAGE = "/images/hero.webp";

/** Pastikan src selalu string valid agar <Image> tidak pernah gagal karena nilai kosong. */
export const safeImg = (src?: string | null, fallback = FALLBACK_IMAGE) => {
  const s = typeof src === "string" ? src.trim() : "";
  return s || fallback;
};

/** Hanya foto akar `/images/<nama>.webp` yang punya varian `.w256/.w480/.w960`; selain itu lewati srcset duplikat. */
export const isUnoptimizedImg = (src?: string | null) => !src || !/^\/images\/[^/]+\.webp$/.test(src);
