/**
 * Alamat foto konten (lot, produk, workshop, kegiatan lapangan). Bila Supabase dikonfigurasi, fotonya dibaca dari
 * Supabase Storage (folder `konten/` di bucket); bila tidak, dari berkas bawaan di /images (tetap ada sebagai cadangan).
 * Foto situs (hero, logo, ilustrasi) tidak lewat sini: tetap disajikan Hosting.
 */
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "").replace(/\/(rest|storage)\/v1$/, "") ?? "";
const BUCKET = process.env.NEXT_PUBLIC_SUPABASE_BUCKET || "kainara-media";

export const media = (path: string) => (URL_ ? `${URL_}/storage/v1/object/public/${BUCKET}/konten/${path}` : `/images/${path}`);

/** Alamat penuh untuk metadata (OG, JSON-LD): alamat yang sudah mutlak dipakai apa adanya. */
export const absUrl = (site: string, src: string) => (/^https?:\/\//.test(src) ? src : `${site}${src}`);
