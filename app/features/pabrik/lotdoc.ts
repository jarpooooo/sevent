"use client";

import { useCallback, useMemo, useRef, useSyncExternalStore } from "react";
import { makeDataStore } from "../../lib/cloud/store";
import { readSession } from "../auth/session";
import type { LotCustoms } from "../../lib/domain/types";

/**
 * Data kepabeanan per lot (dokumen `lot_docs/{slug}`). Diisi pabrik, dikonfirmasi EXIM.
 * Kuncinya slug lot. Tidak ada isian bawaan untuk HS Code, negara asal, atau nomor dokumen.
 */
export const EMPTY_CUSTOMS: LotCustoms = {
  hsCode: "",
  negaraAsal: "",
  asalBahan: "",
  kemasanJenis: "",
  kemasanJumlah: "",
  beratKotor: "",
  dokPemasukan: { jenis: "", nomor: "", tanggal: "" },
};

/** Data lot: bawaan kosong, lalu apa yang sudah disimpan pabrik. Tidak ada isian contoh: kolom kosong ditandai "menunggu" di dokumen. */
export const customsOf = (store: Record<string, LotCustoms>, slug: string): LotCustoms => ({ ...EMPTY_CUSTOMS, ...store[slug] });

type Store = Record<string, LotCustoms>;
const EMPTY_STORE: Store = {};

// Satu dokumen lot_docs/{slug} per lot. Pemilik (pabrik) menulis; akun yang masuk boleh membaca
// (data kepabeanan dipakai dokumen pesanan, tanpa NPWP atau data pribadi).
type CloudDoc = LotCustoms & { slug: string; ownerId: string };
const cloudStore = makeDataStore<CloudDoc>({
  // Hemat kuota baca: pabrik membaca dokumen lotnya sendiri, Admin semuanya; peran lain membaca per lot lewat `useLotCustomsStore(slugs)`.
  cloud: { collection: "lot_docs", idField: "slug", scope: (s) => (s?.role === "admin" ? [] : s?.role === "pabrik" && s.uid ? [["ownerId", "==", s.uid]] : null) },
});
const slugStores = new Map<string, ReturnType<typeof makeDataStore<CloudDoc>>>();
const slugStore = (slug: string) => {
  let st = slugStores.get(slug);
  if (!st) {
    st = makeDataStore<CloudDoc>({
      cloud: { collection: "lot_docs", idField: "slug", scope: (s) => (s?.uid ? [["__name__", "==", slug]] : null) },
    });
    slugStores.set(slug, st);
  }
  return st;
};
const EMPTY_DOCS: CloudDoc[] = [];
const toRecord = (docs: CloudDoc[]): Store => Object.fromEntries(docs.map(({ slug, ownerId, ...c }) => (void ownerId, [slug, c as LotCustoms])));

export const readLotCustoms = (slug: string): LotCustoms => customsOf(toRecord(cloudStore.read()), slug);

export function saveLotCustoms(slug: string, c: LotCustoms) {
  const uid = readSession()?.uid;
  if (uid) cloudStore.write([{ ...c, slug, ownerId: uid }, ...cloudStore.read().filter((d) => d.slug !== slug)]);
}

/** Semua data kepabeanan lot. Pakai `{...EMPTY_CUSTOMS, ...store[slug]}` untuk satu lot. */
export function useLotCustomsStore(slugs?: string[]): Store {
  const docs = useSyncExternalStore(cloudStore.subscribe, cloudStore.read, () => EMPTY_DOCS);
  // peran selain pabrik pemilik dan Admin membaca satu dokumen per lot yang dibutuhkan (1 baca), bukan seluruh koleksi
  const key = (slugs ?? []).join("|");
  const per = useMemo(() => key.split("|").filter(Boolean).map(slugStore), [key]);
  const cache = useRef<{ lists: CloudDoc[][]; out: CloudDoc[] }>({ lists: [], out: EMPTY_DOCS });
  const sub = useCallback((cb: () => void) => {
    const offs = per.map((st) => st.subscribe(cb));
    return () => offs.forEach((f) => f());
  }, [per]);
  const snap = useCallback(() => {
    const lists = per.map((st) => st.read());
    const c = cache.current;
    if (lists.length === c.lists.length && lists.every((l, i) => l === c.lists[i])) return c.out;
    cache.current = { lists, out: lists.flat() };
    return cache.current.out;
  }, [per]);
  const extra = useSyncExternalStore(sub, snap, () => EMPTY_DOCS);
  return useMemo(() => (docs.length || extra.length ? toRecord([...docs, ...extra]) : EMPTY_STORE), [docs, extra]);
}

/** true bila minimal HS Code, negara asal, dan asal bahan sudah diisi. */
/** Negara asal boleh kosong bila asal bahan domestik: dokumen menuliskannya sebagai Indonesia. */
export const customsComplete = (c: LotCustoms) => !!c.hsCode.trim() && !!c.asalBahan && (!!c.negaraAsal.trim() || c.asalBahan === "domestik");
