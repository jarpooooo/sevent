import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import LotDetail from "../../../../features/umkm/katalog/LotDetail";
import { getLot, getLots } from "../../../../lib/data/lots";
import { relatedLots } from "../../../../lib/domain/lots";
import { isMaterialConnect } from "../../../../lib/domain/types";
import { absUrl } from "../../../../lib/media";
import { pageMeta, SITE } from "../../../../lib/seo";

type Params = Promise<{ slug: string }>;

export async function generateStaticParams() {
  const lots = await getLots();
  // mode Firebase: tidak ada lot saat build; satu parameter penampung supaya rute tetap valid (detail lewat /katalog/lihat)
  return lots.length ? lots.map((l) => ({ slug: l.slug })) : [{ slug: "_" }];
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const lot = await getLot(slug);
  if (!lot) return { title: "Lot tidak ditemukan | Kainara" };
  return pageMeta(`/katalog/${lot.slug}`, `${lot.title} | Katalog Kainara`, `${lot.notes} Contoh demo.`, { url: lot.photo, alt: lot.alt });
}

async function Lot({ params }: { params: Params }) {
  const { slug } = await params;
  const lot = await getLot(slug);
  if (!lot) notFound();
  // Data terstruktur Product hanya menyertakan Offer komersial untuk lot jual berbayar (Grade A dan B)
  const jsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Product",
    name: lot.title,
    description: lot.notes,
    image: absUrl(SITE, lot.photo),
    sku: lot.code,
    category: `${lot.category}, ${lot.material}`,
    ...(!isMaterialConnect(lot) && lot.price
      ? { offers: { "@type": "Offer", price: lot.price, priceCurrency: "IDR", availability: lot.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock", url: `${SITE}/katalog/${lot.slug}` } }
      : {}),
  }).replace(/</g, "\\u003c");
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <LotDetail lot={lot} related={relatedLots(await getLots(), lot)} />
    </>
  );
}

export default function LotPage({ params }: { params: Params }) {
  return (
    <main>
        <Suspense fallback={<div className="min-h-svh" />}>
          <Lot params={params} />
        </Suspense>
    </main>
  );
}
