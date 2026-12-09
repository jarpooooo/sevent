import type { MetadataRoute } from "next";
import { abs } from "./lib/seo";

export const dynamic = "force-static";

/**
 * Hanya halaman publik yang bisa diakses tanpa login. Halaman peran (UMKM, Pabrik, Pengguna, Admin) tidak ikut.
 * Tanggal ubah memakai waktu build, jadi berganti setiap kali situs dipublikasikan ulang.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date(Number(process.env.BUILD_TIME) || Date.now());
  return ["/", "/tentang", "/alur-kerja", "/kontak"].map((p) => ({
    url: abs(p),
    lastModified,
    changeFrequency: p === "/" ? ("weekly" as const) : ("monthly" as const),
    priority: p === "/" ? 1 : 0.7,
  }));
}
