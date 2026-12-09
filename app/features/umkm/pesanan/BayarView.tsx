"use client";

import { m as motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import MosaicCover from "../../../components/mosaic/MosaicCover";
import { panel } from "../../../components/ui/styles";
import { num, rupiah } from "../../../lib/format";
import { isUnoptimizedImg } from "../../../lib/media";
import MidtransButton from "../../bayar/MidtransButton";
import { isCancelled, ORDER_STEPS, useOrder } from "./orders";
import { PAY_NOTE } from "../../../lib/pay-note";

const EASE = [0.16, 1, 0.3, 1] as const;
const CARA = [
  "Tekan Bayar sekarang. Jendela Midtrans terbuka di halaman ini.",
  "Pilih cara bayar: virtual account bank, dompet digital, atau QRIS.",
  "Selesaikan pembayaran. Midtrans mengabari Kainara, lalu statusmu berubah sendiri.",
];

/** Menunggu pembayaran pesanan lot lewat Midtrans. Status berubah sendiri lewat server setelah Midtrans mengonfirmasi. */
export default function BayarView() {
  const id = useSearchParams().get("id");
  const o = useOrder(id);
  const router = useRouter();

  if (!o) {
    return (
      <section className="pt-[72px]">
        <div className="mx-auto flex max-w-[1440px] flex-col items-start gap-4 px-5 pb-24 pt-12 sm:px-10 lg:px-16">
          <h1 className="font-display text-[clamp(32px,4vw,44px)] leading-[1.1] tracking-[-0.03em]">Pesanan tidak ditemukan</h1>
          <p className="max-w-[520px] text-[15px] leading-[22px] text-text-muted">
            Pesanan demo hanya tersimpan di browser tempat kamu membuatnya. Mulai lagi dari katalog.
          </p>
          <Link href="/katalog" className="rounded-[2px] bg-brand px-6 py-3.5 text-[14px] font-medium text-surface hover:bg-brand-hover">
            Buka katalog
          </Link>
        </div>
      </section>
    );
  }

  const steps = ORDER_STEPS(o.pickup, o.price === 0);
  const total = o.qty * o.price;
  const kirim = o.pickup === "kirim";
  const paid = o.status >= 1;
  const batal = isCancelled(o);

  return (
    <section aria-label="Menunggu pembayaran" className="pt-[72px]">
      <div className="mx-auto max-w-[1440px] px-5 pb-16 pt-9 sm:px-10 lg:px-16">
        <nav aria-label="Jalur halaman" className="text-[12px] leading-[15px] text-text-muted">
          <Link href="/katalog" className="hover:text-text">Katalog</Link> / {o.title} / Pembayaran
        </nav>
        <h1 className="mt-4 font-display text-[clamp(32px,4vw,44px)] leading-[1.1] tracking-[-0.03em]">Selesaikan pembayaran</h1>
        <p className="mt-2.5 max-w-[640px] text-[15px] leading-[22px] text-text-muted">
          Bayar lewat Midtrans (virtual account bank, QRIS, atau e-wallet). Kainara tidak menarik biaya darimu; potongan marketplace diambil dari penjualan pabrik.
        </p>

        <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_444px]">
          <div className="flex min-w-0 flex-col gap-5">
            <section className={`${panel} flex flex-col gap-5 p-[25px]`}>
              <dl className="flex flex-col gap-3 text-[14px] leading-[17px]">
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-text-muted">Jumlah yang harus dibayar</dt>
                  <dd className="font-display text-[24px] leading-7 tabular-nums tracking-[-0.02em]">{rupiah(total)}</dd>
                </div>
              </dl>
            </section>

            <section className={`${panel} flex flex-col gap-4 p-[25px]`}>
              <h2 className="text-[18px] font-medium leading-[22px]">Cara bayar</h2>
              <ol className="flex flex-col gap-3">
                {CARA.map((c, i) => (
                  <li key={c} className="flex items-start gap-3 text-[14px] leading-[20px] text-text-muted">
                    <span className="grid size-6 shrink-0 place-items-center rounded-[2px] bg-brand text-[12px] font-medium text-surface">{i + 1}</span>
                    {c}
                  </li>
                ))}
              </ol>
            </section>

            <section className={`${panel} flex flex-col gap-4 p-[25px]`}>
              <h2 className="text-[18px] font-medium leading-[22px]">Status pembayaran</h2>
              {batal ? (
                <p className="text-[14px] leading-[20px] text-text-muted">
                  Pesanan ini sudah dibatalkan, jadi tidak bisa dibayar. Pesan lot lagi dari{" "}
                  <Link href="/katalog" className="font-medium text-brand underline underline-offset-4">katalog</Link>.
                </p>
              ) : paid ? (
                <p className="text-[14px] leading-[20px] text-text-muted">
                  Pembayaran sudah dicatat.{" "}
                  <Link href={`/pesanan-saya/berhasil?id=${encodeURIComponent(o.id)}`} className="font-medium text-brand underline underline-offset-4">
                    Lihat status
                  </Link>
                </p>
              ) : (
                <>
                  <p className="text-[14px] leading-[20px] text-text-muted">
                    Menunggu pembayaran. Midtrans mengabari Kainara begitu dana masuk, dan Kainara memeriksa tanda tangannya sebelum mengubah status.
                  </p>
                  <div className="flex flex-wrap items-center gap-4">
                    <MidtransButton kind="lot" id={o.id} onSuccess={() => router.push(`/pesanan-saya/berhasil?id=${encodeURIComponent(o.id)}`)} />
                    <Link href="/pesanan-saya" className="text-[14px] font-medium text-brand underline underline-offset-4">
                      Bayar nanti, lihat pesanan saya
                    </Link>
                  </div>
                </>
              )}
            </section>
          </div>

          <aside className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-24">
            <section className={`${panel} flex flex-col gap-4 p-[25px]`}>
              <h2 className="text-[18px] font-medium leading-[22px]">Ringkasan pesanan</h2>
              <div className="flex gap-3">
                <div className="relative size-[54px] shrink-0 overflow-hidden rounded-[2px] bg-thumb-empty">
                  {o.photo && <Image src={o.photo} alt={o.alt ?? o.title} fill sizes="54px" unoptimized={isUnoptimizedImg(o.photo)} className="object-cover" style={{ objectPosition: o.focus }} />}
                  <MosaicCover cols={3} rows={3} hidden seed={9} trigger="mount" startDelay={0.15} origin={{ x: 0.5, y: 0.5 }} className="absolute inset-0" />
                </div>
                <div className="flex min-w-0 flex-col gap-1">
                  <p className="text-[14px] font-medium leading-[17px]">{o.title}</p>
                  <p className="text-[12px] leading-[15px] text-text-muted">
                    {num(o.qty)} {o.unit}, lot {o.code}
                  </p>
                </div>
              </div>
              <dl className="flex flex-col gap-3 text-[14px] leading-[17px]">
                <div className="flex justify-between gap-4"><dt className="text-text-muted">Barang, {num(o.qty)} {o.unit}</dt><dd className="font-medium">{rupiah(total)}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-text-muted">{kirim ? "Diantar pabrik" : "Ambil sendiri"}</dt><dd className="font-medium">Gratis</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-text-muted">Biaya platform untukmu</dt><dd className="font-medium">Rp0</dd></div>
              </dl>
              <div aria-hidden="true" className="h-px bg-text/10" />
              <div className="flex items-baseline justify-between gap-4">
                <p className="text-[14px] font-medium">Total</p>
                <p className="font-display text-[28px] leading-8 tabular-nums tracking-[-0.02em] text-brand">{rupiah(total)}</p>
              </div>
            </section>

            <section className={`${panel} flex flex-col gap-3 p-[25px]`}>
              <h2 className="text-[16px] font-medium leading-5">Status pesanan #{o.id}</h2>
              <ol className="flex flex-col gap-2.5">
                {steps.map((s, i) => {
                  const state = i < o.status ? "done" : i === o.status ? "now" : "next";
                  return (
                    <motion.li
                      key={s.t}
                      aria-current={state === "now" ? "step" : undefined}
                      className="flex items-center gap-3 text-[14px] leading-[17px]"
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.45, ease: EASE, delay: 0.1 + i * 0.05 }}
                    >
                      <span
                        aria-hidden="true"
                        className={`block size-4 shrink-0 rounded-[2px] ${state === "done" ? "bg-brand" : state === "now" ? "bg-accent" : "bg-brand-soft"}`}
                      />
                      <span className={state === "next" ? "text-text-muted" : state === "now" ? "font-medium" : ""}>
                        {s.t}
                        {state === "now" && o.status === 0 ? ", menunggu pembayaran" : ""}
                      </span>
                    </motion.li>
                  );
                })}
              </ol>
            </section>
          </aside>
        </div>

        <p className="mt-10 text-[12px] text-text-muted">{PAY_NOTE}</p>
      </div>
    </section>
  );
}
