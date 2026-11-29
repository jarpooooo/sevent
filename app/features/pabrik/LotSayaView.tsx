"use client";

import Link from "next/link";
import { num, rupiah } from "../../lib/format";
import { panel } from "../../components/ui/styles";
import LotTable from "./LotTable";
import PabrikPage from "./PabrikPage";
import TileChart, { ChartLegend } from "./chart/TileChart";
import { usePabrikAnalytics } from "./chart/usePabrikAnalytics";

/** 98 ubin pabrik + 2 ubin komisi = 100 ubin, mewakili Rp1.000.000 (komisi 2%). */
function Ubin() {
  return (
    <div className="flex shrink-0 flex-col gap-2.5">
      <div
        role="img"
        aria-label="98 dari 100 ubin untuk pabrik, 2 ubin untuk komisi"
        className="grid grid-cols-10 gap-[3px]"
      >
        {Array.from({ length: 100 }, (_, i) => (
          <span key={i} className={`size-[14px] ${i >= 98 ? "bg-accent" : "bg-brand"}`} />
        ))}
      </div>
      <p className="text-[12px] leading-[15px] text-text-muted">98 ubin pabrik, 2 ubin komisi</p>
    </div>
  );
}

const DOCS = [
  { t: "Commercial invoice", tag: "Draf", wait: false },
  { t: "Laporan pendukung kepabeanan", tag: "Menunggu EXIM", wait: true },
  { t: "Rekonsiliasi fiskal dan stok", tag: "Draf", wait: false },
];

export default function LotSayaView() {
  const { weekly, realPaidCount, connectKg, connectCount } = usePabrikAnalytics();
  const disalurkanKg = weekly.totalKg + connectKg;
  const terpakaiPct = disalurkanKg > 0 ? 74 : 0;
  const terpakaiKg = Math.round((disalurkanKg * terpakaiPct) / 100);
  const filledTiles = Math.round((terpakaiPct / 100) * 20);

  const sdg = [
    { k: "Terjual (Grade A–B)", v: `${num(weekly.totalKg)} kg`, d: `${num(weekly.paidOrderCount)} pesanan berbayar` },
    { k: "Material Connect (C–E)", v: `${num(connectKg)} kg`, d: connectCount ? `${connectCount} permintaan gratis Rp0` : "Gratis Rp0, ongkir pabrik" },
    { k: "Estimasi terolah", v: `${num(terpakaiKg)} kg`, d: `${terpakaiPct}% dari bahan keluar` },
    { k: "Omzet Grade A–B", v: rupiah(weekly.totalValue), d: realPaidCount ? "termasuk pesanan nyata" : "contoh demo" },
  ];

  return (
    <PabrikPage
      label="Lot saya"
      title="Lot saya"
      desc="Kelola lot sisa produksi pabrikmu. Lot Grade A dan B dijual dengan komisi 2% ditanggung pabrik; Material Connect (Grade C, D, dan E) gratis Rp0 tanpa komisi."
      note="Grafik dan ringkasan dihitung otomatis dari pesanan berbayar Grade A–B (siap tersambung ke backend). Pesanan nyata di browser ini langsung memperbarui histogram."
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

      <section
        aria-label="Penjualan dan komisi"
        className={`${panel} flex flex-col gap-10 p-[25px] lg:flex-row lg:gap-8`}
      >
        <div className="flex min-w-0 flex-col gap-4 lg:flex-1">
          <div className="flex flex-col gap-1">
            <h2 className="text-[18px] font-medium leading-[22px]">Penjualan dan komisi (8 minggu terakhir)</h2>
            <p className="text-[13px] leading-4 text-text-muted">
              Hanya penjualan berbayar Grade A dan B. Satu ubin = satu pesanan, warna = kategori lot, tinggi = nilai (skala otomatis). Material Connect (Grade C–E) tidak masuk omzet.
            </p>
          </div>
          <ChartLegend pending />
          <div className="overflow-x-auto pb-1">
            <div className="min-w-[540px]">
              <TileChart
                series={weekly}
                zoneH={215}
                label="Histogram penjualan pabrik 8 minggu terakhir per kategori Grade A dan B"
              />
            </div>
          </div>
        </div>

        <dl className="flex w-full flex-col gap-5 lg:w-[340px] lg:shrink-0 lg:border-l lg:border-line lg:pl-8">
          <div className="flex flex-col gap-1">
            <dt className="text-[14px] leading-[17px] text-text-muted">Penjualan 8 minggu (Grade A–B)</dt>
            <dd className="font-display text-[32px] leading-[35px] tabular-nums tracking-[-0.02em] text-brand">
              {rupiah(weekly.totalValue)}
            </dd>
            <dd className="text-[13px] leading-4 text-text-muted">
              Dari {num(weekly.paidOrderCount)} pesanan{realPaidCount ? ` (${realPaidCount} nyata)` : ", contoh demo"}
            </dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-[14px] leading-[17px] text-text-muted">Komisi 2% ditagih</dt>
            <dd className="font-display text-[32px] leading-[35px] tabular-nums tracking-[-0.02em]">
              {rupiah(weekly.commission2Pct)}
            </dd>
            <dd className="text-[13px] leading-4 text-text-muted">Ditanggung pabrik, UMKM Rp0</dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-[14px] leading-[17px] text-text-muted">Menunggu konfirmasi</dt>
            <dd className="font-display text-[32px] leading-[35px] tabular-nums tracking-[-0.02em]">
              {rupiah(weekly.pendingValue)}
            </dd>
            <dd className="text-[13px] leading-4 text-text-muted">
              {num(weekly.pendingCount)} pesanan belum dikonfirmasi UMKM
            </dd>
          </div>
        </dl>
      </section>

      <section
        aria-label="Contoh pembagian dana"
        className={`${panel} flex flex-col gap-8 px-[33px] py-[29px] md:flex-row md:justify-between md:gap-12`}
      >
        <div className="flex min-w-0 flex-1 flex-col gap-3 lg:max-w-[1031px]">
          <h2 className="text-[18px] font-medium leading-[22px]">Contoh komisi satu pesanan (Grade A dan B)</h2>
          <dl className="flex flex-col gap-3 text-[14px] leading-[17px]">
            <div className="flex justify-between gap-4">
              <dt className="text-text-muted">Penjualan, 100 kg × Rp10.000</dt>
              <dd className="font-medium tabular-nums">Rp1.000.000</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-text-muted">Komisi platform 2%, ditagih ke pabrik</dt>
              <dd className="font-medium tabular-nums">−Rp20.000</dd>
            </div>
            <div aria-hidden="true" className="h-px bg-text/10" />
            <div className="flex justify-between gap-4">
              <dt className="font-medium">Bersih untuk pabrik</dt>
              <dd className="font-medium tabular-nums text-brand">Rp980.000</dd>
            </div>
          </dl>
          <p className="text-[12px] leading-[15px] text-text-muted">
            Khusus transaksi jual Grade A dan B. Untuk Material Connect (Grade C, D, dan E), biaya material dan komisi adalah Rp0 (gratis), dengan ongkir ditanggung pabrik.
          </p>
        </div>
        <Ubin />
      </section>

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
