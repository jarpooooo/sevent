"use client";

import { FileText } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import Counter from "../../components/ui/Counter";
import { panel } from "../../components/ui/styles";
import { Row, Table } from "../../components/ui/table";
import { type Sale, SALE_KIND_LABEL, type SaleKind, summarize } from "../../lib/domain/commerce";
import { num, rupiah } from "../../lib/format";
import PabrikPage from "../pabrik/PabrikPage";
import { useHydrated } from "../workshop/store";
import { fmtStamp } from "../workshop/ui";
import { useMySales } from "./useUsaha";
import { Bone, StatsSkeleton, TableSkeleton } from "../../components/ui/Skeleton";
import { PAY_NOTE } from "../../lib/pay-note";

export type Sumber = "semua" | SaleKind;
export const SUMBER: [Sumber, string][] = [
  ["semua", "Semua"],
  ["workshop", "Workshop"],
  ["produk", "Produk"],
];
export const sumberParam = (v: string | null): Sumber => (v === "workshop" || v === "produk" ? v : "semua");

const SERIES: { kind: SaleKind; cls: string }[] = [
  { kind: "workshop", cls: "bg-chart-workshop" },
  { kind: "produk", cls: "bg-chart-produk" },
];

const WEEKS = 8;
const DAY = 86_400_000;

/** Omzet per minggu (8 minggu terakhir, minggu ini paling kanan), dipisah per sumber. */
function weekly(sales: Sale[]) {
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  const start = end.getTime() - WEEKS * 7 * DAY;
  const cols = Array.from({ length: WEEKS }, (_, i) => {
    const from = new Date(start + i * 7 * DAY + 1);
    return { from, workshop: 0, produk: 0 };
  });
  for (const s of sales) {
    const i = Math.floor((new Date(s.paidAt).getTime() - start) / (7 * DAY));
    if (i >= 0 && i < WEEKS) cols[i]![s.kind] += s.amount;
  }
  return cols;
}

const shortDate = (d: Date) => d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });

/**
 * Grafik batang bertumpuk omzet mingguan. Satu sumbu; batang tipis dengan ujung membulat di atas,
 * celah 2px antar segmen; tooltip per minggu saat disorot atau difokus. Tabel riwayat di bawahnya adalah tampilan tabelnya.
 */
