"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useId, useMemo, useRef, useState } from "react";
import { KainaraWordmark } from "../../components/brand/KainaraLogo";
import { Icon } from "../../components/ui/icons";
import { Select } from "../akun/FormParts";
import { useProfil } from "../akun/profil";
import { useAccount } from "../auth/session";
import { monthOf, SALE_KIND_LABEL, type SaleKind, summarize, UMKM_COMMISSION_RATE } from "../../lib/domain/commerce";
import { num, rupiah } from "../../lib/format";
import { PrintActions } from "../bayar/print";
import PabrikPage from "../pabrik/PabrikPage";
import { useHydrated } from "../workshop/store";
import { fmtStamp } from "../workshop/ui";
import { SUMBER, type Sumber, sumberParam } from "./PendapatanView";
import UsahaNav from "./UsahaNav";
import { useMySales, useOwnerId, useUmkmName } from "./useUsaha";

const monthLabel = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y!, (m ?? 1) - 1, 1).toLocaleDateString("id-ID", { month: "long", year: "numeric" });
};

const th = "px-2.5 py-2 text-left font-medium";
const td = "px-2.5 py-2 align-top";

/**
 * Laporan penghasilan UMKM dari penjualan workshop dan produk: rincian transaksi, omzet per sumber,
 * komisi platform 5%, dan pendapatan bersih. Disaring per sumber dan per bulan; dicetak atau diunduh PDF.
 */
