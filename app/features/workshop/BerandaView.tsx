"use client";

import { m as motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import MosaicLoop from "../../components/mosaic/MosaicLoop";
import { useSafeReducedMotion } from "../../components/motion/useSafeReducedMotion";
import { panel } from "../../components/ui/styles";
import { usePengguna } from "../auth/pengguna";
import { ProductCard } from "../produk/ProdukView";
import { NO_ORDERS, useProducts } from "../produk/store";
import { NO_TICKETS, useToday, useWorkshops, useWorkshopsReady } from "./store";
import { TableSkeleton } from "../../components/ui/Skeleton";
import { EASE, VerifyBanner, WorkshopCard } from "./ui";

const STEPS = [
  { t: "Verifikasi akun", d: "Cocokkan email dan kata sandi, sekali saja." },
  { t: "Bayar lewat Midtrans", d: "Nota pembelian produk dan tiket workshop terbit otomatis." },
  { t: "Ikut kelas atau terima produk", d: "Tunjukkan tiket di lokasi workshop, atau pantau pengiriman produkmu." },
];

/** Beranda Pengguna: pengenalan singkat, workshop terdekat, lalu ajakan ke Workshop dan Kontak. */
export default function BerandaView() {
  const reduce = useSafeReducedMotion();
  const me = usePengguna();
  const tickets = NO_TICKETS; // kursi tersisa sudah ada di workshop.sold
  const orders = NO_ORDERS; // stok sudah ada di produk.held
  const products = useProducts().filter((p) => p.status === "aktif").slice(0, 4);
  const today = useToday();
  const wsReady = useWorkshopsReady();
  const next = useWorkshops()
    .filter((w) => w.status === "buka" && w.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 3);

  return (
    <section aria-label="Beranda" className="pt-[72px]">
      <div className="mx-auto max-w-page px-5 pb-16 pt-9 sm:px-10 lg:px-16">
        <header className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_520px] lg:items-stretch lg:gap-14">
          <div className="flex min-w-0 flex-col justify-between gap-10">
            <div>
              <h1 className="font-display text-[clamp(44px,5.6vw,76px)] leading-[1.02] tracking-[-0.04em]">
                {["Belajar dari", "sisa kain."].map((line, i) => (
                  <span key={line} className="block overflow-hidden pb-[0.08em]">
                    <motion.span
                      className="block"
                      initial={reduce ? false : { y: "105%" }}
                      animate={{ y: "0%" }}
                      transition={{ duration: 0.9, ease: EASE, delay: 0.15 + i * 0.12 }}
                    >
                      {line}
                    </motion.span>{" "}
                  </span>
                ))}
              </h1>
              <p className="mt-6 max-w-[520px] text-[18px] leading-7 text-text-muted">
                {me ? `Halo, ${me.name.split(/\s+/)[0]}. ` : ""}Workshop offline dan produk dari UMKM penjahit di Kainara: menjahit, patchwork, dan mengolah perca.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/workshop" className="rounded-[2px] bg-brand px-6 py-3.5 text-[15px] font-medium text-on-dark transition-colors hover:bg-brand-hover">
                Lihat workshop
              </Link>
              <Link href="/produk" className="rounded-[2px] border border-border-strong px-6 py-3.5 text-[15px] font-medium transition-colors hover:bg-brand-soft">
                Belanja produk
              </Link>
            </div>
          </div>
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[2px] bg-inverse lg:aspect-auto lg:min-h-[400px]">
            <Image src="/images/stage-1.webp" alt="Penjahit bekerja dengan mesin jahit di studio rumahan" fill loading="eager" sizes="(min-width:1024px) 520px, 100vw" className="object-cover" />
            <MosaicLoop cols={7} rows={6} seed={17} line={1} slow={1.4} className="absolute inset-0" />
          </div>
        </header>

        {me && !me.verifiedAt && <VerifyBanner className="mt-10" />}

        <div className="mt-16 flex items-end justify-between gap-4">
          <h2 className="font-display text-[clamp(26px,3vw,36px)] leading-[1.1] tracking-[-0.03em]">Workshop terdekat</h2>
          <Link href="/workshop" className="shrink-0 text-[14px] font-medium text-brand underline underline-offset-4 hover:text-brand-hover">
            Semua workshop
          </Link>
        </div>
        {!wsReady && !next.length ? (
          <div className="mt-6"><TableSkeleton rows={3} label="Memuat workshop" /></div>
        ) : next.length > 0 ? (
          <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {next.map((w, i) => (
              <li key={w.id}>
                <WorkshopCard w={w} tickets={tickets} index={i} today={today} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-6 text-[15px] text-text-muted">Belum ada workshop yang buka. Cek lagi minggu depan.</p>
        )}

        {products.length > 0 && (
          <>
            <div className="mt-16 flex items-end justify-between gap-4">
              <h2 className="font-display text-[clamp(26px,3vw,36px)] leading-[1.1] tracking-[-0.03em]">Produk dari UMKM</h2>
              <Link href="/produk" className="shrink-0 text-[14px] font-medium text-brand underline underline-offset-4 hover:text-brand-hover">
                Semua produk
              </Link>
            </div>
            <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {products.map((p, i) => (
                <li key={p.id}>
                  <ProductCard p={p} orders={orders} index={i} />
                </li>
              ))}
            </ul>
          </>
        )}

        <div className="mt-16 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,760px)] lg:gap-14">
          <h2 className="font-display text-[clamp(26px,3vw,36px)] leading-[1.1] tracking-[-0.03em]">Cara ikut</h2>
          <ol className="grid gap-3 sm:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.t} className={`${panel} flex flex-col gap-3 p-5`}>
                <span aria-hidden="true" className="font-display text-[32px] leading-none text-brand tabular-nums">{i + 1}</span>
                <span className="text-[15px] font-medium">{s.t}</span>
                <span className="text-[13px] leading-5 text-text-muted">{s.d}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
