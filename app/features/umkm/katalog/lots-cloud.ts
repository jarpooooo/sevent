"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { type BatchOp, makeDataStore } from "../../../lib/cloud/store";
import type { Lot } from "../../../lib/domain/types";

/**
 * Daftar lot untuk seluruh aplikasi: koleksi `lots`. Katalog publik hanya membaca lot berstatus "tayang". Pabrik pemilik
 * juga membaca lotnya yang masih "menunggu"; Admin membaca semuanya.
 */
const EMPTY: Lot[] = [];
const pub = makeDataStore<Lot>({
  cloud: { collection: "lots", idField: "slug", scope: () => [["status", "==", "tayang"]] },
});
const mine = makeDataStore<Lot>({
  cloud: { collection: "lots", idField: "slug", scope: (s) => (s?.role === "admin" ? [] : s?.role === "pabrik" && s.uid ? [["ownerId", "==", s.uid]] : null) },
});
const merge = (a: Lot[], b: Lot[]) => {
  const seen = new Set<string>();
  return [...b, ...a].filter((l) => (seen.has(l.slug) ? false : (seen.add(l.slug), true)));
};

/** Semua lot yang boleh dilihat sesi ini. */
export function useLotList(): Lot[] {
  const a = useSyncExternalStore(pub.subscribe, pub.read, () => EMPTY);
  const b = useSyncExternalStore(mine.subscribe, mine.read, () => EMPTY);
  return useMemo(() => merge(a, b), [a, b]);
}

/** false selama lot dari Firestore belum selesai dimuat (supaya halaman tidak buru-buru bilang "tidak ditemukan"). */
export function useLotsReady(): boolean {
  return useSyncExternalStore(pub.subscribe, pub.ready, () => false);
}

const liveLots = new Map<string, { held?: number; stock?: number; status?: Lot["status"] } | null>();

/**
 * Satu lot menurut slug. Stok dan jumlah yang ditahan dibaca langsung dari dokumen lot (1 baca per lot per sesi) dan
 * menimpa angka di daftar, supaya selalu terbaru.
 */
export const useLotBySlug = (slug: string | null | undefined) => {
  const lots = useLotList();
  const hit = useMemo(() => (slug ? lots.find((l) => l.slug === slug) : undefined), [lots, slug]);
  const [live, setLive] = useState<{ slug: string; v: { held?: number; stock?: number; status?: Lot["status"] } | null } | undefined>(() =>
    slug && liveLots.has(slug) ? { slug, v: liveLots.get(slug)! } : undefined,
  );
  useEffect(() => {
    if (!slug || live?.slug === slug) return;
    let on = true;
    void Promise.all([import("firebase/firestore"), import("../../../lib/firebase")]).then(async ([fs, { firestore }]) => {
      const snap = await fs.getDoc(fs.doc(firestore(), "lots", slug)).catch(() => null);
      const d = snap?.exists() ? (snap.data() as Partial<Lot>) : null;
      const v = d ? { held: d.held, stock: d.stock, status: d.status } : null;
      liveLots.set(slug, v);
      if (on) setLive({ slug, v });
    });
    return () => {
      on = false;
    };
  }, [slug, live?.slug]);
  return useMemo(() => {
    const v = live?.slug === slug ? live?.v : null;
    return hit && v ? ({ ...hit, ...(v.held !== undefined ? { held: v.held } : {}), ...(v.stock !== undefined ? { stock: v.stock } : {}) } as Lot) : hit;
  }, [hit, live, slug]);
};

/** Lot milik pabrik yang sedang masuk (atau semua lot untuk Admin). Mode demo: kosong. */
export function useMyLots(): Lot[] {
  return useSyncExternalStore(mine.subscribe, mine.read, () => EMPTY);
}

/** Alamat halaman detail lot: satu halaman berparameter, karena lot baru tidak ada saat build. */
export const lotHref = (slug: string) => `/katalog/lihat?s=${encodeURIComponent(slug)}`;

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

/** Kembalikan stok yang ditahan sebuah pesanan. Membaca `held` terbaru dari dokumen lot (aturan Firestore mencocokkan angka persisnya). */
export async function releaseHold(slug: string, qty: number): Promise<BatchOp | null> {
  const [fs, { firestore }] = await Promise.all([import("firebase/firestore"), import("../../../lib/firebase")]);
  const snap = await fs.getDoc(fs.doc(firestore(), "lots", slug)).catch(() => null);
  if (!snap?.exists()) return null;
  const cur = snap.data() as Lot;
  const next = { ...cur, held: Math.max(0, (cur.held ?? 0) - qty) };
  const swap = (list: Lot[]) => list.map((l) => (l.slug === slug ? { ...l, held: next.held } : l));
  pub.local(swap(pub.read()));
  mine.local(swap(mine.read()));
  liveLots.delete(slug);
  return stripSlug(next);
}

/** Ubah sebagian kolom satu lot milik sendiri (tanpa menimpa `held`, yang bisa berubah karena pesanan baru). */
export async function patchLotFields(slug: string, fields: Partial<Lot>): Promise<void> {
  const [fs, { firestore }] = await Promise.all([import("firebase/firestore"), import("../../../lib/firebase")]);
  await fs.updateDoc(fs.doc(firestore(), "lots", slug), fields as Record<string, unknown>);
  const swap = (list: Lot[]) => list.map((l) => (l.slug === slug ? { ...l, ...fields } : l));
  pub.local(swap(pub.read()));
  mine.local(swap(mine.read()));
  liveLots.delete(slug);
}
