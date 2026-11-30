"use client";

import { useSyncExternalStore } from "react";
import { useMemo } from "react";
import { CLOUD } from "../../lib/cloud/config";
import { makeStore } from "../../lib/local-store";
import { isMaterialConnect } from "../../lib/domain/types";
import { rupiah } from "../../lib/format";
import { useMyLots } from "../umkm/katalog/lots-cloud";

/**
 * Lot milik pabrik (demo, di localStorage browser). Empat lot contoh mengikuti Figma "Lot saya";
 * lot dari halaman Tambah lot ditambahkan di atasnya dengan status "Menunggu pemeriksaan".
 */
export type PabrikLotStatus = "Tayang" | "Menunggu pemeriksaan";

export type PabrikLot = {
  id: string;
  name: string;
  /** "Bahan pilihan" atau "Perca gratis" */
  channel: string;
  price: string;
  stock: number;
  capacity: number;
  status: PabrikLotStatus;
  /** true bila ditambahkan lewat halaman Tambah lot */
  added?: boolean;
  code?: string;
};

export const SEED_LOTS: PabrikLot[] = [
  { id: "denim", name: "Offcut denim polos", channel: "Bahan pilihan", price: "Rp4.000 / kg", stock: 800, capacity: 1000, status: "Tayang" },
  { id: "kaos", name: "Sisa potongan kaos polos non-branded", channel: "Bahan pilihan", price: "Rp12.000 / kg", stock: 300, capacity: 300, status: "Tayang" },
  { id: "katun", name: "Perca katun polos", channel: "Bahan pilihan", price: "Rp7.000 / kg", stock: 300, capacity: 300, status: "Tayang" },
  { id: "chino", name: "Sisa potongan chino non-branded", channel: "Bahan pilihan", price: "Rp18.000 / kg", stock: 95, capacity: 120, status: "Menunggu pemeriksaan" },
];

const KEY = "kn-lot-pabrik-v1";
const EMPTY: PabrikLot[] = [];
const { read, write, subscribe } = makeStore<PabrikLot>(KEY, EMPTY);

/** Lot yang ditambahkan pengguna (tanpa lot contoh), sekaligus menormalisasi data lama bila ada. */
export const useAddedLots = () =>
  useSyncExternalStore(subscribe, read, () => EMPTY).map((l) => {
    const channel = l.channel === "Perca gratis" || l.channel === "Material Connect" ? "Perca gratis" : "Bahan pilihan"; // "Material Connect" = nama lama
    const status: PabrikLotStatus = l.status === "Menunggu pemeriksaan" ? "Menunggu pemeriksaan" : "Tayang";
    return channel !== l.channel || status !== l.status
      ? { ...l, channel, price: l.price.replace(/^Dari\s+/i, ""), status }
      : l;
  });

export function addLot(lot: Omit<PabrikLot, "id" | "added" | "status">): PabrikLot {
  const l: PabrikLot = { ...lot, id: `baru-${Date.now().toString(36)}`, status: "Menunggu pemeriksaan", added: true };
  write([l, ...read()]);
  return l;
}


/** Lot untuk tabel "Lot saya". Mode demo: lot tambahan dan contoh. Mode Firebase: lot milik pabrik ini dari Firestore. */
export function usePabrikLots(): PabrikLot[] {
  const added = useAddedLots();
  const mine = useMyLots();
  return useMemo(
    () =>
      CLOUD
        ? mine.map((l) => ({
            id: l.slug,
            name: l.title,
            channel: isMaterialConnect(l) ? "Perca gratis" : "Bahan pilihan",
            price: l.price ? `${rupiah(l.price)} / kg` : "Gratis (Rp0)",
            stock: Math.max(0, l.stock - (l.held ?? 0)),
            capacity: l.capacity,
            status: (l.status === "tayang" ? "Tayang" : "Menunggu pemeriksaan") as PabrikLotStatus,
            code: l.code,
            added: true,
          }))
        : [...added, ...SEED_LOTS],
    [added, mine],
  );
}
