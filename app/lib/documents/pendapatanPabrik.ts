import { monthOf } from "../domain/commerce";
import { num } from "../format";
import { MARKETPLACE_CUT_RATE, marketplaceCut } from "../domain/pricing";
import type { PabrikLedgerRecord } from "../domain/pabrik-analytics";

/**
 * Laporan pendapatan pabrik dari buku besar penjualan Grade A-B (template laporan-pendapatan-pabrik.docx).
 * Setiap penjualan dipotong 2% untuk marketplace. Material Connect (Grade C-E) gratis, tidak masuk omzet maupun potongan, hanya dicatat di catatan.
 * Angka ditulis tanpa "Rp" karena kepala kolom template sudah menyebut "(Rp)".
 */
export const PENDAPATAN_PABRIK_TEMPLATE = "laporan-pendapatan-pabrik.docx";

const tanggal = (d: Date | string) => new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
const stamp = (iso: string) => new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
export const bulanLabel = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y!, (m ?? 1) - 1, 1).toLocaleDateString("id-ID", { month: "long", year: "numeric" });
};

const paidAt = (r: PabrikLedgerRecord) => r.paidAt ?? r.createdAt;

export type PendapatanPabrikInput = {
  /** semua baris buku besar pabrik; yang bukan Grade A-B atau belum dibayar disaring di sini */
  records: PabrikLedgerRecord[];
  /** "2026-11", atau kosong untuk semua periode */
  bulan: string;
  /** kategori lot, atau kosong untuk semua */
  kategori: string;
  ownerId: string;
  pabrik: string;
  penyetuju: { nama: string; jabatan: string };
  connect: { count: number; kg: number };
  now: Date;
};

/** Baris yang masuk laporan: sudah dibayar, bernilai, sesuai kategori dan bulan, urut tanggal bayar. */
export const pendapatanRows = (records: PabrikLedgerRecord[], bulan: string, kategori: string) =>
  records
    .filter((r) => r.status >= 1 && r.total > 0)
    .filter((r) => !kategori || r.category === kategori)
    .filter((r) => !bulan || monthOf(paidAt(r)) === bulan)
    .sort((a, b) => paidAt(a).localeCompare(paidAt(b)));

/** Potongan marketplace dihitung per kategori lalu dijumlah, supaya total laporan sama dengan jumlah barisnya. */
const potonganOf = (rows: PabrikLedgerRecord[]) => {
  const by = new Map<string, number>();
  rows.forEach((r) => by.set(r.category, (by.get(r.category) ?? 0) + r.total));
  return [...by.values()].reduce((n, v) => n + marketplaceCut(v), 0);
};

const rekap = (rows: PabrikLedgerRecord[]) => {
  const omzet = rows.reduce((n, r) => n + r.total, 0);
  const potongan = potonganOf(rows);
  return { transaksi: num(rows.length), omzet: num(omzet), komisi: num(potongan), bersih: num(omzet - potongan) };
};

export function pendapatanPabrikContext(i: PendapatanPabrikInput): Record<string, unknown> {
  const rows = pendapatanRows(i.records, i.bulan, i.kategori);
  const omzet = rows.reduce((n, r) => n + r.total, 0);
  const potongan = potonganOf(rows);

  const months = [...new Set(rows.map((r) => monthOf(paidAt(r))))].sort();
  const perBulan = months.map((m) => ({ bulan: bulanLabel(m), ...rekap(rows.filter((r) => monthOf(paidAt(r)) === m)) }));
  const selisih = potongan - months.reduce((n, m) => n + potonganOf(rows.filter((r) => monthOf(paidAt(r)) === m)), 0);

  const cats = [...new Set(rows.map((r) => r.category))].sort();
  const perKategori = cats.map((c) => ({ sumber: c, ...rekap(rows.filter((r) => r.category === c)) }));

  const lots = new Map<string, { cat: string; title: string; n: number; qty: number; unit: string; omzet: number }>();
  for (const r of rows) {
    const k = `${r.category}|${r.title}`;
    const it = lots.get(k) ?? { cat: r.category, title: r.title, n: 0, qty: 0, unit: r.unit, omzet: 0 };
    it.n += 1;
    it.qty += r.qty;
    it.omzet += r.total;
    lots.set(k, it);
  }

  const periode = i.bulan
    ? bulanLabel(i.bulan)
    : rows.length
      ? `Seluruh periode, ${tanggal(paidAt(rows[0]!))} sampai ${tanggal(paidAt(rows[rows.length - 1]!))}`
      : "Seluruh periode, belum ada transaksi";

  const notes = [
    selisih ? `Potongan marketplace dibulatkan per kategori; jumlah potongan per bulan berbeda Rp${num(Math.abs(selisih))} dari total karena pembulatan.` : "",
    i.connect.count ? `Di luar laporan ini: Material Connect ${num(i.connect.count)} permintaan (${num(i.connect.kg)} kg), gratis Rp0 dan tanpa potongan.` : "",
  ].filter(Boolean);

  return {
    nomor_laporan: `LPP-${i.ownerId.replace(/[^a-z0-9]/gi, "").slice(0, 8).toUpperCase() || "PABRIK"}-${i.bulan ? i.bulan.replace("-", "") : "SEMUA"}`,
    tanggal_laporan: tanggal(i.now),
    usaha_nama: i.pabrik,
    periode_label: periode,
    sumber_label: i.kategori || "Semua kategori",
    persen_komisi: `${Math.round(MARKETPLACE_CUT_RATE * 100)}%`,

    total_omzet: num(omzet),
    jumlah_transaksi: num(rows.length),
    total_komisi: num(potongan),
    total_bersih: num(omzet - potongan),

    per_sumber: perKategori,
    per_bulan: perBulan,
    catatan_pembulatan: notes.join(" "),
    per_item: [...lots.values()]
      .sort((a, b) => b.omzet - a.omzet)
      .map((it) => ({ item_sumber: it.cat, item_nama: it.title, item_transaksi: num(it.n), item_jumlah: `${num(it.qty)} ${it.unit}`, item_omzet: num(it.omzet) })),
    rincian: rows.map((r, n) => ({
      no: String(n + 1),
      tgl: stamp(paidAt(r)),
      kode: r.id,
      sumber: r.category,
      item: r.title,
      pembeli: r.buyerName ?? "UMKM",
      jumlah: `${num(r.qty)} ${r.unit}`,
      omzet: num(r.total),
    })),
    catatan_kosong: rows.length ? "" : "Tidak ada transaksi pada kategori dan periode ini.",
    catatan_demo: rows.some((r) => r.sample)
      ? "Data demo: sebagian baris adalah contoh bawaan dan pembayaran adalah simulasi, tidak ada uang yang bergerak."
      : "Data demo: pembayaran adalah simulasi, tidak ada uang yang bergerak.",

    ttd_penyiap_nama: "Sistem Kainara",
    ttd_setuju_nama: i.penyetuju.nama,
    ttd_setuju_jabatan: i.penyetuju.jabatan,
  };
}
