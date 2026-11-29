"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useId, useMemo, useState } from "react";
import { Icon } from "../../components/ui/icons";
import { panel } from "../../components/ui/styles";
import { monthOf, UMKM_COMMISSION_RATE } from "../../lib/domain/commerce";
import { bulanLabel, laporanRows, penghasilanContext, penghasilanTemplate } from "../../lib/documents/penghasilan";
import { renderTemplate } from "../../lib/documents/render";
import { Select } from "../akun/FormParts";
import { useProfil } from "../akun/profil";
import { useAccount } from "../auth/session";
import DocxPreview from "../dokumen/DocxPreview";
import PabrikPage from "../pabrik/PabrikPage";
import { useHydrated } from "../workshop/store";
import { SUMBER, type Sumber, sumberParam } from "./PendapatanView";
import UsahaNav from "./UsahaNav";
import { useMySales, useOwnerId, useUmkmName } from "./useUsaha";

/**
 * Laporan penghasilan UMKM: pratinjau dokumen dari template .docx (sumber x periode), sudah dengan komisi 5%.
 * Unduh PDF atau DOCX dari pratinjau, sama seperti dokumen pesanan.
 */
export default function LaporanView() {
  const fid = useId();
  const [sumber, setSumber] = useState<Sumber>(sumberParam(useSearchParams().get("sumber")));
  const [bulan, setBulan] = useState("");
  const hydrated = useHydrated();
  const sales = useMySales();
  const owner = useOwnerId();
  const usaha = useUmkmName();
  const profil = useProfil("umkm");
  const account = useAccount();
  const pct = `${Math.round(UMKM_COMMISSION_RATE * 100)}%`;

  const months = useMemo(() => [...new Set(sales.map((s) => monthOf(s.paidAt)))].sort().reverse(), [sales]);
  const count = laporanRows(sales, sumber, bulan).length;
  // tanggal laporan dibekukan per halaman supaya pratinjau tidak disusun ulang tiap render
  const [now] = useState(() => new Date());
  const ctx = useMemo(
    () =>
      penghasilanContext({
        sales,
        sumber,
        bulan,
        ownerId: owner,
        usaha,
        penyetuju: { nama: profil?.person || account?.name || usaha, jabatan: profil?.jabatan || "Pemilik usaha" },
        now,
      }),
    [sales, sumber, bulan, owner, usaha, profil, account, now],
  );
  const template = penghasilanTemplate(sumber, bulan);

  return (
    <PabrikPage
      nav={<UsahaNav />}
      label="Laporan penghasilan"
      title="Laporan penghasilan"
      desc={`Rekap penjualan workshop dan produk, sudah dengan komisi platform ${pct}. Pilih sumber dan periode, periksa pratinjaunya, lalu unduh PDF atau DOCX.`}
      note="Laporan rancangan dari transaksi demo di browser ini. Bukan dokumen pajak; konsultasikan pelaporan pajak dengan pihak berwenang."
      action={
        <Link href={`/pendapatan?sumber=${sumber}`} className="flex items-center gap-1.5 self-start text-[14px] font-medium text-brand hover:text-brand-hover sm:self-auto">
          <Icon name="arrow-left" size={14} />
          Pendapatan
        </Link>
      }
    >
      <div>
        <DocxPreview
          build={hydrated ? () => renderTemplate(template, ctx) : null}
          buildKey={`${template}-${JSON.stringify(ctx)}`}
          fileBase={`laporan-penghasilan-${sumber}-${bulan ? bulan.replace("-", "") : "semua-periode"}`}
          header={(actions) => (
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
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
                  <Select id={`${fid}-bulan`} value={bulan} onChange={setBulan} placeholder="Semua periode" options={months.map((m) => ({ v: m, t: bulanLabel(m) }))} />
                </div>
              </div>
              {actions}
            </div>
          )}
        >
          <p className={`${panel} mt-6 px-4 py-3 text-[13px] leading-5`}>
            {count ? `${count} transaksi berhasil masuk laporan ini.` : "Belum ada transaksi pada sumber dan periode ini; laporan tetap bisa diunduh sebagai catatan kosong."} Komisi {pct} dihitung dari omzet tiap
            sumber dan dibulatkan ke rupiah terdekat.
          </p>
        </DocxPreview>
      </div>
    </PabrikPage>
  );
}