export default function LaporanView() {
  const fid = useId();
  const [sumber, setSumber] = useState<Sumber>(sumberParam(useSearchParams().get("sumber")));
  const [bulan, setBulan] = useState("");
  const hydrated = useHydrated();
  const all = useMySales();
  const owner = useOwnerId();
  const name = useUmkmName();
  const profil = useProfil("umkm");
  const account = useAccount();
  const sheet = useRef<HTMLDivElement>(null);

  const months = useMemo(() => [...new Set(all.map((s) => monthOf(s.paidAt)))].sort().reverse(), [all]);
  const rows = all
    .filter((s) => sumber === "semua" || s.kind === sumber)
    .filter((s) => !bulan || monthOf(s.paidAt) === bulan)
    .sort((a, b) => a.paidAt.localeCompare(b.paidAt));
  const sum = summarize(rows);
  const perKind = (["workshop", "produk"] as SaleKind[]).filter((k) => sumber === "semua" || k === sumber).map((k) => ({ k, ...summarize(rows.filter((r) => r.kind === k)) }));
  const nomor = `LPH-${owner.slice(0, 8).toUpperCase()}-${(bulan || "SEMUA").replace("-", "")}`;
  const periode = bulan ? monthLabel(bulan) : rows.length ? `${fmtStamp(rows[0]!.paidAt).split(" pukul")[0]} sampai ${fmtStamp(rows[rows.length - 1]!.paidAt).split(" pukul")[0]}` : "Belum ada transaksi";
  const pct = `${Math.round(UMKM_COMMISSION_RATE * 100)}%`;

  return (
    <PabrikPage
      nav={<UsahaNav />}
      label="Laporan penghasilan"
      title="Laporan penghasilan"
      desc={`Rekap penjualan workshop dan produk, sudah dengan komisi platform ${pct}. Pilih sumber dan periode, lalu cetak atau unduh PDF.`}
      note="Laporan rancangan dari transaksi demo di browser ini. Bukan dokumen pajak; konsultasikan pelaporan pajak dengan pihak berwenang."
      action={
        <Link href={`/pendapatan?sumber=${sumber}`} className="flex items-center gap-1.5 self-start text-[14px] font-medium text-brand hover:text-brand-hover sm:self-auto">
          <Icon name="arrow-left" size={14} />
          Pendapatan
        </Link>
      }
    >
      <div className="flex flex-col gap-4 print:hidden sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-wrap items-end gap-4">
          <div role="radiogroup" aria-label="Sumber" className="flex gap-1 rounded-full bg-brand-soft p-1">
            {SUMBER.map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={sumber === id}
                onClick={() => setSumber(id)}
                className={`rounded-full px-4 py-2 text-[13px] font-medium transition-colors ${sumber === id ? "bg-brand text-on-dark" : "text-text hover:bg-card/60"}`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex w-[220px] flex-col gap-1.5">
            <label htmlFor={`${fid}-bulan`} className="text-[13px] font-medium">
              Periode
            </label>
            <Select id={`${fid}-bulan`} value={bulan} onChange={setBulan} placeholder="Semua periode" options={months.map((m) => ({ v: m, t: monthLabel(m) }))} />
          </div>
        </div>
        <PrintActions sheet={sheet} fileName={`laporan-penghasilan-${(bulan || "semua").replace("-", "")}-${sumber}.pdf`} />
      </div>

      {hydrated && (
        <div ref={sheet} className="overflow-hidden rounded-[2px] border border-line bg-card text-text print:border-0">
          <div className="flex flex-wrap items-start justify-between gap-6 px-8 pb-6 pt-8">
            <div className="flex flex-col items-start gap-3">
              <KainaraWordmark className="h-[22px] w-auto" />
              <div>
                <p className="font-display text-[28px] leading-none tracking-[-0.02em]">Laporan penghasilan</p>
                <p className="mt-1.5 text-[13px] tabular-nums text-text-muted">{nomor}</p>
              </div>
            </div>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[13px]">
              <dt className="text-text-muted">Usaha</dt>
              <dd className="font-medium">{name}</dd>
              <dt className="text-text-muted">Sumber</dt>
              <dd className="font-medium">{sumber === "semua" ? "Workshop dan produk" : SALE_KIND_LABEL[sumber]}</dd>
              <dt className="text-text-muted">Periode</dt>
              <dd className="font-medium">{periode}</dd>
              <dt className="text-text-muted">Dibuat</dt>
              <dd className="font-medium">{fmtStamp(new Date().toISOString())}</dd>
            </dl>
          </div>

          <div aria-hidden="true" className="flex gap-[3px] px-8">
            {Array.from({ length: 32 }, (_, i) => (
              <span key={i} className={`h-1.5 flex-1 ${i % 8 === 3 ? "bg-accent" : "bg-brand"}`} />
            ))}
          </div>

          <section aria-label="Ringkasan" className="grid gap-px border-b border-line bg-line sm:grid-cols-4">
            {[
              ["Total omzet", rupiah(sum.omzet)],
              ["Transaksi berhasil", num(sum.count)],
              [`Komisi platform ${pct}`, `-${rupiah(sum.komisi)}`],
              ["Pendapatan bersih", rupiah(sum.bersih)],
            ].map(([k, v], i) => (
              <div key={k} className="flex flex-col gap-1 bg-card px-8 py-5">
                <p className="text-[12px] text-text-muted">{k}</p>
                <p className={`font-display text-[22px] tabular-nums tracking-[-0.01em] ${i === 3 ? "text-brand" : ""}`}>{v}</p>
              </div>
            ))}
          </section>

          <section aria-label="Per sumber" className="px-8 pt-6">
            <h2 className="text-[15px] font-semibold">Rekap per sumber</h2>
            <table className="mt-3 w-full border-collapse text-[13px]">
              <thead>
                <tr className="bg-brand-soft/60 text-[12px] text-text-muted">
                  <th className={th}>Sumber</th>
                  <th className={`${th} text-right`}>Transaksi</th>
                  <th className={`${th} text-right`}>Omzet</th>
                  <th className={`${th} text-right`}>Komisi {pct}</th>
                  <th className={`${th} text-right`}>Bersih</th>
                </tr>
              </thead>
              <tbody>
                {perKind.map((r) => (
                  <tr key={r.k} className="border-b border-line">
                    <td className={td}>{SALE_KIND_LABEL[r.k]}</td>
                    <td className={`${td} text-right tabular-nums`}>{num(r.count)}</td>
                    <td className={`${td} text-right tabular-nums`}>{rupiah(r.omzet)}</td>
                    <td className={`${td} text-right tabular-nums`}>-{rupiah(r.komisi)}</td>
                    <td className={`${td} text-right tabular-nums`}>{rupiah(r.bersih)}</td>
                  </tr>
                ))}
                <tr className="font-semibold">
                  <td className={td}>Total</td>
                  <td className={`${td} text-right tabular-nums`}>{num(sum.count)}</td>
                  <td className={`${td} text-right tabular-nums`}>{rupiah(sum.omzet)}</td>
                  <td className={`${td} text-right tabular-nums`}>-{rupiah(sum.komisi)}</td>
                  <td className={`${td} text-right tabular-nums`}>{rupiah(sum.bersih)}</td>
                </tr>
              </tbody>
            </table>
            <p className="mt-2 text-[11px] leading-4 text-text-muted">Komisi dihitung {pct} dari omzet tiap sumber, dibulatkan ke rupiah terdekat, lalu dijumlahkan.</p>
          </section>

          <section aria-label="Rincian transaksi" className="px-8 pb-6 pt-6">
            <h2 className="text-[15px] font-semibold">Rincian transaksi</h2>
            {rows.length === 0 ? (
              <p className="mt-3 text-[13px] text-text-muted">Tidak ada transaksi pada sumber dan periode ini.</p>
            ) : (
              <table className="mt-3 w-full border-collapse text-[12px]">
                <thead>
                  <tr className="bg-brand-soft/60 text-[11px] text-text-muted">
                    <th className={th}>No</th>
                    <th className={th}>Tanggal bayar</th>
                    <th className={th}>Kode</th>
                    <th className={th}>Sumber</th>
                    <th className={th}>Item</th>
                    <th className={th}>Pembeli</th>
                    <th className={`${th} text-right`}>Omzet</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={r.ref} className="border-b border-line">
                      <td className={`${td} tabular-nums`}>{i + 1}</td>
                      <td className={td}>{fmtStamp(r.paidAt)}</td>
                      <td className={`${td} tabular-nums`}>{r.ref}</td>
                      <td className={td}>{SALE_KIND_LABEL[r.kind]}</td>
                      <td className={td}>
                        {r.title}, {num(r.qty)} {r.unit}
                      </td>
                      <td className={td}>{r.buyer}</td>
                      <td className={`${td} text-right tabular-nums`}>{rupiah(r.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <div className="grid gap-8 border-t border-line px-8 py-6 sm:grid-cols-2">
            <p className="text-[12px] leading-5 text-text-muted">
              Laporan ini disusun otomatis oleh Kainara dari transaksi yang dibayar lewat virtual account PJP. Tiket workshop gratis tidak dihitung sebagai omzet. Pembayaran di demo ini adalah simulasi.
            </p>
            <div className="flex flex-col items-start gap-10 sm:items-end">
              <p className="text-[12px] text-text-muted">Disetujui oleh</p>
              <div className="sm:text-right">
                <p className="border-t border-text pt-1.5 text-[13px] font-semibold">{profil?.person || account?.name || name}</p>
                <p className="text-[12px] text-text-muted">{profil?.jabatan || "Pemilik usaha"}, {name}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </PabrikPage>
  );
}
