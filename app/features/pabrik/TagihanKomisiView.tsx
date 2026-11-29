"use client";

import Link from "next/link";
import { commission } from "../../lib/domain/pricing";
import { PABRIK_SERIES_META } from "../../lib/domain/pabrik-analytics";
import { num, rupiah } from "../../lib/format";
import { panel } from "../../components/ui/styles";
import { Row, StatusPill, Table } from "../../components/ui/table";
import PabrikPage from "./PabrikPage";
import TileChart, { ChartLegend } from "./chart/TileChart";
import { usePabrikAnalytics } from "./chart/usePabrikAnalytics";

const W = "110px minmax(0,1.4fr) 150px 90px 130px 115px 150px";

/** Tagihan komisi pabrik: histogram 7 hari otomatis dari pesanan berbayar Grade A–B (siap backend). */
export default function TagihanKomisiView() {
  const { daily, dailyRecords, realPaidCount, connectKg, connectCount } = usePabrikAnalytics();

  return (
    <PabrikPage
      label="Tagihan komisi"
      title="Tagihan komisi"
      desc="UMKM membayar lot Grade A dan B lewat virtual account PJP; dana diteruskan ke pabrik setelah barang diterima. Komisi 2% hanya dikenakan pada penjualan Grade A dan B. Material Connect (Grade C, D, dan E) gratis Rp0 dan bebas komisi."
      note="Histogram dan tabel dihitung langsung dari kontrak PabrikLedgerRecord (siap disambungkan ke API/Firestore). Pesanan nyata yang dibayar otomatis masuk ke periode ini."
    >
      <section
        aria-label="Penjualan per hari"
        className={`${panel} flex flex-col gap-10 p-[25px] lg:flex-row lg:gap-10`}
      >
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="text-[18px] font-medium leading-[22px]">Penjualan 7 hari terakhir (Grade A dan B)</h2>
            <p className="text-[13px] leading-4 text-text-muted">
              Satu kolom = satu hari, satu ubin = satu pesanan berbayar, warna = kategori lot. Sorot ubin atau hari untuk rincian, klik ubin untuk membuka detail pesanan.
            </p>
          </div>
          <ChartLegend dailyStyle pending />
          <div className="overflow-x-auto pb-2 lg:overflow-visible lg:pb-0">
            <div className="min-w-[600px]">
              <TileChart
                series={daily}
                zoneH={220}
                daily
                label="Histogram penjualan pabrik 7 hari terakhir per kategori Grade A dan B"
              />
            </div>
          </div>
        </div>

        <dl className="flex w-full flex-col gap-6 lg:w-[340px] lg:shrink-0 lg:border-l lg:border-line lg:pl-8">
          <div className="flex flex-col gap-1">
            <dt className="text-[14px] leading-[17px] text-text-muted">Penjualan 7 hari (Grade A–B)</dt>
            <dd className="font-display text-[32px] leading-[35px] tabular-nums tracking-[-0.02em] text-brand">
              {rupiah(daily.totalValue)}
            </dd>
            <dd className="text-[13px] leading-4 text-text-muted">
              Dari {num(daily.paidOrderCount)} pesanan ({num(daily.totalKg)} kg){realPaidCount ? `, termasuk ${realPaidCount} nyata` : ", contoh demo"}
            </dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-[14px] leading-[17px] text-text-muted">Kategori terbesar</dt>
            <dd className="font-display text-[22px] leading-6 tracking-[-0.02em]">
              {daily.topSeries ? PABRIK_SERIES_META[daily.topSeries.key].short : "-"}
            </dd>
            <dd className="text-[13px] leading-4 text-text-muted">
              {daily.topSeries
                ? `${rupiah(daily.topSeries.value)}, ${daily.topSeries.sharePct}% dari total 7 hari`
                : "Belum ada transaksi"}
            </dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-[14px] leading-[17px] text-text-muted">Komisi 2% periode ini</dt>
            <dd className="font-display text-[32px] leading-[35px] tabular-nums tracking-[-0.02em]">
              {rupiah(daily.commission2Pct)}
            </dd>
            <dd className="text-[13px] leading-4 text-text-muted">
              Bersih untuk pabrik: <span className="font-medium text-text tabular-nums">{rupiah(daily.factoryNet)}</span>
            </dd>
          </div>
          <div className="rounded-[2px] border border-line bg-surface/60 px-3.5 py-3 text-[12px] leading-[17px] text-text-muted">
            <span className="font-medium text-text">Material Connect (Grade C, D, dan E):</span>{" "}
            {connectCount > 0
              ? `${connectCount} permintaan (${num(connectKg)} kg), gratis Rp0 dan komisi Rp0.`
              : "Gratis Rp0, komisi Rp0, tidak ditagihkan di sini."}
          </div>
        </dl>
      </section>

      <section aria-label="Rincian tagihan komisi 7 hari" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[18px] font-medium leading-[22px]">Rincian pesanan kena komisi (7 hari)</h2>
          <p className="text-[13px] text-text-muted">{num(dailyRecords.length)} pesanan tercatat</p>
        </div>
        {dailyRecords.length === 0 ? (
          <p className={`${panel} px-5 py-4 text-[14px] text-text-muted`}>
            Belum ada pesanan berbayar Grade A dan B dalam 7 hari terakhir.
          </p>
        ) : (
          <Table
            label="Rincian pesanan kena komisi 7 hari"
            head={["Pesanan", "Lot", "Kategori", "Berat", "Nilai", "Komisi 2%", "Status"]}
            widths={W}
          >
            {dailyRecords.map((r) => {
              const pending = r.status >= 1 && r.status < 4;
              const href = r.sample ? "/pesanan-masuk" : `/pesanan-masuk/detail?id=${encodeURIComponent(r.id)}`;
              return (
                <Row key={r.id} widths={W}>
                  <Link href={href} className="font-medium text-brand hover:underline underline-offset-4">
                    #{r.id}
                  </Link>
                  <span className="flex flex-col">
                    <span className="truncate font-medium">{r.title}</span>
                    <span className="text-[12px] text-text-muted">
                      {r.buyerName ?? "UMKM"}
                      {r.sample ? " · contoh demo" : " · transaksi nyata"}
                    </span>
                  </span>
                  <span className="text-[13px] text-text-muted">{r.category}</span>
                  <span className="tabular-nums">
                    {num(r.qty)} {r.unit}
                  </span>
                  <span className="font-medium tabular-nums">{rupiah(r.total)}</span>
                  <span className="tabular-nums text-text-soft">{rupiah(commission(r.total))}</span>
                  <span>
                    <StatusPill tone={pending ? "wait" : "ok"}>
                      {pending ? "Menunggu konfirmasi" : "Terkonfirmasi"}
                    </StatusPill>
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
