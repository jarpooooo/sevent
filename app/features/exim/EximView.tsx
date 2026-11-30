"use client";

import { ScanSearch } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import MosaicLoop from "../../components/mosaic/MosaicLoop";
import { panel } from "../../components/ui/styles";
import { Row, StatusPill, Table } from "../../components/ui/table";
import { PENGELUARAN_LABEL, type PengeluaranStatus } from "../../lib/domain/types";
import { num } from "../../lib/format";
import { customsComplete, customsOf, useLotCustomsStore } from "../pabrik/lotdoc";
import { useOrders } from "../umkm/pesanan/orders";

const W = "110px minmax(0,1fr) 110px 170px 190px 150px";

const DOCS = [
  { t: "Commercial invoice", tag: "Draf", wait: false },
  { t: "Laporan pendukung kepabeanan", tag: "Menunggu EXIM", wait: true },
  { t: "Rekonsiliasi fiskal dan stok", tag: "Draf", wait: false },
];
export const lockTone = (l: PengeluaranStatus) => (l === "terpenuhi" ? "ok" : l === "draf" ? "idle" : "wait");

/** Panel EXIM: daftar pesanan yang menunggu pemeriksaan persyaratan pengeluaran barang. */
export default function EximView() {
  const orders = useOrders().filter((o) => o.status >= 1);
  const store = useLotCustomsStore();
  const waiting = orders.filter((o) => (o.statusPengeluaran ?? "draf") === "verifikasi").length;

  return (
    <section aria-label="Pemeriksaan EXIM" className="pt-[72px]">
      <div className="mx-auto max-w-[1440px] px-5 pb-10 sm:px-10 lg:px-16">
        {/* Atas: dokumen internal dan Compliance Lock di kiri, banner mosaik di kanan (sama dengan katalog) */}
        <div className="flex flex-col gap-8 pb-2 pt-8 lg:flex-row lg:items-start lg:justify-between lg:pt-11">
          <div className="flex min-w-0 flex-col gap-5 lg:max-w-[560px] lg:flex-1">
            <h1 className="font-display text-[clamp(30px,3.4vw,40px)] leading-[1.1] tracking-[-0.03em]">Dokumen internal dan Compliance Lock</h1>
            <div className={`${panel} flex flex-col gap-4 p-[25px]`}>
              <ul className="flex flex-col gap-4">
                {DOCS.map((d) => (
                  <li key={d.t} className="flex h-11 items-center justify-between gap-3 border-b border-line text-[14px] leading-[17px]">
                    <span>{d.t}</span>
                    <span className={`rounded-full px-2.5 py-1 text-[12px] font-medium leading-[15px] ${d.wait ? "bg-[#f7e4c7] text-[#734705]" : "bg-brand-soft text-brand"}`}>{d.tag}</span>
                  </li>
                ))}
              </ul>
              <div className="flex flex-col gap-0.5 rounded-[2px] bg-[#f7e4c7] px-3.5 py-3">
                <p className="text-[14px] font-medium leading-[17px]">Compliance Lock tertutup</p>
                <p className="text-[12px] leading-[15px] text-text-muted">Terbuka setelah EXIM memeriksa bukti. Pajak yang belum diketahui tidak ditulis Rp0.</p>
              </div>
            </div>
          </div>

          <div aria-hidden="true" className="relative h-[110px] w-full shrink-0 overflow-hidden rounded-[2px] bg-inverse sm:h-[150px] lg:h-[300px] lg:w-[600px]">
            <Image src="/images/gudang.webp" alt="" fill priority sizes="(min-width: 1024px) 600px, 92vw" className="object-cover" style={{ objectPosition: "50% 55%" }} />
            <MosaicLoop cols={6} rows={3} seed={51} line={1} slow={1.1} className="absolute inset-0" />
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-6">
          <h2 className="text-[18px] font-medium leading-[22px]">Pesanan untuk diperiksa</h2>
          {waiting > 0 && <p className="rounded-[2px] bg-brand-soft px-4 py-3 text-[14px]">{waiting} pesanan menunggu verifikasi EXIM.</p>}
      {orders.length === 0 ? (
        <p className="rounded-[2px] border border-line bg-panel px-5 py-4 text-[14px] text-text-muted">
          Belum ada pesanan yang sudah dibayar. Buat pesanan sebagai UMKM, simulasikan pembayaran, lalu siapkan sebagai pabrik.
        </p>
      ) : (
        <Table label="Tabel pesanan untuk EXIM" head={["Pesanan", "Lot", "Jumlah", "Data lot", "Pengeluaran", "Tindakan"]} widths={W}>
          {orders.map((o) => {
            const lock = o.statusPengeluaran ?? "draf";
            const lotOk = customsComplete(customsOf(store, o.slug));
            return (
              <Row key={o.id} widths={W}>
                <span className="font-medium">{o.id}</span>
                <span>{o.title}</span>
                <span className="tabular-nums">
                  {num(o.qty)} {o.unit}
                </span>
                <span>
                  <StatusPill tone={lotOk ? "ok" : "wait"}>{lotOk ? "Lengkap" : "Menunggu pabrik"}</StatusPill>
                </span>
                <span>
                  <StatusPill tone={lockTone(lock)}>{PENGELUARAN_LABEL[lock]}</StatusPill>
                </span>
                <span>
                  <Link
                    href={`/pemeriksaan-exim/periksa?id=${encodeURIComponent(o.id)}`}
                    className="inline-flex h-10 items-center gap-1.5 rounded-[2px] border border-brand px-4 text-[13px] font-semibold text-brand transition-colors hover:bg-brand-soft"
                  >
                    <ScanSearch aria-hidden="true" className="size-4" strokeWidth={1.9} />
                    Periksa
                  </Link>
                </span>
              </Row>
            );
          })}
        </Table>
      )}
        </div>
        <p className="pt-8 text-[12px] text-text-muted">
          Demo: data dibaca dari browser ini. Platform membantu administrasi dan tidak menggantikan Bea Cukai. Jenis pemberitahuan pabean, klasifikasi, dan persyaratan ditentukan EXIM sesuai ketentuan yang berlaku. Dokumen di atas bukan Faktur Pajak atau dokumen BC.
        </p>
      </div>
    </section>
  );
}
