import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kainara",
    short_name: "Kainara",
    description: "Marketplace B2B sisa tekstil yang menghubungkan pabrik dengan UMKM penjahit terverifikasi.",
    lang: "id",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#EEF1EA",
    theme_color: "#16746A",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/images/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/images/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
