"use client";

import { useCallback, useMemo, useRef, useSyncExternalStore } from "react";
import { CLOUD } from "../../lib/cloud/config";
import { makeDataStore } from "../../lib/cloud/store";
import { readSession } from "../auth/session";
import type { LotCustoms } from "../../lib/domain/types";

/**
 * Data kepabeanan per lot (demo, di localStorage browser). Diisi pabrik, dikonfirmasi EXIM.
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

/**
 * Data kepabeanan contoh untuk lot demo, dipakai selama pabrik belum menyimpan datanya sendiri.
 * Rekaan untuk mencoba alur: HS Code, kemasan, dan dokumen ini bukan data nyata. Negara asal sengaja kosong:
 * diturunkan dari asal bahan (domestik jadi Indonesia).
 */
export const DEMO_CUSTOMS: Partial<LotCustoms> = {
  hsCode: "6310.10.00",
  asalBahan: "domestik",
  kemasanJenis: "karung",
  kemasanJumlah: "5",
  beratKotor: "26",
  dokPemasukan: { jenis: "Dokumen contoh", nomor: "CONTOH-IN-001", tanggal: "2026-10-15" },
};

/** Data lot: bawaan kosong, lalu contoh demo, lalu apa yang sudah disimpan pabrik. */
export const customsOf = (store: Record<string, LotCustoms>, slug: string): LotCustoms => ({ ...EMPTY_CUSTOMS, ...DEMO_CUSTOMS, ...store[slug] });

const KEY = "kn-lotdoc-v1";
type Store = Record<string, LotCustoms>;
const EMPTY_STORE: Store = {};
let raw: string | null | undefined;
let cur: Store = EMPTY_STORE;
const subs = new Set<() => void>();

function read(): Store {
  if (typeof window === "undefined") return EMPTY_STORE;
  const r = window.localStorage.getItem(KEY);
  if (r === raw) return cur;
  raw = r;
  try {
    cur = r ? (JSON.parse(r) as Store) : EMPTY_STORE;
  } catch {
    cur = EMPTY_STORE;
  }
  return cur;
}

function subscribe(cb: () => void) {
  subs.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    subs.delete(cb);
    window.removeEventListener("storage", cb);
  };
}

// Mode Firebase: satu dokumen lot_docs/{slug} per lot. Pemilik (pabrik) menulis; akun yang masuk boleh membaca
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
const noSub = () => () => undefined;
const toRecord = (docs: CloudDoc[]): Store => Object.fromEntries(docs.map(({ slug, ownerId, ...c }) => (void ownerId, [slug, c as LotCustoms])));

export const readLotCustoms = (slug: string): LotCustoms => customsOf(CLOUD ? toRecord(cloudStore.read()) : read(), slug);

export function saveLotCustoms(slug: string, c: LotCustoms) {
  if (CLOUD) {
    const uid = readSession()?.uid;
    if (uid) cloudStore.write([{ ...c, slug, ownerId: uid }, ...cloudStore.read().filter((d) => d.slug !== slug)]);
    return;
  }
  window.localStorage.setItem(KEY, JSON.stringify({ ...read(), [slug]: c }));
  subs.forEach((f) => f());
}

/** Semua data kepabeanan lot. Pakai `{...EMPTY_CUSTOMS, ...store[slug]}` untuk satu lot. */
export function useLotCustomsStore(slugs?: string[]): Store {
  const local = useSyncExternalStore(subscribe, read, () => EMPTY_STORE);
  const docs = useSyncExternalStore(CLOUD ? cloudStore.subscribe : noSub, CLOUD ? cloudStore.read : () => EMPTY_DOCS, () => EMPTY_DOCS);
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
  const extra = useSyncExternalStore(CLOUD ? sub : noSub, CLOUD ? snap : () => EMPTY_DOCS, () => EMPTY_DOCS);
  const cloud = useMemo(() => toRecord([...docs, ...extra]), [docs, extra]);
  return CLOUD ? cloud : local;
}

/** true bila minimal HS Code, negara asal, dan asal bahan sudah diisi. */
/** Negara asal boleh kosong bila asal bahan domestik: dokumen menuliskannya sebagai Indonesia. */
export const customsComplete = (c: LotCustoms) => !!c.hsCode.trim() && !!c.asalBahan && (!!c.negaraAsal.trim() || c.asalBahan === "domestik");
