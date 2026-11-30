"use client";

import { readSession, type SessionData, subscribeSession } from "../../features/auth/session";
import { makeStore } from "../local-store";
import { CLOUD } from "./config";

/**
 * Penyimpanan daftar yang berpindah mengikuti mode backend, dengan antarmuka yang sama seperti `makeStore`
 * ({ read, write, subscribe }) sehingga hook dan fungsi pemakainya tidak berubah.
 *  - Mode demo: localStorage (makeStore), memakai `local.seed`. Modul Firebase tidak ikut dimuat.
 *  - Mode Firebase: koleksi Firestore, tanpa data contoh. `read()` memberi salinan terakhir dari snapshot;
 *    `write(next)` membandingkan dengan daftar sekarang lalu hanya menulis dokumen yang berubah atau dihapus.
 *
 * `scope` menentukan apa yang boleh dibaca sesi sekarang. Aturan Firestore tidak menyaring hasil query, jadi
 * query harus selalu memuat syarat yang sama dengan aturannya (mis. ["userId", "==", uid]). Kembalikan null bila
 * sesi tidak punya akses: tidak ada query yang dijalankan. Daftar kosong berarti seluruh koleksi.
 */
export type Where = [field: string, op: "==" | "in" | "array-contains", value: unknown];
export type Scope = (s: SessionData | null) => Where[] | null;

type Opts<T> = {
  local: { key: string; seed: T[]; migrate?: (items: T[]) => T[] };
  cloud: {
    collection: string;
    /** nama bidang yang berisi id dokumen; id tidak ikut disimpan di isi dokumen */
    idField: keyof T & string;
    scope: Scope;
  };
};

/** Firestore Timestamp (mis. dari serverTimestamp) dijadikan string ISO, karena seluruh aplikasi memakai string tanggal. */
export const plain = (v: unknown): unknown => {
  if (v && typeof v === "object") {
    if (typeof (v as { toDate?: unknown }).toDate === "function") return (v as { toDate: () => Date }).toDate().toISOString();
    if (Array.isArray(v)) return v.map(plain);
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plain(x)]));
  }
  return v;
};

const clean = <V,>(v: V): V => JSON.parse(JSON.stringify(v)) as V; // buang undefined, Firestore menolaknya

/** Hasil tulis yang gagal (mis. ditolak aturan keamanan) dikabarkan lewat peristiwa jendela. */
export const CLOUD_ERROR_EVENT = "kainara:cloud-error";
const fail = (what: string, e: unknown) => {
  console.warn(`Firestore: ${what} gagal`, e);
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(CLOUD_ERROR_EVENT, { detail: { what, error: String(e) } }));
};

/** Firebase dimuat malas, hanya saat ada yang membaca atau menulis. */
const fb = () => Promise.all([import("firebase/firestore"), import("../firebase")]);

export function makeDataStore<T>(o: Opts<T>) {
  if (!CLOUD) {
    const m = makeStore<T>(o.local.key, o.local.seed, o.local.migrate);
    return { ...m, ready: () => true, local: m.write };
  }

  const EMPTY: T[] = [];
  const { collection: col, idField, scope } = o.cloud;
  const idOf = (x: T) => String(x[idField]);
  let list: T[] = EMPTY;
  const subs = new Set<() => void>();
  let unsub: (() => void) | undefined;
  let stopSession: (() => void) | undefined;
  let sessKey = "";
  let gen = 0; // membatalkan pasang ulang yang tumpang tindih
  let loaded = false; // snapshot pertama sudah tiba (atau memang tidak ada yang perlu dibaca)
  const emit = () => subs.forEach((f) => f());

  const attach = () => {
    unsub?.();
    unsub = undefined;
    const my = ++gen;
    const s = readSession();
    sessKey = `${s?.uid ?? ""}|${s?.role ?? ""}`;
    const wheres = scope(s);
    loaded = !wheres;
    if (list !== EMPTY) list = EMPTY;
    emit();
    if (!wheres) return;
    void fb().then(([fs, { firestore }]) => {
      if (my !== gen) return;
      const q = fs.query(fs.collection(firestore(), col), ...wheres.map(([f, op, v]) => fs.where(f, op, v)));
      unsub = fs.onSnapshot(
        q,
        (snap) => {
          list = snap.docs.map((d) => ({ ...(plain(d.data()) as object), [idField]: d.id }) as T);
          loaded = true;
          emit();
        },
        (e) => {
          loaded = true; // gagal baca (mis. ditolak aturan): jangan menggantung sebagai memuat
          emit();
          fail(`membaca ${col}`, e);
        },
      );
    });
  };

  const read = () => list;
  const ready = () => loaded;

  const subscribe = (cb: () => void) => {
    subs.add(cb);
    if (subs.size === 1) {
      attach();
      stopSession = subscribeSession(() => {
        const s = readSession();
        if (`${s?.uid ?? ""}|${s?.role ?? ""}` !== sessKey) attach();
      });
    }
    return () => {
      subs.delete(cb);
      if (subs.size === 0) {
        gen++;
        unsub?.();
        unsub = undefined;
        stopSession?.();
        stopSession = undefined;
        list = EMPTY;
        loaded = false;
      }
    };
  };

  const write = (next: T[]) => {
    const prev = new Map(list.map((x) => [idOf(x), x]));
    const nxt = new Map(next.map((x) => [idOf(x), x]));
    list = next;
    emit();
    const body = (v: T) => {
      const b = clean({ ...(v as object) }) as Record<string, unknown>;
      delete b[idField];
      return b;
    };
    const sets: [string, Record<string, unknown>][] = [];
    for (const [id, v] of nxt) {
      const b = body(v);
      const old = prev.get(id);
      if (old && JSON.stringify(body(old)) === JSON.stringify(b)) continue;
      sets.push([id, b]);
    }
    const dels = [...prev.keys()].filter((id) => !nxt.has(id));
    if (!sets.length && !dels.length) return;
    void fb().then(([fs, { firestore }]) => {
      const db = firestore();
      sets.forEach(([id, b]) => void fs.setDoc(fs.doc(db, col, id), b).catch((e) => fail(`menulis ${col}/${id}`, e)));
      dels.forEach((id) => void fs.deleteDoc(fs.doc(db, col, id)).catch((e) => fail(`menghapus ${col}/${id}`, e)));
    });
  };

  /** Perbarui daftar di layar saja (tanpa menulis ke Firestore). Dipakai bersama `commitBatch` untuk tulis atomik. */
  const local = (next: T[]) => {
    list = next;
    emit();
  };

  return { read, write, subscribe, ready, local };
}

/**
 * Tulis beberapa dokumen sekaligus secara atomik (semua berhasil atau semua gagal). Mode demo: tidak melakukan apa-apa,
 * karena penyimpanan lokal sudah ditulis lewat `write`. `data: null` berarti hapus dokumen.
 */
export type BatchOp = { col: string; id: string; data: Record<string, unknown> | null };
export function commitBatch(ops: BatchOp[]) {
  if (!CLOUD || !ops.length) return;
  void fb().then(([fs, { firestore }]) => {
    const db = firestore();
    const b = fs.writeBatch(db);
    for (const o of ops) {
      const ref = fs.doc(db, o.col, o.id);
      if (o.data === null) b.delete(ref);
      else b.set(ref, clean(o.data));
    }
    b.commit().catch((e) => fail("menulis beberapa dokumen", e));
  });
}
