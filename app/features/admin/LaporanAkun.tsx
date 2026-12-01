"use client";

import { useId, useMemo, useState } from "react";
import { bulanLabel, PENDAPATAN_PABRIK_TEMPLATE, pendapatanPabrikContext, pendapatanRows } from "../../lib/documents/pendapatanPabrik";
import { laporanRows, penghasilanContext, penghasilanTemplate } from "../../lib/documents/penghasilan";
import { renderTemplate } from "../../lib/documents/render";
import { monthOf, type Sale, SALE_KIND_LABEL, salesOf } from "../../lib/domain/commerce";
import { Select } from "../akun/FormParts";
import DocxPreview from "../dokumen/DocxPreview";
import { usePabrikAnalytics } from "../pabrik/chart/usePabrikAnalytics";
import { useProductOrders } from "../produk/store";
import { DEMO_OWNER, useHydrated, useTickets, useWorkshops } from "../workshop/store";
import { contohLedger, contohSales } from "./contoh";
import { type Akun } from "./data";
import type { ProductOrder } from "../../lib/domain/commerce";
import type { WorkshopTicket } from "../../lib/domain/workshop";

const btn = "h-11 rounded-[2px] px-5 text-[14px] font-medium transition-colors";

/** Bingkai bersama: pilihan laporan, tombol Buat laporan, lalu pratinjau (zoom, cetak, PDF, DOCX) di tempat. */
function Generator({
  filters,
  count,
  sample,
  build,
  buildKey,
  fileBase,
  label,
}: {
  filters: React.ReactNode;
  count: number;
  sample: boolean;
  build: () => Promise<Blob>;
  buildKey: string;
  fileBase: string;
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const hydrated = useHydrated();
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-4">
        {filters}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className={`${btn} ${open ? "border border-border-strong hover:bg-brand-soft" : "bg-brand text-surface hover:bg-brand-hover"}`}
        >
          {open ? "Tutup laporan" : `Buat ${label}`}
        </button>
      </div>
      <p className="text-[13px] leading-5 text-text-muted">
        {count ? `${count} transaksi masuk laporan ini.` : "Belum ada transaksi pada pilihan ini; laporan tetap bisa dibuat sebagai catatan kosong."}
        {sample ? " Data akun contoh demo dibangkitkan otomatis, bukan transaksi nyata." : ""}
      </p>
      {open && (
        <DocxPreview
          build={hydrated ? build : null}
          buildKey={buildKey}
          fileBase={fileBase}
          header={(actions) => <div className="flex flex-wrap items-center justify-between gap-3">{actions}</div>}
        />
      )}
    </div>
  );
}

const field = "flex w-[200px] flex-col gap-1.5";
const lbl = "text-[13px] font-medium";

