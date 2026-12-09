import type { Metadata } from "next";
import dynamic from "next/dynamic";
import JsonLd from "../../components/seo/JsonLd";
import { FAQ_ITEMS } from "../../features/publik/home/faq-data";
import { pageMeta } from "../../lib/seo";
import GradeKain from "../../features/publik/home/GradeKain";
import MaterialStrip from "../../features/publik/home/MaterialStrip";
import StickyScrollStory from "../../features/publik/home/StickyScrollStory";

// Bagian klien di bawah layar pertama dipecah jadi chunk sendiri. HTML-nya tetap dirender server,
// tetapi hidrasinya berlangsung per bagian (bukan satu tugas panjang) dan bundle awal lebih kecil.
const Pernyataan = dynamic(() => import("../../features/publik/home/Pernyataan"));
const StageSteps = dynamic(() => import("../../features/publik/home/StageSteps"));
const UmkmDemo = dynamic(() => import("../../features/publik/home/UmkmDemo"));
const Faq = dynamic(() => import("../../features/publik/home/Faq"));

const STORY = [
  "Pada 2024, sekitar 803 ribu ton sampah tekstil tercatat di Indonesia.",
  "Pada 2023, Indonesia punya 3.775 perusahaan tekstil dan pakaian jadi skala menengah dan besar.",
  "Bagaimana kalau sisa kain pabrik dipakai lagi? Kainara menghubungkan pabrik berikat dan non-berikat dengan UMKM yang bisa mengolah kainnya.",
  "Pada 2024, ada sekitar 594 ribu usaha mikro dan kecil pakaian jadi di Indonesia. Bagi sebagian usaha ini, sisa kain bisa jadi bahan untuk karya baru.",
];

export const metadata: Metadata = pageMeta(
  "/",
  "Kainara | Sisa kain pabrik. Karya baru UMKM.",
  "Kainara menyambungkan pabrik yang punya sisa kain dengan UMKM pengolah. Grade A dan B dijual murah, perca disalurkan gratis, lalu UMKM membuka workshop dan menjual produk olahannya.",
);

export default function Home() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: FAQ_ITEMS.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
        }}
      />
      <main>
        <StickyScrollStory
          texts={STORY}
          introTitle="Kainara"
          image="/images/hero.webp"
          finale={{
            title: ["Sisa kain pabrik.", "Karya baru UMKM."],
            body: "Pabrik menyalurkan sisa kain yang sudah dipilah. UMKM mengolahnya, membuka kelas workshop, dan menjual produknya.",
            primary: { label: "Masuk atau daftar", href: "/masuk" },
            secondary: { label: "Baca kisah kami", href: "/tentang" },
          }}
        />
        <Pernyataan />
        <StageSteps />
        <MaterialStrip />
        <UmkmDemo />
        <GradeKain />
        <Faq />
      </main>
    </>
  );
}
