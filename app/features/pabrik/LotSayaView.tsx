"use client";

import Link from "next/link";
import { num } from "../../lib/format";
import { panel } from "../../components/ui/styles";
import LotTable from "./LotTable";
import PabrikPage from "./PabrikPage";
import { usePabrikAnalytics } from "./chart/usePabrikAnalytics";

const DOCS = [
  { t: "Commercial invoice", tag: "Draf", wait: false },
  { t: "Laporan pendukung kepabeanan", tag: "Menunggu EXIM", wait: true },
  { t: "Rekonsiliasi fiskal dan stok", tag: "Draf", wait: false },
];

export default function LotSayaView() {
  const { weekly, connectKg, connectCount } = usePabrikAnalytics();
  const disalurkanKg = weekly.totalKg + connectKg;
  const terpakaiPct = disalurkanKg > 0 ? 74 : 0;
  const terpakaiKg = Math.round((disalurkanKg * terpakaiPct) / 100);
  const filledTiles = Math.round((terpakaiPct / 100) * 20);

  const sdg = [
    { k: "Terjual (Grade A–B)", v: `${num(weekly.totalKg)} kg`, d: `${num(weekly.paidOrderCount)} pesanan berbayar` },
    { k: "Material Connect (C–E)", v: `${num(connectKg)} kg`, d: connectCount ? `${connectCount} permintaan gratis Rp0` : "Gratis Rp0, diantar pabrik" },
    { k: "Estimasi terolah", v: `${num(terpakaiKg)} kg`, d: `${terpakaiPct}% dari bahan keluar` },
    { k: "Pesanan berbayar", v: num(weekly.paidOrderCount), d: "Grade A dan B, 8 minggu terakhir" },
  ];

  return (
    <PabrikPage
      label="Lot saya"
      title="Lot saya"
      desc="Kelola lot sisa produksi pabrikmu. Lot Grade A dan B dijual berbayar, Material Connect (Grade C, D, dan E) gratis Rp0. Penjualan dan potongan marketplace ada di Pendapatan pabrik."
      note="Ringkasan dihitung otomatis dari pesanan Grade A dan B (siap tersambung ke backend). Pesanan nyata di browser ini ikut terhitung."
      action={
        <Link
          href="/lot-saya/tambah"
          className="self-start rounded-[2px] bg-brand px-[22px] py-[14px] text-[14px] font-medium leading-[17px] text-surface transition-colors hover:bg-brand-hover sm:self-auto"
        >
          + Tambah lot
        </Link>
      }
    >
      <LotTable />

      <div className="grid items-start gap-8 lg:grid-cols-2">
        <section aria-label="Dokumen internal dan Compliance Lock" className={`${panel} flex flex-col gap-4 p-[25px]`}>
          <div className="flex flex-col gap-4">
            <h2 className="text-[18px] font-medium leading-[22px]">Dokumen internal dan Compliance Lock</h2>
            <p className="text-[13px] leading-4 text-text-muted">
              Tiga dokumen Kainara untuk tiap pesanan. Ini bukan Faktur Pajak atau dokumen BC.
            </p>
          </div>
          <ul className="flex flex-col gap-4">
            {DOCS.map((d) => (
              <li key={d.t} className="flex h-11 items-center justify-between gap-3 border-b border-line text-[14px] leading-[17px]">
                <span>{d.t}</span>
                <span
                  className={`rounded-full px-2.5 py-1 text-[12px] font-medium leading-[15px] ${
                    d.wait ? "bg-[#f7e4c7] text-[#734705]" : "bg-brand-soft text-brand"
                  }`}
                >
                  {d.tag}
                </span>
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-0.5 rounded-[2px] bg-[#f7e4c7] px-3.5 py-3">
            <p className="text-[14px] font-medium leading-[17px]">Compliance Lock tertutup</p>
            <p className="text-[12px] leading-[15px] text-text-muted">
              Terbuka setelah EXIM memeriksa bukti. Pajak yang belum diketahui tidak ditulis Rp0.
            </p>
          </div>
        </section>

        <section aria-label="Indikator pilot SDG 12" className={`${panel} flex flex-col gap-4 p-[25px]`}>
          <div className="flex flex-col gap-4">
            <h2 className="text-[18px] font-medium leading-[22px]">Indikator pilot SDG 12</h2>
            <p className="text-[13px] leading-4 text-text-muted">
              Ringkasan distribusi bahan dari penjualan Grade A–B dan penyaluran gratis Material Connect (Grade C–E).
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-2">
            {sdg.map((s) => (
              <div key={s.k} className="flex flex-col gap-1">
                <dt className="text-[12px] leading-[15px] text-text-muted">{s.k}</dt>
                <dd className="font-display text-[24px] leading-7 tabular-nums tracking-[-0.02em] text-brand">{s.v}</dd>
                <dd className="text-[12px] leading-[15px] text-text-muted">{s.d}</dd>
              </div>
            ))}
          </dl>
          <div
            role="img"
            aria-label={`${filledTiles} dari 20 ubin terpakai, ${terpakaiPct}% dari bahan yang disalurkan`}
            className="flex flex-wrap gap-1"
          >
            {Array.from({ length: 20 }, (_, i) => (
              <span key={i} className={`size-[22px] rounded-[2px] ${i < filledTiles ? "bg-brand" : "bg-accent"}`} />
            ))}
          </div>
          <p className="text-[12px] leading-[15px] text-text-muted">
            Hijau terpakai, kuning sisa. 1 ubin = 5% dari bahan yang disalurkan.
          </p>
        </section>
      </div>
    </PabrikPage>
  );
}