/** Laporan penghasilan satu UMKM (template penghasilan-*.docx, komisi 5%): akun demo dari transaksi di browser ini, akun contoh dari data bangkitan. */
export function LaporanUmkm({ akun }: { akun: Akun }) {
  const fid = useId();
  const workshops = useWorkshops();
  const tickets = useTickets();
  const orders = useProductOrders();
  const [sumber, setSumber] = useState<"semua" | "workshop" | "produk">("semua");
  const [bulan, setBulan] = useState("");
  const [now] = useState(() => new Date());

  const sales: Sale[] = useMemo(() => (akun.sample ? contohSales(akun.id) : salesOf(DEMO_OWNER, workshops, tickets, orders)), [akun.sample, akun.id, workshops, tickets, orders]);
  const months = useMemo(() => [...new Set(sales.map((s) => monthOf(s.paidAt)))].sort().reverse(), [sales]);
  const ctx = useMemo(
    () =>
      penghasilanContext({
        sales,
        sumber,
        bulan,
        ownerId: akun.id,
        usaha: akun.p.business,
        penyetuju: { nama: akun.p.person, jabatan: akun.p.jabatan || "Pemilik usaha" },
        now,
      }),
    [sales, sumber, bulan, akun, now],
  );
  const template = penghasilanTemplate(sumber, bulan);

  return (
    <Generator
      label="laporan penghasilan"
      sample={akun.sample}
      count={laporanRows(sales, sumber, bulan).length}
      build={() => renderTemplate(template, ctx)}
      buildKey={`${template}-${JSON.stringify(ctx)}`}
      fileBase={`laporan-penghasilan-${akun.id}-${sumber}-${bulan ? bulan.replace("-", "") : "semua-periode"}`}
      filters={
        <>
          <div className={field}>
            <label htmlFor={`${fid}-s`} className={lbl}>
              Sumber
            </label>
            <Select
              id={`${fid}-s`}
              value={sumber}
              onChange={(v) => setSumber(v as typeof sumber)}
              options={[{ v: "semua", t: "Workshop dan produk" }, { v: "workshop", t: SALE_KIND_LABEL.workshop }, { v: "produk", t: SALE_KIND_LABEL.produk }]}
            />
          </div>
          <div className={field}>
            <label htmlFor={`${fid}-b`} className={lbl}>
              Periode
            </label>
            <Select id={`${fid}-b`} value={bulan} onChange={setBulan} placeholder="Semua periode" options={months.map((m) => ({ v: m, t: bulanLabel(m) }))} />
          </div>
        </>
      }
    />
  );
}

const KATEGORI = ["Sisa potongan", "Sisa gulungan", "Kain cacat"];

/** Laporan pendapatan satu pabrik (template laporan-pendapatan-pabrik.docx, potongan marketplace 2%): akun demo dari buku besar penjualan, akun contoh dari data bangkitan. */
export function LaporanPabrik({ akun }: { akun: Akun }) {
  const fid = useId();
  const { records: ledger, connectKg, connectCount } = usePabrikAnalytics();
  const [kategori, setKategori] = useState("");
  const [bulan, setBulan] = useState("");
  const [now] = useState(() => new Date());

  const records = useMemo(() => (akun.sample ? contohLedger(akun.id) : ledger), [akun.sample, akun.id, ledger]);
  const months = useMemo(() => [...new Set(pendapatanRows(records, "", "").map((r) => monthOf(r.paidAt ?? r.createdAt)))].sort().reverse(), [records]);
  const ctx = useMemo(
    () =>
      pendapatanPabrikContext({
        records,
        bulan,
        kategori,
        ownerId: akun.id,
        pabrik: akun.p.business,
        penyetuju: { nama: akun.p.person, jabatan: akun.p.jabatan || "Penanggung jawab pabrik" },
        connect: akun.sample ? { count: 0, kg: 0 } : { count: connectCount, kg: connectKg },
        now,
      }),
    [records, bulan, kategori, akun, connectCount, connectKg, now],
  );

  return (
    <Generator
      label="laporan pendapatan"
      sample={akun.sample}
      count={pendapatanRows(records, bulan, kategori).length}
      build={() => renderTemplate(PENDAPATAN_PABRIK_TEMPLATE, ctx)}
      buildKey={`${PENDAPATAN_PABRIK_TEMPLATE}-${JSON.stringify(ctx)}`}
      fileBase={`laporan-pendapatan-${akun.id}-${kategori ? kategori.toLowerCase().replace(/\s+/g, "-") : "semua"}-${bulan ? bulan.replace("-", "") : "semua-periode"}`}
      filters={
        <>
          <div className={field}>
            <label htmlFor={`${fid}-k`} className={lbl}>
              Kategori lot
            </label>
            <Select id={`${fid}-k`} value={kategori} onChange={setKategori} placeholder="Semua kategori" options={KATEGORI.map((k) => ({ v: k, t: k }))} />
          </div>
          <div className={field}>
            <label htmlFor={`${fid}-b`} className={lbl}>
              Periode
            </label>
            <Select id={`${fid}-b`} value={bulan} onChange={setBulan} placeholder="Semua periode" options={months.map((m) => ({ v: m, t: bulanLabel(m) }))} />
          </div>
        </>
      }
    />
  );
}

