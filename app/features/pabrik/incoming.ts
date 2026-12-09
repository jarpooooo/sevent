"use client";

import { useEffect, useMemo } from "react";
import { useLotList } from "../umkm/katalog/lots-cloud";
import type { Grade, PengeluaranStatus } from "../../lib/domain/types";
import { lockOf } from "../../lib/domain/lock";
import { useProfil } from "../akun/profil";
import { useSellerSnapshot } from "./lotdoc";
import { readSession } from "../auth/session";
import { type Order, patchOrder, useOrders } from "../umkm/pesanan/orders";

/**
 * Pesanan yang masuk ke pabrik (demo). Terdiri dari pesanan yang kamu buat sebagai UMKM di browser
 * ini (nyata untuk demo) dan dua baris contoh. Potongan marketplace 2% dihitung dari nilai barang, ditanggung pabrik.
 */
export type Incoming = {
  id: string;
  slug?: string;
  buyer: string;
  lot: string;
  unit: "kg" | "pcs";
  qty: number;
  total: number;
  /** grade lot; Grade C sampai E = Perca gratis (Rp0, tanpa potongan marketplace) */
  grade: Grade;
  /** true = pesanan gratis (Grade C sampai E) */
  gratis: boolean;
  pickup: "ambil" | "kirim";
  status: Order["status"];
  createdAt: string;
  /** true = dibatalkan sebelum dibayar (status tetap 0) */
  batal: boolean;
  /** true = berasal dari checkout di browser ini, status bisa dimajukan pabrik */
  live: boolean;
  /** status pengeluaran barang (Compliance Lock); hanya untuk pesanan live */
  lock?: PengeluaranStatus;
};

const fromOrder = (o: Order, lots: { slug: string; grade: Grade }[]): Incoming => ({
  id: o.id,
  slug: o.slug,
  buyer: o.buyer ? (o.buyer.business || o.buyer.person) : "UMKM",
  lot: o.title,
  unit: o.unit,
  qty: o.qty,
  total: o.qty * o.price,
  grade: o.grade ?? lots.find((l) => l.slug === o.slug)?.grade ?? "B",
  gratis: o.price === 0,
  pickup: o.pickup,
  status: o.status,
  createdAt: o.createdAt,
  batal: !!o.cancelledAt,
  live: true,
  lock: lockOf(o),
});

export function useIncoming(): Incoming[] {
  const orders = useOrders();
  const lots = useLotList();
  const profil = useProfil("pabrik");
  useSellerSnapshot(profil ?? null);
  // pabrik menyalin profilnya ke tiap pesanannya (sekali), supaya UMKM dan Admin bisa membuat dokumen
  // tanpa membaca profil pabrik. Berkas bukti usaha tidak ikut disalin.
  useEffect(() => {
    const uid = readSession()?.uid;
    if (!profil || !uid) return;
    const { docs, ...tanpaBerkas } = profil;
    void docs;
    orders.filter((o) => o.sellerId === uid && !o.sellerProfil).forEach((o) => patchOrder(o.id, { sellerProfil: { ...tanpaBerkas, docs: [] } }));
  }, [orders, profil]);
  return useMemo(() => orders.map((o) => fromOrder(o, lots)), [orders, lots]);
}

export const STATUS_LABEL = (s: Incoming["status"], pickup: Incoming["pickup"], gratis = false, batal = false) =>
  batal ? "Dibatalkan" : [
    "Pesanan dibuat",
    gratis ? "Pesanan dikonfirmasi" : "Pembayaran berhasil",
    "Barang dipersiapkan",
    pickup === "ambil" ? "Siap diambil" : "Dikirim",
    "Barang diterima",
    "Transaksi selesai",
  ][s];
