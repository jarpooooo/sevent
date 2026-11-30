"use client";

import { useSyncExternalStore } from "react";

/**
 * Pesanan demo, disimpan di localStorage browser (bukan server). Tidak ada uang yang bergerak.
 * UMKM membayar ke virtual account PJP. Di produksi, PJP mengabari server lewat webhook; di demo, tombol
 * simulasi meniru webhook itu. Dana ditahan PJP sampai barang diterima. Potongan marketplace 2% diambil dari penjualan pabrik. Enam status mengikuti keputusan produk.
 */
import type { Courier, Order, OrderStatus, Pickup } from "../../../lib/domain/types";
import { makeStore } from "../../../lib/local-store";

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

const { read, write, subscribe } = makeStore<Order>(KEY, EMPTY);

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
export function useAvailable(slug: string, stock: number) {
  return Math.max(0, stock - reservedOf(useOrders(), slug));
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