/** Laporan belanja satu Pengguna (template laporan-belanja-pengguna.docx): tiket workshop dan produk yang sudah dibayar. Pembeli tidak dikenai biaya platform. */
export function LaporanPengguna({ id, name, sample = false, tickets, orders, penyetuju = { nama: "Admin Kainara", jabatan: "Admin" } }: { id: string; name: string; sample?: boolean; tickets: WorkshopTicket[]; orders: ProductOrder[]; penyetuju?: { nama: string; jabatan: string } }) {
  const fid = useId();
  const workshops = useWorkshops();
  const [bulan, setBulan] = useState("");
  const [now] = useState(() => new Date());

  const sales: Sale[] = useMemo(() => {
    const paidT = new Set(["lunas", "dikonfirmasi", "terdaftar"]);
    const paidO = new Set(["lunas", "dikemas", "dikirim", "diterima", "selesai"]);
    const t: Sale[] = tickets
      .filter((x) => paidT.has(x.status) && x.amount > 0)
      .map((x) => ({
        kind: "workshop",
        ref: x.code,
        title: workshops.find((w) => w.id === x.workshopId)?.title ?? "Tiket workshop",
        buyer: workshops.find((w) => w.id === x.workshopId)?.organizer ?? "UMKM penyelenggara",
        email: x.email,
        qty: x.qty,
        unit: "tiket",
        amount: x.amount,
        paidAt: x.paidAt ?? x.createdAt,
      }));
    const o: Sale[] = orders
      .filter((x) => paidO.has(x.status))
      .map((x) => ({ kind: "produk", ref: x.id, title: x.title, buyer: x.seller, email: x.email, qty: x.qty, unit: x.unit, amount: x.amount, paidAt: x.paidAt ?? x.createdAt }));
    return [...t, ...o].sort((a, b) => b.paidAt.localeCompare(a.paidAt));
  }, [tickets, orders, workshops]);
  const months = useMemo(() => [...new Set(sales.map((s) => monthOf(s.paidAt)))].sort().reverse(), [sales]);

  const ctx = useMemo(() => {
    const c = penghasilanContext({ sales, sumber: "semua", bulan, ownerId: id, usaha: name, penyetuju, now });
    // pembeli tidak dikenai biaya platform: komisi 0, dibayar = belanja
    const nol = <T extends { omzet: string }>(rows: T[]) => rows.map((r) => ({ ...r, komisi: "0", bersih: r.omzet }));
    return {
      ...c,
      sumber_label: "Tiket workshop dan produk UMKM",
      persen_komisi: "0%",
      total_komisi: "0",
      total_bersih: c.total_omzet,
      per_sumber: nol(c.per_sumber as { omzet: string }[]),
      per_bulan: nol(c.per_bulan as { omzet: string }[]),
      catatan_pembulatan: "",
      ttd_penyiap_nama: "Sistem Kainara",
    };
  }, [sales, bulan, id, name, penyetuju, now]);

  return (
    <Generator
      label="laporan belanja"
      sample={sample}
      count={laporanRows(sales, "semua", bulan).length}
      build={() => renderTemplate("laporan-belanja-pengguna.docx", ctx)}
      buildKey={`belanja-${JSON.stringify(ctx)}`}
      fileBase={`laporan-belanja-${id}-${bulan ? bulan.replace("-", "") : "semua-periode"}`}
      filters={
        <div className={field}>
          <label htmlFor={`${fid}-b`} className={lbl}>
            Periode
          </label>
          <Select id={`${fid}-b`} value={bulan} onChange={setBulan} placeholder="Semua periode" options={months.map((m) => ({ v: m, t: bulanLabel(m) }))} />
        </div>
      }
    />
  );
}
