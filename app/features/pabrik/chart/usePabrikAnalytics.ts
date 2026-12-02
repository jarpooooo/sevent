"use client";

import { useMemo } from "react";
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

/** Basis waktu deterministik (sama saat SSR dan klien agar tidak ada mismatch hidrasi). */
const ANCHOR_MS = Number(process.env.BUILD_TIME) || Date.UTC(2026, 10, 30, 6, 0, 0);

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
export function usePabrikAnalytics(ownerId?: string): PabrikAnalytics {
  // `ownerId` dipakai Admin untuk melihat satu pabrik; pabrik yang masuk sudah hanya membaca pesanannya sendiri
  const allOrders = useOrders();
  const allReqs = useConnectRequests();
  const allIncoming = useIncoming();
  const orders = useMemo(() => (ownerId ? allOrders.filter((o) => o.sellerId === ownerId) : allOrders), [allOrders, ownerId]);
  const connectReqs = useMemo(() => (ownerId ? allReqs.filter((r) => r.factoryId === ownerId) : allReqs), [allReqs, ownerId]);
  const incoming = useMemo(() => {
    if (!ownerId) return allIncoming;
    const ids = new Set(orders.map((o) => o.id));
    return allIncoming.filter((r) => ids.has(r.id));
  }, [allIncoming, orders, ownerId]);
  const lots = useLotList();

  return useMemo(() => {
    const lotMap = new Map(lots.map((l) => [l.slug, l]));
    const realRecords = orders.map((o) => orderToLedgerRecord(o, lotMap.get(o.slug), false));
    const realPaid = realRecords.filter((r) => r.status >= 1 && r.total > 0);
    const merged = realRecords;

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