function WeeklyChart({ sales, sumber }: { sales: Sale[]; sumber: Sumber }) {
  const cols = useMemo(() => weekly(sales), [sales]);
  const [hover, setHover] = useState<number | null>(null);
  const series = SERIES.filter((s) => sumber === "semua" || s.kind === sumber);
  const totals = cols.map((c) => series.reduce((n, s) => n + c[s.kind], 0));
  const max = Math.max(...totals, 1);
  const H = 180;
  const sum = (k: SaleKind) => cols.reduce((n, c) => n + c[k], 0);

  return (
    <section aria-label="Omzet 8 minggu terakhir" className={`${panel} flex flex-col gap-5 p-[25px]`}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-[18px] font-medium">Omzet 8 minggu terakhir</h2>
          <p className="text-[13px] text-text-muted">Satu batang = satu minggu. Sorot batang untuk rinciannya.</p>
        </div>
        {series.length > 1 && (
          <ul aria-label="Keterangan" className="flex flex-wrap gap-x-5 gap-y-1.5 text-[13px]">
            {series.map((s) => (
              <li key={s.kind} className="flex items-center gap-2">
                <span aria-hidden="true" className={`size-3 rounded-[2px] ${s.cls}`} />
                {SALE_KIND_LABEL[s.kind]} <span className="tabular-nums text-text-muted">{rupiah(sum(s.kind))}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="relative">
        {/* garis bantu tipis: nol dan puncak */}
        <div aria-hidden="true" className="absolute inset-x-0 top-0 border-t border-dashed border-line" />
        <p aria-hidden="true" className="absolute -top-2.5 right-0 bg-panel pl-2 text-[11px] tabular-nums text-text-muted">
          {rupiah(max)}
        </p>
        <ol className="relative grid items-end gap-2 border-b border-divider sm:gap-4" style={{ gridTemplateColumns: `repeat(${WEEKS}, minmax(0,1fr))`, height: H }}>
          {cols.map((c, i) => {
            const total = totals[i]!;
            const label = `Minggu mulai ${shortDate(c.from)}: ${series.map((s) => `${SALE_KIND_LABEL[s.kind]} ${rupiah(c[s.kind])}`).join(", ")}${series.length > 1 ? `, total ${rupiah(total)}` : ""}`;
            return (
              <li key={i} className="relative flex h-full items-end justify-center">
                <button
                  type="button"
                  aria-label={label}
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                  className="group flex h-full w-full items-end justify-center rounded-[2px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
                >
                  <span className={`flex w-full max-w-[28px] flex-col-reverse gap-[2px] transition-opacity ${hover !== null && hover !== i ? "opacity-50" : ""}`}>
                    {series.map((s, si) =>
                      c[s.kind] > 0 ? (
                        <span
                          key={s.kind}
                          className={`block w-full ${s.cls} ${si === series.length - 1 || series.slice(si + 1).every((n) => c[n.kind] === 0) ? "rounded-t-[4px]" : ""}`}
                          style={{ height: Math.max(3, (c[s.kind] / max) * (H - 8)) }}
                        />
                      ) : null,
                    )}
                  </span>
                </button>
                {hover === i && (
                  <div
                    role="tooltip"
                    className={`pointer-events-none absolute bottom-full z-10 mb-2 w-max max-w-[220px] rounded-[2px] bg-inverse px-3 py-2 text-[12px] text-on-dark shadow-[0_8px_24px_rgb(11_15_12/0.18)] ${
                      i <= 1 ? "left-0" : i >= WEEKS - 2 ? "right-0" : "left-1/2 -translate-x-1/2"
                    }`}
                  >
                    <p className="font-semibold">Minggu mulai {shortDate(c.from)}</p>
                    {series.map((s) => (
                      <p key={s.kind} className="mt-0.5 flex items-center gap-1.5 tabular-nums">
                        <span aria-hidden="true" className={`size-2 rounded-[2px] ${s.cls}`} />
                        {SALE_KIND_LABEL[s.kind]} {rupiah(c[s.kind])}
                      </p>
                    ))}
                    {series.length > 1 && <p className="mt-1 border-t border-on-dark/20 pt-1 tabular-nums">Total {rupiah(total)}</p>}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
        <ol aria-hidden="true" className="mt-2 grid gap-2 text-center text-[11px] text-text-muted sm:gap-4" style={{ gridTemplateColumns: `repeat(${WEEKS}, minmax(0,1fr))` }}>
          {cols.map((c, i) => (
            <li key={i} className="truncate">
              {i === WEEKS - 1 ? "Minggu ini" : shortDate(c.from)}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

const W = "150px 170px 110px minmax(0,1fr) minmax(0,1fr) 130px 80px";
const HEAD = ["Tanggal bayar", "Kode", "Sumber", "Item", "Pembeli", "Omzet", ""];

/** Ringkasan pendapatan UMKM: omzet, transaksi berhasil, komisi 5%, grafik, dan riwayat; tab Semua, Workshop, Produk. */
export default function PendapatanView() {
  const [sumber, setSumber] = useState<Sumber>(sumberParam(useSearchParams().get("sumber")));
  const hydrated = useHydrated();
  const all = useMySales();
  const sales = sumber === "semua" ? all : all.filter((s) => s.kind === sumber);
  const sum = summarize(sales);

  const stats: { k: string; v: number; money: boolean; hint: string }[] = [
    { k: "Total omzet", v: sum.omzet, money: true, hint: "Nilai yang dibayar pembeli" },
    { k: "Transaksi berhasil", v: sum.count, money: false, hint: "Tiket berbayar dan pesanan lunas" },
    { k: "Komisi platform 5%", v: sum.komisi, money: true, hint: "Dipotong dari omzet" },
    { k: "Pendapatan bersih", v: sum.bersih, money: true, hint: "Omzet dikurangi komisi" },
  ];

  return (
    <PabrikPage
      label="Pendapatan"
      title="Pendapatan"
      desc="Omzet dari workshop dan produk yang kamu jual di Kainara. Komisi platform 5% dipotong dari omzet; pembeli tidak membayar biaya tambahan."
      note={`Transaksi tersimpan di akunmu. ${PAY_NOTE}`}
      action={
        <Link
          href={`/pendapatan/laporan?sumber=${sumber}`}
          className="flex items-center gap-2 self-start rounded-[2px] bg-brand px-[22px] py-[14px] text-[14px] font-medium leading-[17px] text-surface transition-colors hover:bg-brand-hover sm:self-auto"
        >
          <FileText aria-hidden="true" className="size-4" strokeWidth={1.9} />
          Laporan penghasilan
        </Link>
      }
    >
      <div role="tablist" aria-label="Sumber pendapatan" className="-mt-2 flex gap-6 border-b border-line">
        {SUMBER.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={sumber === id}
            onClick={() => setSumber(id)}
            className={`relative -mb-px border-b-2 pb-2.5 text-[14px] transition-colors ${sumber === id ? "border-brand font-medium text-text" : "border-transparent text-text-muted hover:text-text"}`}
          >
            {label}
            <span className="ml-1.5 text-[12px] tabular-nums text-text-muted">{id === "semua" ? all.length : all.filter((s) => s.kind === id).length}</span>
          </button>
        ))}
      </div>

      {!hydrated ? (
        <>
          <StatsSkeleton />
          <Bone className="h-[330px] w-full" />
          <TableSkeleton label="Memuat transaksi" />
        </>
      ) : (
        <>
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {stats.map((s) => (
              <div key={s.k} className={`${panel} flex flex-col gap-1.5 p-5`}>
                <dt className="text-[13px] text-text-muted">{s.k}</dt>
                <dd className="font-display text-[clamp(24px,2.4vw,30px)] leading-none tracking-[-0.02em] tabular-nums">
                  <Counter value={s.v} format={s.money ? rupiah : num} />
                </dd>
                <p className="text-[12px] text-text-muted">{s.hint}</p>
              </div>
            ))}
          </dl>

          <WeeklyChart sales={sales} sumber={sumber} />

          <div className="flex flex-col gap-3">
            <h2 className="text-[18px] font-medium">Riwayat transaksi</h2>
            {sales.length === 0 ? (
              <p className={`${panel} p-6 text-[15px] text-text-muted`}>
                Belum ada transaksi {sumber === "semua" ? "" : SALE_KIND_LABEL[sumber].toLowerCase()}. Transaksi muncul di sini begitu pembeli membayar.
              </p>
            ) : (
              <Table head={HEAD} widths={W} label="Riwayat transaksi">
                {sales.map((s) => (
                  <Row key={s.ref} widths={W}>
                    <span className="text-[13px] text-text-muted">{fmtStamp(s.paidAt)}</span>
                    <span className="truncate font-medium tabular-nums">{s.ref}</span>
                    <span className="flex items-center gap-2">
                      <span aria-hidden="true" className={`size-2.5 rounded-[2px] ${s.kind === "workshop" ? "bg-chart-workshop" : "bg-chart-produk"}`} />
                      {SALE_KIND_LABEL[s.kind]}
                    </span>
                    <span className="truncate">
                      {s.title}, {num(s.qty)} {s.unit}
                    </span>
                    <span className="truncate">{s.buyer}</span>
                    <span className="font-medium tabular-nums">{rupiah(s.amount)}</span>
                    <span className="flex justify-end">
                      <Link
                        href={`/pendapatan/detail?jenis=${s.kind}&id=${s.ref}`}
                        className="rounded-[2px] bg-brand-soft px-3 py-2 text-[13px] font-medium text-brand hover:bg-[#cfe6e2]"
                        aria-label={`Detail transaksi ${s.ref}`}
                      >
                        Detail
                      </Link>
                    </span>
                  </Row>
                ))}
              </Table>
            )}
          </div>
        </>
      )}
    </PabrikPage>
  );
}
