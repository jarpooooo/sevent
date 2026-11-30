"use client";

import { useMemo } from "react";
import { CLOUD } from "../../../lib/cloud/config";
import { useLotList } from "../../umkm/katalog/lots-cloud";
import {
  buildDailyHistogram,
  buildWeeklyHistogram,
  orderToLedgerRecord,
  type HistogramSeries,
  type PabrikLedgerRecord,
} from "../../../lib/domain/pabrik-analytics";
import { useConnectRequests } from "../../umkm/connect/requests";
import { useIncoming } from "../incoming";
import { useOrders } from "../../umkm/pesanan/orders";

const DAY_MS = 86_400_000;
/** Basis waktu deterministik (sama saat SSR dan klien agar tidak ada mismatch hidrasi). */
const ANCHOR_MS = Number(process.env.BUILD_TIME) || Date.UTC(2026, 10, 30, 6, 0, 0);

const daysAgo = (days: number, hourOffset = 0) =>
  new Date(ANCHOR_MS - days * DAY_MS - hourOffset * 3_600_000).toISOString();

/**
 * Contoh buku besar demo khusus Grade A & B (kena potongan marketplace 2%).
 * Perca gratis (Grade C, D, E) tidak pernah masuk buku besar omzet dan potongan marketplace.
 * Saat backend aktif, cukup ganti array ini dengan hasil fetch(`/api/pabrik/ledger`) atau query Firestore.
 */
