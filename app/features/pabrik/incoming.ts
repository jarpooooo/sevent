"use client";

import { useEffect, useMemo } from "react";
import { CLOUD } from "../../lib/cloud/config";
import { useLotList } from "../umkm/katalog/lots-cloud";
import type { Grade, PengeluaranStatus } from "../../lib/domain/types";
import { useProfil } from "../akun/profil";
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
  /** true = berasal dari checkout di browser ini, status bisa dimajukan pabrik */
  live: boolean;
  /** status pengeluaran barang (Compliance Lock); hanya untuk pesanan live */
  lock?: PengeluaranStatus;
};

const SEED: Incoming[] = [
  {
    id: "KN-0192",
    buyer: "Sari Jahit, Bantul",
    lot: "Offcut denim polos",
    unit: "kg",
    qty: 25,
    total: 100000,
    grade: "B",
    gratis: false,
    pickup: "ambil",
    status: 3,
    live: false,
  },
  {
    id: "KN-0187",
    buyer: "Kriya B, Sleman",
    lot: "Offcut denim polos",
    unit: "kg",
    qty: 100,
    total: 1000000,
    grade: "B",
    gratis: false,
    pickup: "kirim",
    status: 5,
    live: false,
  },
  // contoh pesanan gratis (Perca gratis, Grade C sampai E)
  { id: "KN-0231", buyer: "Rumah Perca, Kulon Progo", lot: "Perca rayon polos", unit: "kg", qty: 50, total: 0, grade: "C", gratis: true, pickup: "kirim", status: 3, live: false },
  { id: "KN-0226", buyer: "Kriya B, Sleman", lot: "Perca poliester warna", unit: "kg", qty: 30, total: 0, grade: "D", gratis: true, pickup: "ambil", status: 5, live: false },
  { id: "KN-0221", buyer: "Batik Gunungkidul", lot: "Serpihan perca mikro dan majun", unit: "kg", qty: 40, total: 0, grade: "E", gratis: true, pickup: "kirim", status: 4, live: false },
];

const fromOrder = (o: Order, lots: { slug: string; grade: Grade }[]): Incoming => ({
  id: o.id,
  slug: o.slug,
  buyer: o.buyer ? (o.buyer.business || o.buyer.person) : "Sari Jahit, Bantul",
  lot: o.title,
  unit: o.unit,
  qty: o.qty,
  total: o.qty * o.price,
  grade: o.grade ?? lots.find((l) => l.slug === o.slug)?.grade ?? "B",
  gratis: o.price === 0,
  pickup: o.pickup,
  status: o.status,
  live: true,
  lock: o.statusPengeluaran ?? "draf",
});

export function useIncoming(): Incoming[] {
  const orders = useOrders();
  const lots = useLotList();
  const profil = useProfil("pabrik");
  // mode Firebase: pabrik menyalin profilnya ke tiap pesanannya (sekali), supaya UMKM dan Admin bisa membuat dokumen
  // tanpa membaca profil pabrik. Berkas bukti usaha tidak ikut disalin.
  useEffect(() => {
    const uid = readSession()?.uid;
    if (!CLOUD || !profil || !uid) return;
    const { docs, ...tanpaBerkas } = profil;
    void docs;
    orders.filter((o) => o.sellerId === uid && !o.sellerProfil).forEach((o) => patchOrder(o.id, { sellerProfil: { ...tanpaBerkas, docs: [] } }));
  }, [orders, profil]);
  // mode Firebase: hanya pesanan nyata, tanpa dua baris contoh
  return useMemo(() => [...orders.map((o) => fromOrder(o, lots)), ...(CLOUD ? [] : SEED)], [orders, lots]);
}

export const STATUS_LABEL = (s: Incoming["status"], pickup: Incoming["pickup"], gratis = false) =>
  [
    "Pesanan dibuat",
    gratis ? "Pesanan dikonfirmasi" : "Pembayaran berhasil",
    "Barang dipersiapkan",
    pickup === "ambil" ? "Siap diambil" : "Dikirim",
    "Barang diterima",
    "Transaksi selesai",
  ][s];
