import type { Metadata } from "next";

export const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://kainara-id.web.app";
export const OG_IMAGE = { url: "/images/og.jpg", width: 1200, height: 630, alt: "Kainara, marketplace sisa tekstil" };

/**
 * Metadata halaman publik: judul, deskripsi, canonical, dan Open Graph/Twitter milik halaman itu sendiri.
 * Open Graph halaman menimpa milik layout secara utuh, jadi gambar bawaan ikut dipasang di sini.
 */
export function pageMeta(path: string, title: string, description: string, image: { url: string; alt: string } = OG_IMAGE): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", locale: "id_ID", siteName: "Kainara", url: path, title, description, images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}