const SEED_LEDGER: PabrikLedgerRecord[] = [
  // 7 hari terakhir (tampil di grafik 7 hari Pendapatan pabrik & minggu terakhir Lot saya)
  { id: "KN-0220", slug: "offcut-denim-polos", title: "Offcut denim polos", category: "Sisa potongan", grade: "B", qty: 45, unit: "kg", unitPrice: 4000, total: 180000, status: 2, createdAt: daysAgo(0, 2), paidAt: daysAgo(0, 2), buyerName: "Sari Jahit Rumahan", sample: true },
  { id: "KN-0219", slug: "sisa-gulungan-polyester", title: "Sisa gulungan polyester", category: "Sisa gulungan", grade: "A", qty: 20, unit: "kg", unitPrice: 9000, total: 180000, status: 3, createdAt: daysAgo(0, 4), paidAt: daysAgo(0, 4), buyerName: "Tas Jogja Kreasi", sample: true },
  { id: "KN-0218", slug: "sisa-potongan-kaos-polos-non-branded", title: "Sisa potongan kaos polos non-branded", category: "Sisa potongan", grade: "B", qty: 25, unit: "kg", unitPrice: 12000, total: 300000, status: 4, createdAt: daysAgo(1, 1), paidAt: daysAgo(1, 1), buyerName: "Kriya B", sample: true },
  { id: "KN-0217", slug: "sisa-gulungan-rayon", title: "Sisa gulungan rayon", category: "Sisa gulungan", grade: "A", qty: 30, unit: "kg", unitPrice: 6500, total: 195000, status: 5, createdAt: daysAgo(1, 5), paidAt: daysAgo(1, 5), buyerName: "Studio Jahit A", sample: true },
  { id: "KN-0216", slug: "sisa-potongan-chino-non-branded", title: "Sisa potongan chino non-branded", category: "Sisa potongan", grade: "B", qty: 15, unit: "kg", unitPrice: 18000, total: 270000, status: 5, createdAt: daysAgo(2, 2), paidAt: daysAgo(2, 2), buyerName: "Konveksi Mandiri", sample: true },
  { id: "KN-0215", slug: "perca-kemeja-flanel-polos", title: "Perca kemeja flanel polos", category: "Kain cacat", grade: "B", qty: 12, unit: "kg", unitPrice: 15000, total: 180000, status: 5, createdAt: daysAgo(2, 6), paidAt: daysAgo(2, 6), buyerName: "Sari Jahit Rumahan", sample: true },
  { id: "KN-0214", slug: "offcut-katun-twill", title: "Offcut katun twill", category: "Sisa potongan", grade: "B", qty: 20, unit: "kg", unitPrice: 10000, total: 200000, status: 5, createdAt: daysAgo(3, 3), paidAt: daysAgo(3, 3), buyerName: "Tas Jogja Kreasi", sample: true },
  { id: "KN-0213", slug: "sisa-gulungan-polyester", title: "Sisa gulungan polyester", category: "Sisa gulungan", grade: "A", qty: 35, unit: "kg", unitPrice: 9000, total: 315000, status: 5, createdAt: daysAgo(4, 2), paidAt: daysAgo(4, 2), buyerName: "Kriya B", sample: true },
  { id: "KN-0212", slug: "perca-katun-polos", title: "Perca katun polos", category: "Sisa potongan", grade: "B", qty: 25, unit: "kg", unitPrice: 7000, total: 175000, status: 5, createdAt: daysAgo(5, 1), paidAt: daysAgo(5, 1), buyerName: "Rumah Perca", sample: true },
  { id: "KN-0211", slug: "offcut-denim-polos", title: "Offcut denim polos", category: "Kain cacat", grade: "B", qty: 40, unit: "kg", unitPrice: 4000, total: 160000, status: 5, createdAt: daysAgo(6, 2), paidAt: daysAgo(6, 2), buyerName: "Studio Jahit A", sample: true },
  { id: "KN-0210", slug: "sisa-gulungan-rayon", title: "Sisa gulungan rayon", category: "Sisa gulungan", grade: "A", qty: 20, unit: "kg", unitPrice: 6500, total: 130000, status: 5, createdAt: daysAgo(6, 5), paidAt: daysAgo(6, 5), buyerName: "Konveksi Mandiri", sample: true },

  // Minggu-minggu sebelumnya (M1..M7, untuk grafik 8 minggu Lot saya)
  { id: "KN-0196", slug: "sisa-potongan-chino-non-branded", title: "Sisa potongan chino non-branded", category: "Sisa potongan", grade: "B", qty: 30, unit: "kg", unitPrice: 18000, total: 540000, status: 5, createdAt: daysAgo(10), paidAt: daysAgo(10), sample: true },
  { id: "KN-0195", slug: "sisa-gulungan-polyester", title: "Sisa gulungan polyester", category: "Sisa gulungan", grade: "A", qty: 50, unit: "kg", unitPrice: 9000, total: 450000, status: 5, createdAt: daysAgo(11), paidAt: daysAgo(11), sample: true },
  { id: "KN-0194", slug: "offcut-denim-polos", title: "Offcut denim polos", category: "Sisa potongan", grade: "B", qty: 90, unit: "kg", unitPrice: 4000, total: 360000, status: 5, createdAt: daysAgo(12), paidAt: daysAgo(12), sample: true },
  { id: "KN-0189", slug: "sisa-potongan-kaos-polos-non-branded", title: "Sisa potongan kaos polos non-branded", category: "Sisa potongan", grade: "B", qty: 40, unit: "kg", unitPrice: 12000, total: 480000, status: 5, createdAt: daysAgo(17), paidAt: daysAgo(17), sample: true },
  { id: "KN-0188", slug: "sisa-gulungan-rayon", title: "Sisa gulungan rayon", category: "Sisa gulungan", grade: "A", qty: 60, unit: "kg", unitPrice: 6500, total: 390000, status: 5, createdAt: daysAgo(18), paidAt: daysAgo(18), sample: true },
  { id: "KN-0187", slug: "perca-kemeja-flanel-polos", title: "Perca kemeja flanel polos", category: "Kain cacat", grade: "B", qty: 20, unit: "kg", unitPrice: 15000, total: 300000, status: 5, createdAt: daysAgo(19), paidAt: daysAgo(19), sample: true },
  { id: "KN-0180", slug: "offcut-katun-twill", title: "Offcut katun twill", category: "Sisa potongan", grade: "B", qty: 45, unit: "kg", unitPrice: 10000, total: 450000, status: 5, createdAt: daysAgo(24), paidAt: daysAgo(24), sample: true },
  { id: "KN-0179", slug: "sisa-gulungan-polyester", title: "Sisa gulungan polyester", category: "Sisa gulungan", grade: "A", qty: 40, unit: "kg", unitPrice: 9000, total: 360000, status: 5, createdAt: daysAgo(26), paidAt: daysAgo(26), sample: true },
  { id: "KN-0173", slug: "sisa-potongan-chino-non-branded", title: "Sisa potongan chino non-branded", category: "Sisa potongan", grade: "B", qty: 25, unit: "kg", unitPrice: 18000, total: 450000, status: 5, createdAt: daysAgo(31), paidAt: daysAgo(31), sample: true },
  { id: "KN-0172", slug: "perca-katun-polos", title: "Perca katun polos", category: "Sisa potongan", grade: "B", qty: 50, unit: "kg", unitPrice: 7000, total: 350000, status: 5, createdAt: daysAgo(33), paidAt: daysAgo(33), sample: true },
  { id: "KN-0166", slug: "sisa-gulungan-rayon", title: "Sisa gulungan rayon", category: "Sisa gulungan", grade: "A", qty: 55, unit: "kg", unitPrice: 6500, total: 357500, status: 5, createdAt: daysAgo(38), paidAt: daysAgo(38), sample: true },
  { id: "KN-0165", slug: "offcut-denim-polos", title: "Offcut denim polos", category: "Kain cacat", grade: "B", qty: 75, unit: "kg", unitPrice: 4000, total: 300000, status: 5, createdAt: daysAgo(40), paidAt: daysAgo(40), sample: true },
  { id: "KN-0158", slug: "sisa-potongan-kaos-polos-non-branded", title: "Sisa potongan kaos polos non-branded", category: "Sisa potongan", grade: "B", qty: 35, unit: "kg", unitPrice: 12000, total: 420000, status: 5, createdAt: daysAgo(46), paidAt: daysAgo(46), sample: true },
  { id: "KN-0151", slug: "sisa-gulungan-polyester", title: "Sisa gulungan polyester", category: "Sisa gulungan", grade: "A", qty: 40, unit: "kg", unitPrice: 9000, total: 360000, status: 5, createdAt: daysAgo(52), paidAt: daysAgo(52), sample: true },
];

