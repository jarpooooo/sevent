"use client";

import { readSession, type SessionData, subscribeSession } from "../../features/auth/session";

/**
 * Penyimpanan daftar yang berpindah mengikuti mode backend, dengan antarmuka yang sama seperti `makeStore`
 * ({ read, write, subscribe }) sehingga hook dan fungsi pemakainya tidak berubah.
 *  - Koleksi Firestore, tanpa data contoh. `read()` memberi salinan terakhir dari snapshot;
 *    `write(next)` membandingkan dengan daftar sekarang lalu hanya menulis dokumen yang berubah atau dihapus.
 *
 * `scope` menentukan apa yang boleh dibaca sesi sekarang. Aturan Firestore tidak menyaring hasil query, jadi
 * query harus selalu memuat syarat yang sama dengan aturannya (mis. ["userId", "==", uid]). Kembalikan null bila
 * sesi tidak punya akses: tidak ada query yang dijalankan. Daftar kosong berarti seluruh koleksi.
 */
export type Where = [field: string, op: "==" | "in" | "array-contains", value: unknown];
export type Scope = (s: SessionData | null) => Where[] | null;

type Opts<T> = {
  cloud: {
    collection: string;
    /** nama bidang yang berisi id dokumen; id tidak ikut disimpan di isi dokumen */
    idField: keyof T & string;
    scope: Scope;
    /**
     * Hemat kuota baca dengan paging kursor: halaman pertama (`limit` dokumen, opsional diurutkan) dibaca lewat listener;
     * `more()` membaca halaman berikutnya sekali saja mulai dari dokumen terakhir (`startAfter`) dan menambahkannya, jadi
     * tiap halaman hanya dibayar sekali. Bila fungsi mengembalikan null, seluruh hasil dibaca. `hasMore()` benar selama
     * halaman terakhir terisi penuh.
     */
    page?: (s: SessionData | null) => { limit: number; orderBy?: [field: string, dir: "asc" | "desc"] } | null;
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

/**
 * Urutan tampil: yang terbaru di atas. Firestore mengembalikan dokumen menurut id (abjad), jadi daftar yang punya
 * `createdAt` (atau `at` untuk notifikasi) diurutkan di sini, di satu tempat. Daftar tanpa cap waktu dibiarkan.
 */
function newestFirst<T>(list: T[]): T[] {
  const stamp = (x: T) => {
    const r = x as { createdAt?: unknown; at?: unknown };
    return typeof r.createdAt === "string" ? r.createdAt : typeof r.at === "string" ? r.at : "";
  };
  if (list.length < 2 || list.some((x) => !stamp(x))) return list;
  return [...list].sort((a, b) => stamp(b).localeCompare(stamp(a)));
}

export function makeDataStore<T>(o: Opts<T>) {
  const EMPTY: T[] = [];
  const { collection: col, idField, scope, page } = o.cloud;
  const idOf = (x: T) => String(x[idField]);
  let list: T[] = EMPTY;
  const subs = new Set<() => void>();
  let unsub: (() => void) | undefined;
  let stopSession: (() => void) | undefined;
  let sessKey = "";
  let gen = 0; // membatalkan pasang ulang yang tumpang tindih
  let noOrder = false; // indeks gabungan belum siap: pakai query tanpa urutan (tetap dibatasi)
  let base: T[] = EMPTY; // halaman pertama dari listener
  let extra: T[] = []; // halaman berikutnya yang dimuat lewat more()
  let cursor: unknown; // dokumen terakhir yang sudah dibaca (untuk startAfter)
  let pageSize = 0; // 0 = tanpa paging
  let lastFull = false; // halaman terakhir terisi penuh, mungkin masih ada sisa
  let loadingMore = false;
  let loaded = false; // snapshot pertama sudah tiba (atau memang tidak ada yang perlu dibaca)
  const emit = () => subs.forEach((f) => f());

  const attach = () => {
    unsub?.();
    unsub = undefined;
    const my = ++gen;
    const s = readSession();
    sessKey = `${s?.uid ?? ""}|${s?.role ?? ""}`;
    const wheres = scope(s);
    const pg = page?.(s) ?? null;
    pageSize = pg?.limit ?? 0;
    base = EMPTY;
    extra = [];
    cursor = undefined;
    lastFull = false;
    loaded = !wheres;
    if (list !== EMPTY) list = EMPTY;
    emit();
    if (!wheres) return;
    const listen = () => void fb().then(async ([fs, { firebaseAuth, firestore }]) => {
      if (my !== gen) return;
      if (s?.uid) {
        await firebaseAuth().authStateReady();
        if (my !== gen) return;
        if (firebaseAuth().currentUser?.uid !== s.uid) {
          loaded = true;
          emit();
          return;
        }
      }
      const q = fs.query(
        fs.collection(firestore(), col),
        ...wheres.map(([f, op, v]) => fs.where(f, op, v)),
        ...(pg?.orderBy && !noOrder ? [fs.orderBy(pg.orderBy[0], pg.orderBy[1])] : []),
        ...(pg ? [fs.limit(pg.limit)] : []),
      );
      unsub = fs.onSnapshot(
        q,
        (snap) => {
          if (my !== gen) return;
          base = newestFirst(snap.docs.map((d) => ({ ...(plain(d.data()) as object), [idField]: d.id }) as T));
          if (extra.length) {
            // Hapus dokumen yang sudah masuk base atau memang dihapus di server agar tidak jadi zombie di halaman ekstra
            const have = new Set(base.map(idOf));
            const removed = new Set(snap.docChanges().filter((c) => c.type === "removed").map((c) => c.doc.id));
            extra = extra.filter((x) => !have.has(idOf(x)) && !removed.has(idOf(x)));
            list = [...base, ...extra];
          } else {
            cursor = snap.docs[snap.docs.length - 1];
            lastFull = !!pageSize && snap.docs.length >= pageSize;
            list = base;
          }
          loaded = true;
          emit();
        },
        (e) => {
          if (my !== gen) return;
          if (pg?.orderBy && !noOrder && (e as { code?: string })?.code === "failed-precondition") {
            noOrder = true; // indeks Firestore belum dibuat: coba lagi tanpa urutan daripada menampilkan daftar kosong
            attach();
            return;
          }
          loaded = true; // gagal baca (mis. ditolak aturan): jangan menggantung sebagai memuat
          emit();
          fail(`membaca ${col}`, e);
        },
      );
    });
    listen();
  };

  const read = () => list;
  const ready = () => loaded;

  /** Muat halaman berikutnya (hanya untuk penyimpanan yang memakai `page`), mulai dari dokumen terakhir yang sudah dibaca. */
  const more = () => {
    if (!pageSize || !lastFull || loadingMore || !cursor) return;
    const s = readSession();
    const wheres = scope(s);
    const pg = page?.(s) ?? null;
    if (!wheres || !pg) return;
    loadingMore = true;
    const my = gen;
    void fb().then(async ([fs, { firestore }]) => {
      try {
        const q = fs.query(
          fs.collection(firestore(), col),
          ...wheres.map(([f, op, v]) => fs.where(f, op, v)),
          ...(pg.orderBy && !noOrder ? [fs.orderBy(pg.orderBy[0], pg.orderBy[1])] : []),
          fs.startAfter(cursor as never),
          fs.limit(pg.limit),
        );
        const snap = await fs.getDocs(q);
        if (my !== gen) return;
        const got = newestFirst(snap.docs.map((d) => ({ ...(plain(d.data()) as object), [idField]: d.id }) as T));
        const have = new Set(list.map(idOf));
        extra = [...extra, ...got.filter((x) => !have.has(idOf(x)))];
        if (snap.docs.length) cursor = snap.docs[snap.docs.length - 1];
        lastFull = snap.docs.length >= pg.limit;
        list = [...base, ...extra];
        emit();
      } catch (e) {
        fail(`membaca ${col}`, e);
      } finally {
        loadingMore = false;
      }
    });
  };
  const hasMore = () => !!pageSize && lastFull;

  // Listener bertahan sebentar setelah pemakai terakhir lepas: pindah halaman tidak membaca ulang koleksi yang sama.
  const KEEP_MS = 15 * 60 * 1000;
  let attached = false;
  let idle: ReturnType<typeof setTimeout> | undefined;
  const teardown = () => {
    gen++;
    if (idle) {
      clearTimeout(idle);
      idle = undefined;
    }
    unsub?.();
    unsub = undefined;
    stopSession?.();
    stopSession = undefined;
    noOrder = false;
    list = EMPTY;
    loaded = false;
    base = EMPTY;
    extra = [];
    cursor = undefined;
    lastFull = false;
    attached = false;
  };

  const subscribe = (cb: () => void) => {
    subs.add(cb);
    if (idle) {
      clearTimeout(idle);
      idle = undefined;
    }
    if (!attached) {
      attached = true;
      attach();
      stopSession = subscribeSession(() => {
        const s = readSession();
        if (`${s?.uid ?? ""}|${s?.role ?? ""}` === sessKey) return;
        if (subs.size === 0) {
          // sesi berganti selagi tidak ada yang memakai penyimpanan ini: buang saja (tanpa baca), data akun lama ikut hilang
          if (idle) clearTimeout(idle);
          idle = undefined;
          teardown();
          return;
        }
        noOrder = false;
        attach();
      });
    }
    return () => {
      subs.delete(cb);
      if (subs.size === 0 && !idle) idle = setTimeout(() => {
        idle = undefined;
        if (subs.size === 0) teardown();
      }, KEEP_MS);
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

  /** Perbarui sebagian field satu dokumen via updateDoc (aman terhadap field lain yang ditulis server). */
  const patch = async (id: string, fields: Record<string, unknown>): Promise<boolean> => {
    const cleaned = clean(fields);
    list = list.map((x) => (idOf(x) === id ? ({ ...x, ...cleaned } as T) : x));
    emit();
    try {
      const [fs, { firestore }] = await fb();
      await fs.updateDoc(fs.doc(firestore(), col, id), cleaned);
      return true;
    } catch (e) {
      fail(`memperbarui ${col}/${id}`, e);
      return false;
    }
  };

  /** Perbarui daftar di layar saja (tanpa menulis ke Firestore). Dipakai bersama `commitBatch` untuk tulis atomik. */
  const local = (next: T[]) => {
    list = next;
    emit();
  };

  return { read, write, patch, subscribe, ready, local, more, hasMore, dispose: teardown };
}

/**
 * Tulis beberapa dokumen sekaligus secara atomik (semua berhasil atau semua gagal).
 * `data: null` berarti hapus dokumen; `update: true` memakai `batch.update` agar field milik server tidak tertimpa.
 * `inc` menambah penghitung di server (increment), jadi tidak bergantung pada nilai cache yang mungkin basi.
 */
export type BatchOp = { col: string; id: string; data: Record<string, unknown> | null; update?: boolean; inc?: Record<string, number> };
export async function commitBatch(ops: BatchOp[]): Promise<boolean> {
  if (!ops.length) return true;
  try {
    const [fs, { firestore }] = await fb();
    const db = firestore();
    const b = fs.writeBatch(db);
    for (const o of ops) {
      if (!o.id) throw new Error(`BatchOp kosong untuk koleksi ${o.col}`);
      const ref = fs.doc(db, o.col, o.id);
      const data = o.data && { ...clean(o.data), ...Object.fromEntries(Object.entries(o.inc ?? {}).map(([k, n]) => [k, fs.increment(n)])) };
      if (data === null) b.delete(ref);
      else if (o.update) b.update(ref, data);
      else b.set(ref, data);
    }
    await b.commit();
    return true;
  } catch (e) {
    fail("menulis beberapa dokumen", e);
    return false;
  }
}
