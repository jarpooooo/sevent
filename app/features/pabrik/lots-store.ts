"use client";

import { useSyncExternalStore } from "react";
import { makeStore } from "../../lib/local-store";

/**
 * Lot milik pabrik (demo, di localStorage browser). Empat lot contoh mengikuti Figma "Lot saya";
 * lot dari halaman Tambah lot ditambahkan di atasnya dengan status "Menunggu pemeriksaan".
 */
export type PabrikLotStatus = "Tayang" | "Menunggu pemeriksaan";

export type PabrikLot = {
  id: string;
  name: string;
  /** "Regional, tetap" atau "Material Connect" */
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
  { id: "denim", name: "Offcut denim polos", channel: "Regional, tetap", price: "Rp4.000 / kg", stock: 800, capacity: 1000, status: "Tayang" },
  { id: "kaos", name: "Sisa potongan kaos polos non-branded", channel: "Regional, tetap", price: "Rp12.000 / kg", stock: 300, capacity: 300, status: "Tayang" },
  { id: "katun", name: "Perca katun polos", channel: "Regional, tetap", price: "Rp7.000 / kg", stock: 300, capacity: 300, status: "Tayang" },
  { id: "chino", name: "Sisa potongan chino non-branded", channel: "Regional, tetap", price: "Rp18.000 / kg", stock: 95, capacity: 120, status: "Menunggu pemeriksaan" },
];

const KEY = "kn-lot-pabrik-v1";
const EMPTY: PabrikLot[] = [];
const { read, write, subscribe } = makeStore<PabrikLot>(KEY, EMPTY);

/** Lot yang ditambahkan pengguna (tanpa lot contoh), sekaligus menormalisasi data lama bila ada. */
export const useAddedLots = () =>
  useSyncExternalStore(subscribe, read, () => EMPTY).map((l) => {
    const channel = l.channel === "Material Connect" ? "Material Connect" : "Regional, tetap";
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

