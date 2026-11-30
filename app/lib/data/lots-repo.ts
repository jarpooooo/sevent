import type { Lot } from "../domain/types";
import { CLOUD } from "../cloud/config";
import { LOTS } from "./seed/lots";

/**
 * Lapisan data lot. Halaman dan API hanya bicara lewat antarmuka ini, jadi pindah dari data lokal
 * ke Firestore cukup mengganti isi getLotsRepo() tanpa mengubah halaman atau komponen.
 */
export interface LotsRepo {
  list(): Promise<Lot[]>;
  bySlug(slug: string): Promise<Lot | undefined>;
}

export const localLotsRepo: LotsRepo = {
  async list() {
    return LOTS;
  },
  async bySlug(slug) {
    return LOTS.find((l) => l.slug === slug);
  },
};

/** Mode Firebase: lot dibaca dari Firestore di klien (lihat lots-cloud.ts), jadi build statis tidak memuat lot contoh. */
const emptyLotsRepo: LotsRepo = {
  async list() {
    return [];
  },
  async bySlug() {
    return undefined;
  },
};

export function getLotsRepo(): LotsRepo {
  return CLOUD ? emptyLotsRepo : localLotsRepo;
}
