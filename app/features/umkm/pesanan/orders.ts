"use client";

import { useSyncExternalStore } from "react";

/**
 * Pesanan lot UMKM ke pabrik, disimpan di Firestore (koleksi `orders`). UMKM membayar lewat Midtrans; server menandai lunas
 * setelah Midtrans mengonfirmasi (Edge Function `midtrans`). Potongan marketplace 2% diambil dari penjualan pabrik.
 * Enam status mengikuti keputusan produk.
 */
import type { Courier, Order, OrderStatus, Pickup } from "../../../lib/domain/types";
import { commitBatch, makeDataStore } from "../../../lib/cloud/store";
import { readSession } from "../../auth/session";
import { holdLot, releaseHold } from "../katalog/lots-cloud";
import { notify } from "../../notif/store";
import { rupiah } from "../../../lib/format";

export type { Courier, Order, OrderStatus, Pickup };

export const MAX_STATUS: OrderStatus = 5;
/** Batas bayar pesanan lot berbayar. */
export const LOT_PAY_HOURS = 24;
/** Masa komplain setelah barang diterima. */
export const COMPLAINT_HOURS = 48;

/** `gratis` = pesanan lot Grade C sampai E (Rp0): tanpa pembayaran, tanpa potongan marketplace, diantar pabrik. */
export const ORDER_STEPS = (pickup: Pickup, gratis = false) => [
  { t: "Pesanan dibuat", d: gratis ? "Tanpa pembayaran, material gratis (Rp0)." : "Bayar ke virtual account." },
  { t: gratis ? "Pesanan dikonfirmasi" : "Pembayaran berhasil", d: gratis ? "Pesanan masuk ke pabrik." : "Midtrans mengabari bahwa pembayaran masuk." },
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

const EMPTY: Order[] = [];

// Mode Firebase: UMKM membaca pesanannya (buyerId), pabrik membaca pesanan lotnya (sellerId), Admin membaca semua.
const { read, write, subscribe, local } = makeDataStore<Order>({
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
    status: gratis ? 1 : 0,
    paidAt: gratis ? now : undefined,
    expiresMs: gratis ? undefined : Date.now() + LOT_PAY_HOURS * 3600_000,
    // lot hanya bisa dipesan setelah EXIM meloloskannya, jadi pesanan tidak menunggu pemeriksaan EXIM lagi
    statusPengeluaran: "terpenuhi",
    createdAt: now,
  };
  // pesanan dan penahan stok lot ditulis dalam satu batch; aturan Firestore menolak bila stok tidak cukup
  const buyerId = readSession()?.uid;
  const withBuyer: Order = { ...order, ...(buyerId ? { buyerId } : {}) };
  const hold = holdLot(order.slug, order.qty);
  local([withBuyer, ...read()]);
  const { id, ...rest } = withBuyer;
  commitBatch([{ col: "orders", id, data: rest as Record<string, unknown> }, ...(hold ? [hold] : [])]);
  kabari(withBuyer);
  return withBuyer;
}

/** Pesanan lot yang dibatalkan sebelum dibayar. Status numerik tetap 0, jadi semua hitungan "sudah dibayar" tidak berubah. */
export const isCancelled = (o: Pick<Order, "cancelledAt">) => !!o.cancelledAt;
/** Pesanan lot yang masih menunggu bayar dan belum dibatalkan. */
export const isOpenOrder = (o: Pick<Order, "status" | "cancelledAt">) => o.status === 0 && !o.cancelledAt;

/**
 * Batalkan pesanan lot yang belum dibayar (oleh UMKM pembeli, pabrik penjual, atau otomatis saat lewat batas).
 * Pesanan dan pengembalian stok lot ditulis dalam satu batch.
 */
export async function cancelLotOrder(id: string, by: "umkm" | "pabrik" | "otomatis"): Promise<{ ok: boolean; error?: string }> {
  const o = read().find((x) => x.id === id);
  if (!o) return { ok: false, error: "Pesanan tidak ditemukan." };
  if (!isOpenOrder(o)) return { ok: false, error: "Hanya pesanan yang belum dibayar yang bisa dibatalkan." };
  const hold = await releaseHold(o.slug, o.qty);
  if (!hold) return { ok: false, error: "Lot tidak ditemukan, coba lagi nanti." };
  const cancelled: Order = { ...o, cancelledAt: new Date().toISOString(), cancelledBy: by };
  local(read().map((x) => (x.id === id ? cancelled : x)));
  const { id: _omit, ...rest } = cancelled;
  void _omit;
  commitBatch([{ col: "orders", id, data: rest as Record<string, unknown> }, hold]);
  if (by === "pabrik") notify(umkmOf(o), `Pesanan ${o.id} dibatalkan`, `Pabrik membatalkan pesanan ${o.title}. Stok dikembalikan dan tidak ada yang perlu dibayar.`, `/pesanan-saya/detail?id=${o.id}`);
  else if (by === "umkm") notify(pabrikOf(o), `Pesanan ${o.id} dibatalkan`, `${o.buyer?.business || o.buyer?.person || "UMKM"} membatalkan pesanan ${o.title}. Stok kembali tersedia.`, `/pesanan-masuk/detail?id=${o.id}`);
  else notify(umkmOf(o), `Pesanan ${o.id} dibatalkan otomatis`, `Pembayaran ${o.title} tidak masuk dalam ${LOT_PAY_HOURS} jam, jadi pesanan dibatalkan.`, `/pesanan-saya/detail?id=${o.id}`);
  return { ok: true };
}

/** Pesanan lot yang masih menunggu bayar untuk satu lot (dari daftar yang sudah dimuat). */
export const openOrdersOfLot = (slug: string) => read().filter((o) => o.slug === slug && isOpenOrder(o));

/** Batalkan otomatis pesanan lot yang lewat batas bayar. Dipanggil dari halaman yang sudah memuat pesanan, tanpa baca tambahan. */
export async function expireLotOrders(): Promise<number> {
  const s = readSession();
  if (!s?.uid || (s.role !== "umkm" && s.role !== "pabrik")) return 0;
  const due = read().filter((o) => isOpenOrder(o) && o.expiresMs && o.expiresMs < Date.now());
  for (const o of due) await cancelLotOrder(o.id, "otomatis");
  return due.length;
}

/** Kunci akun pabrik dan UMKM pada sebuah pesanan. */
const pabrikOf = (o: Order) => o.sellerId ?? "";
const umkmOf = (o: Order) => o.buyerId ?? "";

/** Pesanan baru: kabari pabrik penjual. Lot gratis langsung dikonfirmasi, lot berbayar menunggu pembayaran. */
function kabari(o: Order) {
  const gratis = o.price === 0;
  notify(pabrikOf(o), "Pesanan baru masuk", `${o.buyer?.business || o.buyer?.person || "UMKM"} memesan ${o.qty} ${o.unit} ${o.title}${gratis ? " (gratis)" : `, ${rupiah(o.qty * o.price)}, menunggu pembayaran`}.`, `/pesanan-masuk/detail?id=${o.id}`);
}

/** Stok tersedia = stok lot dikurangi jumlah yang ditahan pesanan aktif (`held`). Tidak membaca daftar pesanan. */
export function useAvailable(lot: { slug: string; stock: number; held?: number }) {
  return Math.max(0, lot.stock - (lot.held ?? 0));
}

export const useOrder = (id: string | null) => useOrders().find((o) => o.id === id);

/** Ubah sebagian isi pesanan (data dokumen, status pengeluaran). Tidak mengubah status 6 tahap. */
export function patchOrder(id: string, patch: Partial<Order>) {
  write(read().map((o) => (o.id === id ? { ...o, ...patch } : o)));
}

/** Barang diterima selalu dikonfirmasi UMKM sendiri, baik ambil sendiri maupun diantar pabrik. */
export const receiverOf = (): "umkm" => "umkm";

export function advanceOrder(id: string) {
  const o = read().find((x) => x.id === id);
  if (o && o.status < MAX_STATUS) {
    const next = (o.status + 1) as OrderStatus;
    const langkah = ORDER_STEPS(o.pickup, o.price === 0)[next]?.t ?? "";
    // pabrik memajukan tahap, UMKM mengonfirmasi penerimaan: kabari pihak lainnya
    if (readSession()?.role === "pabrik") notify(umkmOf(o), `Pesanan ${o.id}: ${langkah}`, `${o.title} sekarang di tahap ${langkah}.`, `/pesanan-saya/detail?id=${o.id}`);
    else notify(pabrikOf(o), `Pesanan ${o.id}: ${langkah}`, `${o.buyer?.business || o.buyer?.person || "UMKM"}: ${o.title} sekarang di tahap ${langkah}.`, `/pesanan-masuk/detail?id=${o.id}`);
  }
  write(
    read().map((o) => {
      if (o.id !== id || o.status >= MAX_STATUS) return o;
      const next = (o.status + 1) as OrderStatus;
      // 3 -> 4 adalah konfirmasi penerimaan; catat siapa yang mengonfirmasi
      return next === 4 ? { ...o, status: next, receivedBy: receiverOf(), receivedAt: new Date().toISOString() } : { ...o, status: next };
    }),
  );
}
