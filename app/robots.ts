import type { MetadataRoute } from "next";
import { SITE } from "./lib/seo";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: [
        // halaman akun, kerja, transaksi, dan detail berbasis ?id= (isinya hanya ada di browser pengguna)
        "/profil", "/dokumen", "/masuk", "/verifikasi",
        "/lot-saya", "/pesanan-masuk", "/pendapatan-pabrik", "/pemeriksaan-exim", "/admin",
        "/checkout", "/pesanan-saya", "/pendapatan", "/kelola-workshop", "/produk-saya",
        "/pembayaran", "/pembelian", "/workshop-saya", "/workshop/detail", "/produk/detail",
      ] },
    sitemap: `${SITE}/sitemap.xml`,
  };
}