export type PabrikAnalytics = {
  weekly: HistogramSeries;
  daily: HistogramSeries;
  /** Semua baris buku besar (nyata + contoh demo), untuk laporan keuangan */
  records: PabrikLedgerRecord[];
  /** Pesanan berbayar nyata (dari localStorage / backend nanti) */
  realPaidCount: number;
  /** Rincian pesanan dalam jendela 7 hari untuk tabel Pendapatan pabrik */
  dailyRecords: PabrikLedgerRecord[];
  /** Penyaluran Perca gratis (Grade C, D, E): Rp0, tanpa potongan marketplace */
  connectKg: number;
  connectCount: number;
  /** Pesanan Perca gratis (Grade C sampai E), sumbernya sama dengan tabel Pesanan masuk: nyata di browser ini ditambah contoh */
  connectRows: { id: string; qty: number; status: number; buyer: string }[];
};

/**
 * Adapter analitik pabrik.
 * Menggabungkan transaksi pesanan nyata (status >= 1, Grade A–B) dengan contoh demo agar grafik langsung
 * bereaksi saat pesanan dibuat & dibayar di browser. Siap diganti sumber data API/Firestore tanpa mengubah UI.
 */
export function usePabrikAnalytics(): PabrikAnalytics {
  const orders = useOrders();
  const connectReqs = useConnectRequests();
  const incoming = useIncoming();
  const lots = useLotList();

  return useMemo(() => {
    const lotMap = new Map(lots.map((l) => [l.slug, l]));
    const realRecords = orders.map((o) => orderToLedgerRecord(o, lotMap.get(o.slug), false));
    const realPaid = realRecords.filter((r) => r.status >= 1 && r.total > 0);
    const seen = new Set(realRecords.map((r) => r.id));
    // mode Firebase: hanya transaksi nyata, tanpa buku besar contoh
    const merged = [...realRecords, ...(CLOUD ? [] : SEED_LEDGER).filter((s) => !seen.has(s.id))];

    const now = realPaid.length > 0 ? Math.max(ANCHOR_MS, ...realPaid.map((r) => new Date(r.paidAt ?? r.createdAt).getTime())) : ANCHOR_MS;
    const weekly = buildWeeklyHistogram(merged, now, 8);
    const daily = buildDailyHistogram(merged, now, 7);

    const dailyIds = new Set(daily.buckets.flatMap((b) => b.tiles.map((t) => t.id)));
    const dailyRecords = merged
      .filter((r) => dailyIds.has(r.id))
      .sort((a, b) => (b.paidAt ?? b.createdAt).localeCompare(a.paidAt ?? a.createdAt));

    // Perca gratis: pesanan gratis dari Pesanan masuk (nyata dan contoh) ditambah permintaan lama
    const connectRows = incoming.filter((r) => r.gratis).map((r) => ({ id: r.id, qty: r.qty, status: r.status as number, buyer: r.buyer }));
    const connectKg = connectReqs.reduce((n, r) => n + r.qty, 0) + connectRows.reduce((n, r) => n + r.qty, 0);

    return {
      weekly,
      daily,
      records: merged,
      realPaidCount: realPaid.length,
      dailyRecords,
      connectKg,
      connectCount: connectReqs.length + connectRows.length,
      connectRows,
    };
  }, [orders, connectReqs, incoming, lots]);
}
