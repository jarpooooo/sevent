"use client";

import { useSyncExternalStore } from "react";

/**
 * Pesanan demo, disimpan di localStorage browser (bukan server). Tidak ada uang yang bergerak.
 * UMKM membayar ke virtual account PJP. Di produksi, PJP mengabari server lewat webhook; di demo, tombol
 * simulasi meniru webhook itu. Dana ditahan PJP sampai barang diterima. Potongan marketplace 2% diambil dari penjualan pabrik. Enam status mengikuti keputusan produk.
 */
import type { Courier, Order, OrderStatus, Pickup } from "../../../lib/domain/types";
import { CLOUD } from "../../../lib/cloud/config";
import { commitBatch, makeDataStore } from "../../../lib/cloud/store";
import { readSession } from "../../auth/session";
import { holdLot } from "../katalog/lots-cloud";

export type { Courier, Order, OrderStatus, Pickup };

export const MAX_STATUS: OrderStatus = 5;
/** Masa komplain setelah barang diterima. */
export const COMPLAINT_HOURS = 48;

/** `gratis` = pesanan lot Grade C sampai E (Rp0): tanpa pembayaran, tanpa potongan marketplace, diantar pabrik. */
export const ORDER_STEPS = (pickup: Pickup, gratis = false) => [
  { t: "Pesanan dibuat", d: gratis ? "Tanpa pembayaran, material gratis (Rp0)." : "Bayar ke virtual account." },
  { t: gratis ? "Pesanan dikonfirmasi" : "Pembayaran berhasil", d: gratis ? "Pesanan masuk ke pabrik." : "PJP mengabari bahwa pembayaran masuk." },
  { t: "Barang dipersiapkan", d: "Pabrik menyiapkan lot." },
  {
    t: pickup === "ambil" ? "Siap diambil" : "Diantar pabrik",
    d: pickup === "ambil" ? "Ambil di lokasi pabrik." : "Pabrik mengantar lot ke alamatmu, gratis.",
  },
  {
    t: "Barang diterima",
    d: "Kamu konfirmasi, masa komplain 48 jam.",
  },
  { t: "Transaksi selesai", d: gratis ? "Pesanan selesai, tidak ada potongan marketplace." : "Dana diteruskan ke pabrik, potongan marketplace 2% dicatat." },
];

const KEY = "kn-orders-v2";
const EMPTY: Order[] = [];

/** Pesanan yang tersimpan sebelum kategori diganti ke bahasa Indonesia tetap terbaca. */
const LEGACY_CATEGORY: Record<string, Order["category"]> = {
  "Cutting Offcuts": "Sisa potongan",
  "End-of-roll": "Sisa gulungan",
  "Defective Fabric": "Kain cacat",
  "Mixed Textile Scraps": "Perca campuran",
};

// Mode Firebase: UMKM membaca pesanannya (buyerId), pabrik membaca pesanan lotnya (sellerId), Admin membaca semua.
const { read, write, subscribe, local } = makeDataStore<Order>({
  local: {
    key: KEY,
    seed: EMPTY,
    migrate: (items) => items.map((o) => (o.category && LEGACY_CATEGORY[o.category] ? { ...o, category: LEGACY_CATEGORY[o.category] } : o)),
  },
  cloud: {
    collection: "orders",
    idField: "id",
    scope: (s) => (!s?.uid ? null : s.role === "admin" ? [] : s.role === "pabrik" ? [["sellerId", "==", s.uid]] : [["buyerId", "==", s.uid]]),
  },
});

export const useOrders = () => useSyncExternalStore(subscribe, read, () => EMPTY);

export function addOrder(o: Omit<Order, "id" | "status" | "createdAt">): Order {
  const now = new Date().toISOString();
  const gratis = o.price === 0;
  const order: Order = {
    ...o,
    id: `KN-${Date.now().toString(36).toUpperCase().slice(-6)}`,
    // lot gratis (Grade C sampai E) tidak punya virtual account dan langsung dikonfirmasi
    va: gratis ? undefined : `8077${Array.from({ length: 12 }, () => Math.floor(Math.random() * 10)).join("")}`,
    status: gratis ? 1 : 0,
    paidAt: gratis ? now : undefined,
    statusPengeluaran: "draf",
    createdAt: now,
  };
  if (CLOUD) {
    // pesanan dan penahan stok lot ditulis dalam satu batch; aturan Firestore menolak bila stok tidak cukup
    const buyerId = readSession()?.uid;
    const withBuyer: Order = { ...order, ...(buyerId ? { buyerId } : {}) };
    const hold = holdLot(order.slug, order.qty);
    local([withBuyer, ...read()]);
    const { id, ...rest } = withBuyer;
    commitBatch([{ col: "orders", id, data: rest as Record<string, unknown> }, ...(hold ? [hold] : [])]);
    return withBuyer;
  }
  write([order, ...read()]);
  return order;
}

/** Simulasi webhook PJP: pembayaran ke virtual account diterima, status naik ke Pembayaran berhasil. */
export function confirmPayment(id: string) {
  write(
    read().map((o) =>
      o.id === id && o.status === 0 ? { ...o, status: 1 as OrderStatus, paidAt: new Date().toISOString() } : o,
    ),
  );
}

/** Jumlah yang sudah dipesan (dicadangkan) untuk satu lot, dari semua pesanan di browser ini. */
export const reservedOf = (orders: Order[], slug: string) =>
  orders.filter((o) => o.slug === slug).reduce((n, o) => n + o.qty, 0);

/** Stok tersedia = stok lot dikurangi pesanan. Stok fisik di gudang baru berkurang saat barang keluar. */
export function useAvailable(lot: { slug: string; stock: number; held?: number }) {
  const orders = useOrders();
  return Math.max(0, lot.stock - (CLOUD ? (lot.held ?? 0) : reservedOf(orders, lot.slug)));
}

export const useOrder = (id: string | null) => useOrders().find((o) => o.id === id);

/** Ubah sebagian isi pesanan (data dokumen, status pengeluaran). Tidak mengubah status 6 tahap. */
export function patchOrder(id: string, patch: Partial<Order>) {
  write(read().map((o) => (o.id === id ? { ...o, ...patch } : o)));
}

/** Barang diterima selalu dikonfirmasi UMKM sendiri, baik ambil sendiri maupun diantar pabrik. */
export const receiverOf = (): "umkm" => "umkm";

export function advanceOrder(id: string) {
  write(
    read().map((o) => {
      if (o.id !== id || o.status >= MAX_STATUS) return o;
      const next = (o.status + 1) as OrderStatus;
      // 3 -> 4 adalah konfirmasi penerimaan; catat siapa yang mengonfirmasi
      return next === 4 ? { ...o, status: next, receivedBy: receiverOf(), receivedAt: new Date().toISOString() } : { ...o, status: next };
    }),
  );
}

export function clearOrders() {
  write([]);
}
