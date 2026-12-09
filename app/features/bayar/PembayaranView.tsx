"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import MosaicCover from "../../components/mosaic/MosaicCover";
import { panel } from "../../components/ui/styles";
import { num, rupiah } from "../../lib/format";
import { isUnoptimizedImg } from "../../lib/media";
import { useSession } from "../auth/session";
import { cancelOrder } from "../produk/store";
import { cancelTicket, useHydrated } from "../workshop/store";
import { Missing } from "../workshop/ui";
import PayCountdown, { useNow } from "./PayCountdown";
import { kindParam, payParam, usePayable, usePayableReady } from "./payable";
import { PageSkeleton } from "../../components/ui/Skeleton";
import MidtransButton from "./MidtransButton";

const CARA = [
  "Tekan Bayar sekarang. Jendela Midtrans terbuka di halaman ini.",
  "Pilih cara bayar: virtual account bank, dompet digital, atau QRIS.",
  "Selesaikan pembayaran. Midtrans mengabari Kainara, lalu statusmu berubah sendiri.",
];

/** Menunggu pembayaran tiket workshop atau pesanan produk. Sepola dengan pembayaran pesanan lot. */
export default function PembayaranView() {
  const q = useSearchParams();
  const kind = kindParam(q.get("jenis"));
  const id = q.get("id");
  const router = useRouter();
  const session = useSession();
  const hydrated = useHydrated();
  const ready = usePayableReady(kind);
  const p = usePayable(kind, id);
  const [err, setErr] = useState("");
  const nowMs = useNow();

  if (!hydrated || session === undefined || !ready) return <PageSkeleton />;
  if (!p || !kind || p.buyerId !== session?.uid) {
    return <Missing title="Tagihan tidak ditemukan" text="Tagihan hanya bisa dibuka pembelinya, di browser tempat pesanan dibuat." href="/pembelian" cta="Ke Pembelian saya" />;
  }
  const done = `/pembayaran/berhasil?jenis=${payParam(kind)}&id=${p.id}`;
  const habis = !p.paid && !p.cancelled && !!p.expiresMs && nowMs >= p.expiresMs;

  const cancel = () => {
    const r = kind === "workshop" ? cancelTicket(p.id) : cancelOrder(p.id);
    if (!r.ok) return setErr(r.error);
    router.push("/pembelian");
  };

  return (
    <section aria-label="Menunggu pembayaran" className="pt-[72px]">
      <div className="mx-auto max-w-page px-5 pb-16 pt-9 sm:px-10 lg:px-16">
        <nav aria-label="Jalur halaman" className="text-[12px] leading-[15px] text-text-muted">
          <Link href={kind === "workshop" ? "/workshop" : "/produk"} className="hover:text-text">
            {kind === "workshop" ? "Workshop" : "Produk"}
          </Link>{" "}
          / {p.title} / Pembayaran
        </nav>
        <h1 className="mt-4 font-display text-[clamp(32px,4vw,44px)] leading-[1.1] tracking-[-0.03em]">Selesaikan pembayaran</h1>
        <p className="mt-2.5 max-w-[640px] text-[15px] leading-[22px] text-text-muted">
          Bayar lewat Midtrans (virtual account bank, QRIS, atau e-wallet) untuk {p.seller}. Kainara tidak menarik biaya darimu; komisi platform dipotong dari pendapatan UMKM.
        </p>

        <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_444px]">
          <div className="flex min-w-0 flex-col gap-5">
            {!p.paid && !p.cancelled && p.expiresMs && (
              <section aria-label="Batas waktu bayar" className={`${panel} flex flex-col gap-3 p-[25px]`}>
                <PayCountdown expiresMs={p.expiresMs} />
                <p className="text-[13px] leading-5 text-text-muted">
                  {habis ? "Batas bayar 15 menit sudah lewat. Pesanan dibatalkan dan stok atau kursi dikembalikan." : "Bayar sebelum waktu habis. Lewat 15 menit, pesanan dibatalkan otomatis."}
                </p>
              </section>
            )}
            <section className={`${panel} flex flex-col gap-5 p-[25px]`}>
              <div className="flex items-baseline justify-between gap-4 text-[14px]">
                <p className="text-text-muted">Jumlah yang harus dibayar</p>
                <p className="font-display text-[24px] leading-7 tabular-nums tracking-[-0.02em]">{rupiah(p.total)}</p>
              </div>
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
              {p.paid ? (
                <p className="text-[14px] leading-[20px] text-text-muted">
                  Pembayaran sudah diterima.{" "}
                  <Link href={done} className="font-medium text-brand underline underline-offset-4">
                    Lihat nota
                  </Link>
                </p>
              ) : p.cancelled ? (
                <p className="text-[14px] leading-[20px] text-text-muted">
                  Pesanan ini sudah dibatalkan{p.expiresMs && nowMs >= p.expiresMs ? ", batas bayar 15 menit sudah lewat" : ""}.{" "}
                  <Link href={kind === "workshop" ? "/workshop" : "/produk"} className="font-medium text-brand underline underline-offset-4">
                    Pesan lagi
                  </Link>
                </p>
              ) : (
                <>
                  <p className="text-[14px] leading-[20px] text-text-muted">
                    Menunggu pembayaran. Midtrans mengabari Kainara begitu dana masuk, lalu tiket atau pesananmu berubah lunas sendiri.
                  </p>
                  <div className="flex flex-wrap items-center gap-4">
                    <MidtransButton kind={kind === "workshop" ? "workshop" : "produk"} id={p.id} disabled={habis} onSuccess={() => router.push(done)} />
                    <button type="button" onClick={cancel} className="text-[14px] font-medium text-text-muted underline underline-offset-4 hover:text-text">
                      Batalkan pesanan
                    </button>
                  </div>
                </>
              )}
              <p role="alert" className="min-h-4 text-[13px] text-text-soft">
                {err}
              </p>
            </section>
          </div>

          <aside className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-24">
            <section className={`${panel} flex flex-col gap-4 p-[25px]`}>
              <h2 className="text-[18px] font-medium leading-[22px]">Ringkasan</h2>
              <div className="flex gap-3">
                <div className="relative size-[54px] shrink-0 overflow-hidden rounded-[2px] bg-thumb-empty">
                  {p.image && <Image src={p.image} alt="" fill sizes="54px" unoptimized={isUnoptimizedImg(p.image)} className="object-cover" />}
                  <MosaicCover cols={3} rows={3} hidden seed={9} trigger="mount" startDelay={0.15} origin={{ x: 0.5, y: 0.5 }} className="absolute inset-0" />
                </div>
                <div className="flex min-w-0 flex-col gap-1">
                  <p className="text-[14px] font-medium leading-[17px]">{p.title}</p>
                  <p className="text-[12px] leading-[15px] text-text-muted">
                    {num(p.items[0]!.qty)} {p.items[0]!.satuan}, oleh {p.seller}
                  </p>
                </div>
              </div>
              <dl className="flex flex-col gap-3 text-[14px] leading-[17px]">
                {p.extra.map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4">
                    <dt className="shrink-0 text-text-muted">{k}</dt>
                    <dd className="min-w-0 text-right font-medium [overflow-wrap:anywhere]">{v}</dd>
                  </div>
                ))}
                <div className="flex justify-between gap-4">
                  <dt className="text-text-muted">Biaya platform untukmu</dt>
                  <dd className="font-medium">Rp0</dd>
                </div>
              </dl>
              <div aria-hidden="true" className="h-px bg-text/10" />
              <div className="flex items-baseline justify-between gap-4">
                <p className="text-[14px] font-medium">Total</p>
                <p className="font-display text-[28px] leading-8 tabular-nums tracking-[-0.02em] text-brand">{rupiah(p.total)}</p>
              </div>
            </section>
          </aside>
        </div>
      </div>
    </section>
  );
}
