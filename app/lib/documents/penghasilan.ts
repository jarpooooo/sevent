import { monthOf, type Sale, SALE_KIND_LABEL, type SaleKind, summarize, UMKM_COMMISSION_RATE } from "../domain/commerce";
import { num } from "../format";

/**
 * Laporan penghasilan UMKM dari template .docx di public/templates (6 template: 3 sumber x 2 periode).
 * Angka ditulis tanpa "Rp" karena kepala kolom template sudah menyebut "(Rp)".
 */
export type LaporanSumber = "semua" | SaleKind;

/** Nama template untuk sumber dan periode; `bulan` kosong = semua periode. */
export const penghasilanTemplate = (sumber: LaporanSumber, bulan: string) =>
  `penghasilan-${sumber === "semua" ? "semua-sumber" : sumber}-${bulan ? "perbulan" : "semua-periode"}.docx`;

const tanggal = (d: Date | string) => new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
const stamp = (iso: string) =>
  new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
export const bulanLabel = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y!, (m ?? 1) - 1, 1).toLocaleDateString("id-ID", { month: "long", year: "numeric" });
};

export type PenghasilanInput = {
  sales: Sale[];
  sumber: LaporanSumber;
  /** "2026-11", atau kosong untuk semua periode */
  bulan: string;
  ownerId: string;
  usaha: string;
  penyetuju: { nama: string; jabatan: string };
  now: Date;
};

/** Transaksi yang masuk laporan: sesuai sumber dan bulan, urut tanggal bayar (lama ke baru). */
export const laporanRows = (sales: Sale[], sumber: LaporanSumber, bulan: string) =>
  sales
    .filter((s) => sumber === "semua" || s.kind === sumber)
    .filter((s) => !bulan || monthOf(s.paidAt) === bulan)
    .sort((a, b) => a.paidAt.localeCompare(b.paidAt));

const rekap = (rows: Sale[]) => {
  const s = summarize(rows);
  return { transaksi: num(s.count), omzet: num(s.omzet), komisi: num(s.komisi), bersih: num(s.bersih) };
};

export function penghasilanContext(i: PenghasilanInput): Record<string, unknown> {
  const rows = laporanRows(i.sales, i.sumber, i.bulan);
  const total = summarize(rows);
  const kinds: SaleKind[] = i.sumber === "semua" ? ["workshop", "produk"] : [i.sumber];

  const months = [...new Set(rows.map((r) => monthOf(r.paidAt)))].sort();
  const perBulan = months.map((m) => ({ bulan: bulanLabel(m), ...rekap(rows.filter((r) => monthOf(r.paidAt) === m)) }));
  // komisi dibulatkan per bulan, jadi jumlahnya bisa berbeda beberapa rupiah dari total
  const selisih = total.komisi - months.reduce((n, m) => n + summarize(rows.filter((r) => monthOf(r.paidAt) === m)).komisi, 0);

  const items = new Map<string, { kind: SaleKind; title: string; unit: string; n: number; qty: number; omzet: number }>();
  for (const r of rows) {
    const k = `${r.kind}|${r.title}`;
    const it = items.get(k) ?? { kind: r.kind, title: r.title, unit: r.unit, n: 0, qty: 0, omzet: 0 };
    it.n += 1;
    it.qty += r.qty;
    it.omzet += r.amount;
    items.set(k, it);
  }

  const periode = i.bulan
    ? bulanLabel(i.bulan)
    : rows.length
      ? `Seluruh periode, ${tanggal(rows[0]!.paidAt)} sampai ${tanggal(rows[rows.length - 1]!.paidAt)}`
      : "Seluruh periode, belum ada transaksi";

  return {
    nomor_laporan: `LPH-${i.ownerId.replace(/[^a-z0-9]/gi, "").slice(0, 8).toUpperCase()}-${i.bulan ? i.bulan.replace("-", "") : "SEMUA"}-${i.sumber.toUpperCase()}`,
    tanggal_laporan: tanggal(i.now),
    usaha_nama: i.usaha,
    periode_label: periode,
    sumber_label: i.sumber === "semua" ? "Workshop dan produk" : SALE_KIND_LABEL[i.sumber],
    persen_komisi: `${Math.round(UMKM_COMMISSION_RATE * 100)}%`,

    total_omzet: num(total.omzet),
    jumlah_transaksi: num(total.count),
    total_komisi: num(total.komisi),
    total_bersih: num(total.bersih),

    per_sumber: kinds.map((k) => ({ sumber: SALE_KIND_LABEL[k], ...rekap(rows.filter((r) => r.kind === k)) })),
    per_bulan: perBulan,
    catatan_pembulatan: selisih
      ? `Komisi dibulatkan per bulan; jumlah komisi per bulan berbeda Rp${num(Math.abs(selisih))} dari total karena pembulatan.`
      : "",
    per_item: [...items.values()]
      .sort((a, b) => b.omzet - a.omzet)
      .map((it) => ({
        item_sumber: SALE_KIND_LABEL[it.kind],
        item_nama: it.title,
        item_transaksi: num(it.n),
        item_jumlah: `${num(it.qty)} ${it.unit}`,
        item_omzet: num(it.omzet),
      })),
    rincian: rows.map((r, n) => ({
      no: String(n + 1),
      tgl: stamp(r.paidAt),
      kode: r.ref,
      sumber: SALE_KIND_LABEL[r.kind],
      item: r.title,
      pembeli: r.buyer,
      jumlah: `${num(r.qty)} ${r.unit}`,
      omzet: num(r.amount),
    })),
    catatan_kosong: rows.length ? "" : "Tidak ada transaksi pada sumber dan periode ini.",
    catatan_demo: "Data demo: transaksi tersimpan di browser ini dan pembayaran adalah simulasi, tidak ada uang yang bergerak.",

    ttd_penyiap_nama: "Sistem Kainara",
    ttd_setuju_nama: i.penyetuju.nama,
    ttd_setuju_jabatan: i.penyetuju.jabatan,
  };
}
