"use client";

import { AnimatePresence, m as motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import MosaicLoop from "../../../components/mosaic/MosaicLoop";
import { Icon } from "../../../components/ui/icons";

const EASE = [0.16, 1, 0.3, 1] as const;

const ITEMS = [
  {
    q: "Apa bedanya Grade A dan B dengan Material Connect (Grade C, D, dan E)?",
    a: "Grade A dan B dihitung dari ukuran kain. Grade A: minimal 95% luas layak pakai, potongan utuh minimal 50 × 50 cm atau sisa gulungan minimal 2 m dengan lebar efektif 80%, tanpa cacat di bidang pakai. Grade B: minimal 80% layak pakai, potongan minimal 25 × 25 cm atau gulungan minimal 0,5 m dengan lebar efektif 50%, cacat kecil boleh asal bisa dihindari saat memotong. Keduanya dijual murah ke UMKM lewat harga tetap regional. Lot di bawah batas B dinilai ulang sebagai Grade C, D, atau E dan, bersama potongan campuran, masuk Material Connect: disalurkan gratis (Rp0) tanpa pembayaran dan tanpa potongan marketplace, dan diantar pabrik.",
  },
  {
    q: "Apa fungsi Workshop dan Produk di Kainara?",
    a: "UMKM pengolah dapat membuka kelas workshop mengolah limbah kain untuk masyarakat umum sekaligus menjual produk jadinya. Pembeli mendapat tiket atau nota otomatis, sementara UMKM mendapat rekap omzet, invoice, dan laporan penghasilan.",
  },
  {
    q: "Boleh mengambil atau membeli sebagian lot saja?",
    a: "Boleh. Misalnya 40 kg dari lot 500 kg, sisanya 460 kg tetap tersedia bagi UMKM lain. Batas minimum (MOQ atau minimal ambil) tertera jelas di halaman tiap lot.",
  },
  {
    q: "Bagaimana aturan komisi di Kainara?",
    a: "Untuk transaksi jual lot pabrik (Grade A dan B), potongan marketplace 2% diambil dari penjualan pabrik dan UMKM tidak kena biaya platform. Untuk penyaluran Material Connect (Grade C, D, dan E), biaya bahan dan potongan marketplace adalah Rp0 (gratis) dan diantar pabrik. Untuk penjualan kelas workshop dan produk jadi, komisi 5% dihitung otomatis pada laporan penghasilan UMKM.",
  },
  {
    q: "Bagaimana aturan izin Kawasan Berikat dan dokumen pabrik?",
    a: "Pabrik berstatus Kawasan Berikat wajib mengisi izin KB, kantor pabean, dan menyelesaikan pemeriksaan EXIM sebelum barang dikirim. Untuk pabrik di luar Kawasan Berikat, kolom izin KB bersifat opsional. Sistem membantu menyusun 3 dokumen internal: Invoice Komersial, Laporan Pendukung Kepabeanan, dan Rekonsiliasi Fiskal dan Stok.",
  },
  {
    q: "Siapa saja yang bisa masuk ke Kainara?",
    a: "Ada empat peran: Pabrik sebagai penyuplai sisa kain, UMKM sebagai pengolah bahan sekaligus penyelenggara workshop dan penjual produk, Pengguna (masyarakat umum) untuk ikut workshop dan belanja produk, serta Admin sebagai pengatur verifikasi dan pemantau pengiriman.",
  },
];

// Mosaik penutup foto gudang: [baris, kolom] tile yang tertutup (12 kolom x 2 baris)
export default function Faq() {
  const [open, setOpen] = useState(0);

  return (
    <section
      id="faq"
      aria-label="Pertanyaan yang sering muncul"
      className="mx-auto flex max-w-[1440px] flex-col gap-14 px-5 py-20 sm:px-10 md:gap-20 md:py-[120px]"
    >
      <div className="flex flex-col gap-10 lg:flex-row lg:gap-20">
        <div className="shrink-0 lg:w-[420px]">
          <h2 className="font-display text-[clamp(36px,4.9vw,56px)] leading-[1.06] tracking-[-0.03em]">
            Pertanyaan yang sering muncul.
          </h2>
          <p className="mt-5 max-w-[380px] text-[18px] leading-7 text-text-muted">
            Belum ketemu jawabannya? Tulis ke kami lewat halaman Kontak.
          </p>
          <Link
            href="/kontak"
            className="mt-5 inline-block rounded-[2px] bg-brand px-6 py-3 text-[15px] font-medium text-on-dark transition-colors hover:bg-brand-hover"
          >
            Buka Kontak
          </Link>
        </div>

        <div className="min-w-0 flex-1 border-t border-border">
          {ITEMS.map((it, i) => {
            const isOpen = open === i;
            return (
              <div key={it.q} className="border-b border-border">
                <h3>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={`faq-${i}`}
                    onClick={() => setOpen(isOpen ? -1 : i)}
                    className="flex w-full items-center justify-between gap-6 py-[26px] text-left"
                  >
                    <span className="font-display max-w-[640px] text-[clamp(20px,2vw,26px)] leading-tight tracking-[-0.02em]">
                      {it.q}
                    </span>
                    <motion.span
                      aria-hidden="true"
                      className={`flex size-9 shrink-0 items-center justify-center rounded-full transition-colors duration-300 ${
                        isOpen ? "bg-brand text-on-dark" : "bg-brand-soft text-text"
                      }`}
                      initial={false}
                      animate={{ rotate: isOpen ? 180 : 0 }}
                      transition={{ duration: 0.4, ease: EASE }}
                    >
                      <Icon name={isOpen ? "minus" : "plus"} size={18} />
                    </motion.span>
                  </button>
                </h3>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      id={`faq-${i}`}
                      role="region"
                      key="isi"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.45, ease: EASE }}
                      className="overflow-hidden"
                    >
                      <p className="max-w-[640px] pb-[26px] text-[clamp(16px,1.4vw,18px)] leading-7 text-text-muted">
                        {it.a}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>

      {/* Strip foto gudang + mosaik yang menutup dan membuka pelan, tanpa henti */}
      <div aria-hidden="true" className="relative h-[130px] overflow-hidden bg-inverse sm:h-[180px] lg:h-[225px]">
        <Image
          src="/images/gudang.webp"
          alt=""
          fill
          sizes="(min-width: 1440px) 1360px, 100vw"
          className="object-cover"
        />
        <MosaicLoop cols={12} rows={2} seed={21} line={1} className="absolute inset-0 hidden sm:block" />
        <MosaicLoop cols={6} rows={2} seed={22} line={1} className="absolute inset-0 sm:hidden" />
      </div>
    </section>
  );
}
