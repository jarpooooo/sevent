import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { pageMeta } from "../../lib/seo";
import MaterialStrip from "../../features/publik/home/MaterialStrip";
import StickyScrollStory from "../../features/publik/home/StickyScrollStory";

// Bagian di bawah layar pertama dipecah jadi chunk sendiri. HTML-nya tetap dirender server,
// tetapi hidrasinya berlangsung per bagian (bukan satu tugas panjang) dan bundle awal lebih kecil.
const Pernyataan = dynamic(() => import("../../features/publik/home/Pernyataan"));
const StageSteps = dynamic(() => import("../../features/publik/home/StageSteps"));
const UmkmDemo = dynamic(() => import("../../features/publik/home/UmkmDemo"));
const GradeKain = dynamic(() => import("../../features/publik/home/GradeKain"));
const Faq = dynamic(() => import("../../features/publik/home/Faq"));
const CtaFooter = dynamic(() => import("../../features/publik/home/CtaFooter"));

const STORY = [
  "Pada 2024, sekitar 803 ribu ton sampah tekstil tercatat di Indonesia.",
  "Pada 2023, Indonesia punya 3.775 perusahaan tekstil dan pakaian jadi skala menengah dan besar.",
  "Bagaimana kalau sisa kain pabrik dipakai lagi? Kainara menghubungkan pabrik berikat dan non-berikat dengan UMKM yang bisa mengolah kainnya.",
  "Pada 2024, ada sekitar 594 ribu usaha mikro dan kecil pakaian jadi di Indonesia. Bagi sebagian usaha ini, sisa kain bisa jadi bahan untuk karya baru.",
];

export const metadata: Metadata = pageMeta(
  "/",
  "Kainara | Sisa kain pabrik. Karya baru UMKM.",
  "Platform ekonomi sirkular sisa tekstil dari hulu ke hilir: pabrik menyalurkan kain terpilah (Grade A dan B serta Material Connect), UMKM membuka workshop dan memasarkan produk olahan.",
);

export default function Home() {
  return (
    <>
      <main>
        <StickyScrollStory
          texts={STORY}
          introTitle="Kainara"
          image="/images/hero.webp"
          finale={{
            title: ["Sisa kain pabrik.", "Karya baru UMKM."],
            body: "Satu platform dari hulu ke hilir. Pabrik menyalurkan kain sisa terpilah, UMKM mengolahnya menjadi kelas workshop dan produk siap jual.",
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
      <CtaFooter />
    </>
  );
}
