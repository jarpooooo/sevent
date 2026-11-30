"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import Counter from "../../components/ui/Counter";
import { panel } from "../../components/ui/styles";
import { Row, StatusPill, Table } from "../../components/ui/table";
import { billableRecords } from "../../lib/domain/pabrik-analytics";
import { MARKETPLACE_CUT_RATE, factoryNet, marketplaceCut } from "../../lib/domain/pricing";
import { num, rupiah } from "../../lib/format";
import PabrikPage from "./PabrikPage";
import TileChart, { ChartLegend } from "./chart/TileChart";
import { usePabrikAnalytics } from "./chart/usePabrikAnalytics";

const W = "110px minmax(0,1.4fr) 150px 100px 130px 160px 150px 160px";
const PCT = `${Math.round(MARKETPLACE_CUT_RATE * 100)}%`;
const when = (iso: string) => new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });

/** 98 ubin untuk pabrik + 2 ubin untuk marketplace = 100 ubin, mewakili satu penjualan. */
function Ubin() {
  return (
    <div className="flex shrink-0 flex-col gap-2.5">
      <div role="img" aria-label="98 dari 100 ubin untuk pabrik, 2 ubin untuk marketplace" className="grid grid-cols-10 gap-[3px]">
        {Array.from({ length: 100 }, (_, i) => (
          <span key={i} className={`size-[14px] ${i >= 98 ? "bg-accent" : "bg-brand"}`} />
        ))}
      </div>
      <p className="text-[12px] leading-[15px] text-text-muted">98 ubin pabrik, 2 ubin marketplace</p>
    </div>
  );
}

/**
 * Pendapatan pabrik: penjualan lot Grade A dan B, potongan marketplace 2% di setiap penjualan, dan yang diterima pabrik.
 * Semua dihitung otomatis dari buku besar penjualan (pesanan nyata di browser ini ditambah contoh demo); siap diganti data backend.
 */
