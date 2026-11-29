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
const AsalBahan = dynamic(() => import("../../features/publik/home/AsalBahan"));
const Faq = dynamic(() => import("../../features/publik/home/Faq"));
const CtaFooter = dynamic(() => import("../../features/publik/home/CtaFooter"));

const STORY = [
  "Sisa kain pabrik sering berakhir menumpuk atau dibakar.",
  "Di sisi lain, pengrajin UMKM butuh bahan yang jelas asalnya.",
  "Kainara menyambungkan pabrik dan UMKM sesuai grade kainnya.",
  "Dari bahan sisa, tumbuh kelas menjahit dan produk siap jual.",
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
        <AsalBahan />
        <Faq />
      </main>
      <CtaFooter />
    </>
  );
}
