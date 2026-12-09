import type { MetadataRoute } from "next";
import { SITE } from "./lib/seo";

export const dynamic = "force-static";

/**
 * Halaman akun, kerja, dan transaksi memakai meta noindex (lihat layout tiap grup rute). Robots.txt tidak boleh
 * memblokirnya, sebab pesan noindex hanya terbaca bila halamannya boleh dirayapi. Hanya panel admin yang ditutup.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin"] },
    sitemap: `${SITE}/sitemap.xml`,
    host: SITE,
  };
}
