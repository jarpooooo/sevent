"use client";

import { useMemo } from "react";
import { isMaterialConnect } from "../../lib/domain/types";
import { rupiah } from "../../lib/format";
import { useMyLots } from "../umkm/katalog/lots-cloud";

/** Baris lot untuk tabel "Lot saya": diturunkan dari dokumen lot milik pabrik di Firestore. */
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

/** Lot untuk tabel "Lot saya": lot milik pabrik ini (atau semua lot untuk Admin) dari Firestore. */
export function usePabrikLots(): PabrikLot[] {
  const mine = useMyLots();
  return useMemo(
    () =>
      mine.map((l) => ({
        id: l.slug,
        name: l.title,
        channel: isMaterialConnect(l) ? "Perca gratis" : "Bahan pilihan",
        price: l.price ? `${rupiah(l.price)} / kg` : "Gratis (Rp0)",
        stock: Math.max(0, l.stock - (l.held ?? 0)),
        capacity: l.capacity,
        status: (l.status === "tayang" ? "Tayang" : "Menunggu pemeriksaan") as PabrikLotStatus,
        code: l.code,
        added: true,
      })),
    [mine],
  );
}
