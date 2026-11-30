"use client";

import { useMemo, useSyncExternalStore } from "react";
import { CLOUD } from "../../../lib/cloud/config";
import { type BatchOp, makeDataStore } from "../../../lib/cloud/store";
import { LOTS } from "../../../lib/data/seed/lots";
import type { Lot } from "../../../lib/domain/types";

/**
 * Daftar lot untuk seluruh aplikasi.
 *  - Mode demo: lot contoh (LOTS).
 *  - Mode Firebase: koleksi `lots`. Katalog publik hanya membaca lot berstatus "tayang". Pabrik pemilik juga
 *    membaca lotnya yang masih "menunggu"; Admin membaca semuanya.
 */
const EMPTY: Lot[] = [];
const pub = makeDataStore<Lot>({
  local: { key: "kn-lots-cloud-unused", seed: EMPTY },
  cloud: { collection: "lots", idField: "slug", scope: () => [["status", "==", "tayang"]] },
});
const mine = makeDataStore<Lot>({
  local: { key: "kn-lots-cloud-unused2", seed: EMPTY },
  cloud: { collection: "lots", idField: "slug", scope: (s) => (s?.role === "admin" ? [] : s?.role === "pabrik" && s.uid ? [["ownerId", "==", s.uid]] : null) },
});
const noSub = () => () => undefined;

const merge = (a: Lot[], b: Lot[]) => {
  const seen = new Set<string>();
  return [...b, ...a].filter((l) => (seen.has(l.slug) ? false : (seen.add(l.slug), true)));
};

/** Semua lot yang boleh dilihat sesi ini. */
export function useLotList(): Lot[] {
  const a = useSyncExternalStore(CLOUD ? pub.subscribe : noSub, CLOUD ? pub.read : () => EMPTY, () => EMPTY);
  const b = useSyncExternalStore(CLOUD ? mine.subscribe : noSub, CLOUD ? mine.read : () => EMPTY, () => EMPTY);
  return useMemo(() => (CLOUD ? merge(a, b) : LOTS), [a, b]);
}

/** false selama lot dari Firestore belum selesai dimuat (supaya halaman tidak buru-buru bilang "tidak ditemukan"). */
export function useLotsReady(): boolean {
  return useSyncExternalStore(
    CLOUD ? pub.subscribe : noSub,
    () => (CLOUD ? pub.ready() : true),
    () => false,
  );
}

export const useLotBySlug = (slug: string | null | undefined) => {
  const lots = useLotList();
  return useMemo(() => (slug ? lots.find((l) => l.slug === slug) : undefined), [lots, slug]);
};

/** Lot milik pabrik yang sedang masuk (atau semua lot untuk Admin). Mode demo: kosong. */
export function useMyLots(): Lot[] {
  return useSyncExternalStore(CLOUD ? mine.subscribe : noSub, CLOUD ? mine.read : () => EMPTY, () => EMPTY);
}

/** Alamat halaman detail lot. Mode Firebase memakai satu halaman berparameter karena lot baru tidak ada saat build. */
export const lotHref = (slug: string) => (CLOUD ? `/katalog/lihat?s=${encodeURIComponent(slug)}` : `/katalog/${slug}`);

const stripSlug = (l: Lot) => {
  const { slug, ...rest } = l;
  return { col: "lots", id: slug, data: rest as Record<string, unknown> } satisfies BatchOp;
};

/** Pabrik menambahkan lot baru. */
export function saveCloudLot(lot: Lot) {
  mine.write([lot, ...mine.read().filter((l) => l.slug !== lot.slug)]);
}

/** Ubah penahan stok sebuah lot secara lokal, lalu kembalikan operasi batch-nya (ditulis bersama pesanan). */
export function holdLot(slug: string, delta: number): BatchOp | null {
  const cur = [...pub.read(), ...mine.read()].find((l) => l.slug === slug);
  if (!cur) return null;
  const next = { ...cur, held: Math.max(0, (cur.held ?? 0) + delta) };
  const swap = (list: Lot[]) => list.map((l) => (l.slug === slug ? next : l));
  pub.local(swap(pub.read()));
  mine.local(swap(mine.read()));
  return stripSlug(next);
}

/** Pabrik yang akunnya sudah disetujui Admin boleh menayangkan lot yang masih menunggu. */
export function publishLot(slug: string) {
  mine.write(mine.read().map((l) => (l.slug === slug ? { ...l, status: "tayang" as const } : l)));
}
