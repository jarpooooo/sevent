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

const liveLots = new Map<string, Lot | null>();

/**
 * Satu lot menurut slug. Memakai data live onSnapshot bila sudah ada di daftar; hanya membaca getDoc (1 baca)
 * saat slug tidak ditemukan di daftar (mis. lot menunggu milik sendiri atau tautan langsung sebelum snapshot).
 */
export const useLotBySlug = (slug: string | null | undefined) => {
  const lots = useLotList();
  const hit = useMemo(() => (slug ? lots.find((l) => l.slug === slug) : undefined), [lots, slug]);
  const [live, setLive] = useState<{ slug: string; v: Lot | null } | undefined>(() =>
    slug && liveLots.has(slug) ? { slug, v: liveLots.get(slug)! } : undefined,
  );
  useEffect(() => {
    if (!slug || hit || live?.slug === slug) return;
    let on = true;
    void Promise.all([import("firebase/firestore"), import("../../../lib/firebase")]).then(async ([fs, { firestore }]) => {
      const snap = await fs.getDoc(fs.doc(firestore(), "lots", slug)).catch(() => null);
      const v = snap?.exists() ? ({ ...(snap.data() as object), slug } as Lot) : null;
      liveLots.set(slug, v);
      if (on) setLive({ slug, v });
    });
    return () => {
      on = false;
    };
  }, [slug, hit, live?.slug]);
  return hit ?? (live?.slug === slug ? (live?.v ?? undefined) : undefined);
};

/** Lot milik pabrik yang sedang masuk (atau semua lot untuk Admin). Mode demo: kosong. */
export function useMyLots(): Lot[] {
  return useSyncExternalStore(mine.subscribe, mine.read, () => EMPTY);
}

/** false selama daftar lot milik pabrik/Admin belum selesai dimuat. */
export function useMyLotsReady(): boolean {
  return useSyncExternalStore(mine.subscribe, mine.ready, () => false);
}

/** Alamat halaman detail lot: satu halaman berparameter, karena lot baru tidak ada saat build. */
export const lotHref = (slug: string) => `/katalog/lihat?s=${encodeURIComponent(slug)}`;

/** Pabrik menambahkan lot baru. */
export function saveCloudLot(lot: Lot) {
  liveLots.delete(lot.slug);
  mine.write([lot, ...mine.read().filter((l) => l.slug !== lot.slug)]);
}

/** Ubah penahan stok sebuah lot secara lokal, lalu kembalikan operasi update batch-nya (ditulis bersama pesanan). */
// `heldBy` = id pesanan dalam batch yang sama; aturan Firestore hanya mengizinkan perubahan `held` yang disertai pesanan itu.
export function holdLot(slug: string, delta: number, orderId: string): BatchOp | null {
  const cur = [...pub.read(), ...mine.read()].find((l) => l.slug === slug);
  if (!cur) return null;
  const held = Math.max(0, (cur.held ?? 0) + delta);
  const swap = (list: Lot[]) => list.map((l) => (l.slug === slug ? { ...l, held } : l));
  pub.local(swap(pub.read()));
  mine.local(swap(mine.read()));
  liveLots.delete(slug);
  return { col: "lots", id: slug, data: { heldBy: orderId }, inc: { held: delta }, update: true };
}

/** Kembalikan stok yang ditahan sebuah pesanan (increment negatif di server). Null bila lot sudah tidak ada. */
export async function releaseHold(slug: string, qty: number, orderId: string): Promise<BatchOp | null> {
  const [fs, { firestore }] = await Promise.all([import("firebase/firestore"), import("../../../lib/firebase")]);
  const snap = await fs.getDoc(fs.doc(firestore(), "lots", slug)).catch(() => null);
  if (!snap?.exists()) return null;
  const held = Math.max(0, ((snap.data() as Partial<Lot>).held ?? 0) - qty);
  const swap = (list: Lot[]) => list.map((l) => (l.slug === slug ? { ...l, held } : l));
  pub.local(swap(pub.read()));
  mine.local(swap(mine.read()));
  liveLots.delete(slug);
  return { col: "lots", id: slug, data: { heldBy: orderId }, inc: { held: -qty }, update: true };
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