export default function PendapatanPabrikView() {
  const { weekly, daily, records, realPaidCount, connectKg, connectCount, connectRows } = usePabrikAnalytics();
  const [range, setRange] = useState<"minggu" | "hari">("minggu");

  const rows = useMemo(
    () => billableRecords(records).sort((a, b) => (b.paidAt ?? b.createdAt).localeCompare(a.paidAt ?? a.createdAt)),
    [records],
  );
  // potongan dihitung per penjualan, jadi jumlah tabel dan kartu selalu sama
  const total = rows.reduce((n, r) => n + r.total, 0);
  const cut = rows.reduce((n, r) => n + marketplaceCut(r.total), 0);
  const pending = rows.filter((r) => r.status >= 1 && r.status < 4);
  const pendingValue = pending.reduce((n, r) => n + r.total, 0);
  const example = rows[0];

  // Indikator SDG 12: dari buku besar yang sama dengan tabel (Grade A-B terjual) dan Pesanan masuk (Perca gratis C-E)
  const soldKg = rows.reduce((n, r) => n + r.qty, 0);
  const totalKg = soldKg + connectKg;
  const receivedKg = rows.filter((r) => r.status >= 4).reduce((n, r) => n + r.qty, 0) + connectRows.filter((r) => r.status >= 4).reduce((n, r) => n + r.qty, 0);
  const receivedPct = totalKg > 0 ? Math.round((receivedKg / totalKg) * 100) : 0;
  const freePct = totalKg > 0 ? Math.round((connectKg / totalKg) * 100) : 0;
  const filledTiles = Math.round(receivedPct / 5);
  const umkmCount = new Set([...rows.map((r) => r.buyerName ?? "UMKM"), ...connectRows.map((r) => r.buyer)]).size;
  const sdg: { k: string; v: string; d: string }[] = [
    { k: "Bahan disalurkan", v: `${num(totalKg)} kg`, d: "Dijual Grade A–B ditambah Perca gratis C–E" },
    { k: "Dijual (Grade A–B)", v: `${num(soldKg)} kg`, d: `${num(rows.length)} pesanan berbayar` },
    { k: "Perca gratis (C–E)", v: `${num(connectKg)} kg`, d: connectCount ? `${num(connectCount)} pesanan, ${freePct}% dari seluruh bahan` : "Belum ada pesanan gratis" },
    { k: "Sudah diterima UMKM", v: `${num(receivedKg)} kg`, d: `${receivedPct}% dari bahan yang disalurkan` },
    { k: "UMKM terlayani", v: num(umkmCount), d: "Pembeli dan penerima, tanpa hitung ganda" },
  ];

  const stats: { k: string; v: number; hint: string }[] = [
    { k: "Penjualan terbayar", v: total, hint: `Dari ${num(rows.length)} pesanan Grade A dan B${realPaidCount ? `, ${realPaidCount} nyata` : ", contoh demo"}` },
    { k: `Potongan marketplace ${PCT}`, v: cut, hint: "Dipotong dari setiap penjualan" },
    { k: "Diterima pabrik", v: total - cut, hint: "Penjualan dikurangi potongan marketplace" },
    { k: "Menunggu konfirmasi", v: pendingValue, hint: `${num(pending.length)} pesanan belum dikonfirmasi UMKM` },
  ];
  const series = range === "minggu" ? weekly : daily;

  return (
    <PabrikPage
      label="Pendapatan pabrik"
      title="Pendapatan pabrik"
      desc={`Penjualan lot Grade A dan B dari UMKM. Setiap penjualan dipotong ${PCT} untuk marketplace; sisanya diterima pabrik setelah barang diterima. Perca gratis (Grade C, D, dan E) gratis dan tidak ada potongan.`}
      note="Ringkasan, grafik, dan tabel dihitung dari buku besar penjualan (siap disambungkan ke API atau Firestore). Pesanan nyata yang dibayar otomatis masuk ke sini; sisanya contoh demo."
    >
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.k} className={`${panel} flex flex-col gap-1.5 p-5`}>
            <dt className="text-[13px] text-text-muted">{s.k}</dt>
            <dd className="font-display text-[clamp(24px,2.4vw,30px)] leading-none tracking-[-0.02em] tabular-nums">
              <Counter value={s.v} format={rupiah} />
            </dd>
            <p className="text-[12px] text-text-muted">{s.hint}</p>
          </div>
        ))}
      </dl>

      <section aria-label="Grafik penjualan" className={`${panel} flex flex-col gap-4 p-[25px]`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="text-[18px] font-medium leading-[22px]">Penjualan {range === "minggu" ? "8 minggu" : "7 hari"} terakhir (Grade A dan B)</h2>
            <p className="max-w-[720px] text-[13px] leading-4 text-text-muted">
              Satu kolom = satu {range === "minggu" ? "minggu" : "hari"}, satu ubin = satu pesanan berbayar, warna = kategori lot, tinggi = nilai. Klik ubin untuk membuka detail pesanan.
            </p>
          </div>
          <div role="tablist" aria-label="Rentang grafik" className="flex gap-6 border-b border-line">
            {(
              [
                ["minggu", "8 minggu"],
                ["hari", "7 hari"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={range === id}
                onClick={() => setRange(id)}
                className={`-mb-px border-b-2 pb-2.5 text-[14px] transition-colors ${range === id ? "border-brand font-medium text-text" : "border-transparent text-text-muted hover:text-text"}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <ChartLegend dailyStyle={range === "hari"} pending />
        <div className="overflow-x-auto pb-2 lg:overflow-visible lg:pb-0">
          <div className="min-w-[600px]">
            <TileChart series={series} zoneH={220} daily={range === "hari"} label={`Histogram penjualan pabrik ${range === "minggu" ? "8 minggu" : "7 hari"} terakhir per kategori Grade A dan B`} />
          </div>
        </div>
      </section>

      <section aria-label="Potongan marketplace per penjualan" className={`${panel} flex flex-col gap-8 px-[33px] py-[29px] md:flex-row md:justify-between md:gap-12`}>
        <div className="flex min-w-0 flex-1 flex-col gap-3 lg:max-w-[1031px]">
          <h2 className="text-[18px] font-medium leading-[22px]">Potongan marketplace di setiap penjualan</h2>
          <p className="text-[13px] leading-5 text-text-muted">
            Tiap pembelian lot Grade A atau B dipotong {PCT} untuk marketplace, otomatis dan tanpa ditagih terpisah. UMKM tidak membayar biaya tambahan.
          </p>
          {example ? (
            <dl className="flex flex-col gap-3 text-[14px] leading-[17px]">
              <div className="flex justify-between gap-4">
                <dt className="text-text-muted">
                  Contoh pesanan #{example.id}, {num(example.qty)} {example.unit} × {rupiah(example.unitPrice)}
                </dt>
                <dd className="font-medium tabular-nums">{rupiah(example.total)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-text-muted">Potongan marketplace {PCT}</dt>
                <dd className="font-medium tabular-nums">−{rupiah(marketplaceCut(example.total))}</dd>
              </div>
              <div aria-hidden="true" className="h-px bg-text/10" />
              <div className="flex justify-between gap-4">
                <dt className="font-medium">Diterima pabrik</dt>
                <dd className="font-medium tabular-nums text-brand">{rupiah(factoryNet(example.total))}</dd>
              </div>
            </dl>
          ) : (
            <p className="text-[14px] text-text-muted">Belum ada penjualan. Contoh muncul setelah pesanan pertama dibayar.</p>
          )}
          <p className="text-[12px] leading-[15px] text-text-muted">
            {connectCount > 0
              ? `Perca gratis: ${connectCount} pesanan (${num(connectKg)} kg), gratis Rp0 dan tanpa potongan.`
              : "Perca gratis (Grade C, D, dan E) gratis Rp0 dan tanpa potongan, jadi tidak muncul di tabel ini."}
          </p>
        </div>
        <Ubin />
      </section>

      <section aria-label="Indikator pilot SDG 12" className={`${panel} flex flex-col gap-5 p-[25px]`}>
        <div className="flex flex-col gap-1">
          <h2 className="text-[18px] font-medium leading-[22px]">Indikator pilot SDG 12</h2>
          <p className="max-w-[760px] text-[13px] leading-5 text-text-muted">
            Seberapa banyak sisa produksi pabrikmu benar-benar sampai ke UMKM. Angkanya dihitung dari data yang sama dengan tabel di bawah dan Pesanan masuk, jadi ikut berubah saat ada pesanan baru atau status berganti.
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-5">
          {sdg.map((x) => (
            <div key={x.k} className="flex flex-col gap-1">
              <dt className="text-[12px] leading-[15px] text-text-muted">{x.k}</dt>
              <dd className="font-display text-[24px] leading-7 tabular-nums tracking-[-0.02em] text-brand">{x.v}</dd>
              <dd className="text-[12px] leading-[15px] text-text-muted">{x.d}</dd>
            </div>
          ))}
        </dl>
        <div role="img" aria-label={`${filledTiles} dari 20 ubin sudah diterima UMKM, ${receivedPct}% dari bahan yang disalurkan`} className="flex flex-wrap gap-1">
          {Array.from({ length: 20 }, (_, i) => (
            <span key={i} className={`size-[22px] rounded-[2px] ${i < filledTiles ? "bg-brand" : "bg-accent"}`} />
          ))}
        </div>
        <p className="text-[12px] leading-[15px] text-text-muted">Hijau sudah diterima UMKM, kuning masih dalam proses. 1 ubin = 5% dari bahan yang disalurkan.</p>
      </section>

      <section aria-label="Rincian penjualan" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[18px] font-medium leading-[22px]">Rincian penjualan</h2>
          <p className="text-[13px] text-text-muted">{num(rows.length)} pesanan tercatat</p>
        </div>
        {rows.length === 0 ? (
          <p className={`${panel} px-5 py-4 text-[14px] text-text-muted`}>Belum ada pesanan berbayar Grade A dan B.</p>
        ) : (
          <Table label="Rincian penjualan dan potongan marketplace" head={["Pesanan", "Lot", "Kategori", "Berat", "Nilai", `Potongan ${PCT}`, "Diterima pabrik", "Status"]} widths={W}>
            {rows.map((r) => {
              const wait = r.status >= 1 && r.status < 4;
              const href = r.sample ? "/pesanan-masuk" : `/pesanan-masuk/detail?id=${encodeURIComponent(r.id)}`;
              return (
                <Row key={r.id} widths={W}>
                  <Link href={href} className="font-medium text-brand underline-offset-4 hover:underline">
                    #{r.id}
                  </Link>
                  <span className="flex flex-col">
                    <span className="font-medium">{r.title}</span>
                    <span className="text-[12px] text-text-muted">
                      {r.buyerName ?? "UMKM"}, {when(r.paidAt ?? r.createdAt)}
                      {r.sample ? ", contoh demo" : ""}
                    </span>
                  </span>
                  <span className="text-[13px] text-text-muted">{r.category}</span>
                  <span className="tabular-nums">
                    {num(r.qty)} {r.unit}
                  </span>
                  <span className="font-medium tabular-nums">{rupiah(r.total)}</span>
                  <span className="tabular-nums text-text-soft">−{rupiah(marketplaceCut(r.total))}</span>
                  <span className="font-medium tabular-nums text-brand">{rupiah(factoryNet(r.total))}</span>
                  <span>
                    <StatusPill tone={wait ? "wait" : "ok"}>{wait ? "Menunggu konfirmasi" : "Terkonfirmasi"}</StatusPill>
                  </span>
                </Row>
              );
            })}
          </Table>
        )}
      </section>
    </PabrikPage>
  );
}
