import type { Metadata } from "next";

export const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://kainara-id.web.app";
export const OG_IMAGE = { url: "/images/og.jpg", width: 1200, height: 630, alt: "Kainara, marketplace sisa tekstil" };

/** Alamat absolut untuk jalur di situs ini ("/" = beranda). */
export const abs = (path: string) => (path === "/" ? `${SITE}/` : `${SITE}${path}`);

/** Data terstruktur BreadcrumbList untuk halaman publik di bawah beranda. */
export function breadcrumb(...items: { name: string; path: string }[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Beranda", path: "/" }, ...items].map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: abs(it.path) })),
  };
}

/** Data terstruktur satu halaman: jenis halaman (WebPage, AboutPage, ContactPage) beserta remah rotinya. */
export function pageLd(type: "WebPage" | "AboutPage" | "ContactPage", path: string, name: string, description: string, crumb?: { name: string }) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": type, "@id": `${abs(path)}#halaman`, url: abs(path), name, description, inLanguage: "id", isPartOf: { "@type": "WebSite", url: SITE } },
      ...(crumb ? [breadcrumb({ name: crumb.name, path })] : []),
    ],
  };
}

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
