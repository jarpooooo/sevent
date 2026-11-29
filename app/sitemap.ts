import type { MetadataRoute } from "next";
import { SITE } from "./lib/seo";

export const dynamic = "force-static";

/** Hanya halaman publik yang bisa diakses tanpa login. Halaman peran (UMKM, Pabrik, Pengguna, Admin) tidak ikut. */
export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/tentang", "/alur-kerja", "/kontak"].map((p) => ({
    url: `${SITE}${p}`,
    changeFrequency: "weekly" as const,
    priority: p === "" ? 1 : 0.7,
  }));
}
