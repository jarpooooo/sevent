"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { makeDataStore } from "../../lib/cloud/store";
import { type ProductReview, replyErrors, type ReviewReply, reviewErrors } from "../../lib/domain/reviews";
import { createDoc, deleteDocs, editDoc } from "../ulasan/ops";
import { readSession } from "../auth/session";
import { notify } from "../notif/store";
import type { Result } from "../workshop/store";

// Ulasan dan balasan dibaca siapa saja (halaman produk publik). Supaya kuota baca Firestore hemat, tiap produk punya
// penyimpanan sendiri yang hanya membaca ulasan dan balasan produk itu (bukan seluruh koleksi); rata-rata bintang di daftar
// produk dihitung server lewat query agregat (1 baca per 1.000 ulasan), bukan dengan mengunduh semua ulasan.
type Store<T> = ReturnType<typeof makeDataStore<T>>;
const reviewStores = new Map<string, Store<ProductReview>>();
const reviewsOf = (productId: string) => {
  let st = reviewStores.get(productId);
  if (!st) {
    st = makeDataStore<ProductReview>({
      // 20 ulasan terbaru dulu, halaman berikutnya lewat kursor (more)
      cloud: { collection: "product_reviews", idField: "id", scope: () => [["productId", "==", productId]], page: () => ({ limit: 20, orderBy: ["createdAt", "desc"] }) },
    });
    reviewStores.set(productId, st);
  }
  return st;
};
// Ulasan untuk penjual: 20 terbaru dulu, tambah lewat "Muat lagi" (dibaca hanya saat tab Ulasan dibuka).
const sellerReviews = makeDataStore<ProductReview>({
  cloud: {
    collection: "product_reviews",
    idField: "id",
    scope: (s) => (s?.role === "umkm" && s.uid ? [["sellerId", "==", s.uid]] : null),
    page: () => ({ limit: 20, orderBy: ["createdAt", "desc"] }),
  },
});
// Balasan hanya untuk ulasan yang tampil: satu query `reviewId in [...]` per 30 ulasan, bukan seluruh balasan produk.
const replyChunks = new Map<string, Store<ReviewReply>>();
const repliesIn = (ids: string[]) => {
  const key = ids.join("|");
  let st = replyChunks.get(key);
  if (!st) {
    st = makeDataStore<ReviewReply>({
      cloud: { collection: "review_replies", idField: "id", scope: () => [["reviewId", "in", ids]] },
    });
    replyChunks.set(key, st);
  }
  return st;
};
const EMPTY_R: ProductReview[] = [];
const EMPTY_P: ReviewReply[] = [];

const byNewest = (a: { createdAt: string }, b: { createdAt: string }) => b.createdAt.localeCompare(a.createdAt);
const byOldest = (a: { createdAt: string }, b: { createdAt: string }) => a.createdAt.localeCompare(b.createdAt);

/** Gabungkan hasil beberapa penyimpanan balasan menjadi satu daftar yang identitasnya stabil. */
function useChunkedReplies(stores: Store<ReviewReply>[]) {
  const cache = useRef<{ lists: ReviewReply[][]; out: ReviewReply[] }>({ lists: [], out: EMPTY_P });
  const subscribe = useCallback((cb: () => void) => {
    const offs = stores.map((st) => st.subscribe(cb));
    return () => offs.forEach((f) => f());
  }, [stores]);
  const snapshot = useCallback(() => {
    const lists = stores.map((st) => st.read());
    const c = cache.current;
    if (lists.length === c.lists.length && lists.every((l, i) => l === c.lists[i])) return c.out;
    cache.current = { lists, out: lists.flat() };
    return cache.current.out;
  }, [stores]);
  return useSyncExternalStore(subscribe, snapshot, () => EMPTY_P);
}

/**
 * Ulasan satu produk, terbaru dulu, beserta balasannya (terlama dulu). Dimuat 20 per halaman dengan kursor; balasan hanya
 * dibaca untuk ulasan yang sudah tampil.
 */
export function useProductReviews(productId: string) {
  const rs = reviewsOf(productId);
  const all = useSyncExternalStore(rs.subscribe, rs.read, () => EMPTY_R);
  const hasMore = useSyncExternalStore(rs.subscribe, rs.hasMore, () => false);
  const sorted = useMemo(() => [...all].sort(byNewest), [all]);
  const key = sorted.map((r) => r.id).join("|");
  const stores = useMemo(() => {
    const ids = key.split("|").filter(Boolean);
    const out: Store<ReviewReply>[] = [];
    for (let i = 0; i < ids.length; i += 20) out.push(repliesIn(ids.slice(i, i + 20)));
    return out;
  }, [key]);
  const rep = useChunkedReplies(stores);
  const items = useMemo(() => sorted.map((r) => ({ review: r, replies: rep.filter((x) => x.reviewId === r.id).sort(byOldest) })), [sorted, rep]);
  return { items, hasMore, more: rs.more };
}

/** Ulasan produk milik penjual yang sedang masuk (20 terbaru, tambah lewat `more`), beserta balasannya. */
export function useSellerReviews() {
  const all = useSyncExternalStore(sellerReviews.subscribe, sellerReviews.read, () => EMPTY_R);
  const hasMore = useSyncExternalStore(sellerReviews.subscribe, sellerReviews.hasMore, () => false);
  const reviews = useMemo(() => [...all].sort(byNewest), [all]);
  const key = reviews.map((r) => r.id).join("|");
  const stores = useMemo(() => {
    const ids = key.split("|").filter(Boolean);
    const out: Store<ReviewReply>[] = [];
    for (let i = 0; i < ids.length; i += 20) out.push(repliesIn(ids.slice(i, i + 20)));
    return out;
  }, [key]);
  const replies = useChunkedReplies(stores);
  return { reviews, replies, hasMore, more: sellerReviews.more };
}

type Rating = { total: number; average: number };
const ratingCache = new Map<string, Rating & { at: number }>();
const ratingJobs = new Map<string, Promise<Rating>>();
const RATING_TTL = 5 * 60 * 1000;
const NO_RATING: Rating = { total: 0, average: 0 };
let ratingBlockedUntil = 0; // setelah server menolak (kuota), berhenti mencoba sebentar supaya tidak menembak puluhan permintaan gagal

/** Jumlah dan rata-rata bintang satu produk lewat query agregat di server (murah, tanpa mengunduh ulasan). */
function fetchRating(productId: string): Promise<Rating> {
  const hit = ratingCache.get(productId);
  if (hit && Date.now() - hit.at < RATING_TTL) return Promise.resolve(hit);
  if (Date.now() < ratingBlockedUntil) return Promise.resolve(NO_RATING);
  let job = ratingJobs.get(productId);
  if (!job) {
    job = Promise.all([import("firebase/firestore"), import("../../lib/firebase")])
      .then(async ([fs, { firestore }]) => {
        const q = fs.query(fs.collection(firestore(), "product_reviews"), fs.where("productId", "==", productId));
        const snap = await fs.getAggregateFromServer(q, { n: fs.count(), avg: fs.average("rating") });
        const r = { total: snap.data().n, average: snap.data().avg ?? 0 };
        ratingCache.set(productId, { ...r, at: Date.now() });
        return r;
      })
      .catch((e) => {
        if ((e as { code?: string })?.code === "resource-exhausted") ratingBlockedUntil = Date.now() + 5 * 60 * 1000;
        return NO_RATING;
      })
      .finally(() => ratingJobs.delete(productId));
    ratingJobs.set(productId, job);
  }
  return job;
}

/** Rata-rata bintang untuk kartu produk. */
export function useRatingOf(productId: string): Rating {
  const [r, setR] = useState<Rating>(() => ratingCache.get(productId) ?? NO_RATING);
  useEffect(() => {
    let live = true;
    void fetchRating(productId).then((v) => live && setR(v));
    return () => {
      live = false;
    };
  }, [productId]);
  return r;
}

const REV = "product_reviews";
const REP = "review_replies";
const clip = (t: string) => `${t.slice(0, 80)}${t.length > 80 ? "..." : ""}`;

export async function addReview(o: { id: string; productId: string; sellerId: string; title: string; status: string; buyerId: string }, rating: number, text: string): Promise<Result<ProductReview>> {
  const s = readSession();
  if (!s?.uid || s.uid !== o.buyerId) return { ok: false, error: "Hanya pembeli yang bisa memberi ulasan." };
  if (o.status !== "dikirim" && o.status !== "diterima") return { ok: false, error: "Ulasan dibuka setelah pesananmu dikirim." };
  if (reviewsOf(o.productId).read().some((r) => r.id === o.id)) return { ok: false, error: "Pesanan ini sudah kamu ulas." };
  const err = reviewErrors(rating, text);
  if (err) return { ok: false, error: err };
  const r: ProductReview = { id: o.id, productId: o.productId, orderId: o.id, buyerId: s.uid, sellerId: o.sellerId, name: s.name ?? "Pembeli", rating, text: text.trim(), createdAt: new Date().toISOString() };
  const w = await createDoc(REV, r);
  if (!w.ok) return w;
  ratingCache.delete(o.productId);
  notify(o.sellerId, "Ulasan baru", `${r.name} memberi ${rating} bintang untuk ${o.title}.`, "/produk-saya?tab=ulasan");
  return { ok: true, value: r };
}

/** Pembeli mengubah ulasannya; versi lama tetap tampil di bawahnya. */
export async function editReview(r: ProductReview, rating: number, text: string): Promise<Result<true>> {
  const err = reviewErrors(rating, text);
  if (err) return { ok: false, error: err };
  const w = await editDoc(REV, r, r.buyerId, { rating, text });
  if (!w.ok) return w;
  ratingCache.delete(r.productId);
  notify(r.sellerId, "Ulasan diubah", `${r.name} mengubah ulasannya menjadi ${rating} bintang.`, "/produk-saya?tab=ulasan");
  return w;
}

/** Pembeli menghapus ulasannya; semua balasan di bawahnya ikut terhapus dalam satu batch. */
export async function deleteReview(r: ProductReview, replies: ReviewReply[]): Promise<Result<true>> {
  const w = await deleteDocs(r.buyerId, [{ col: REV, id: r.id }, ...replies.map((x) => ({ col: REP, id: x.id }))]);
  if (w.ok) ratingCache.delete(r.productId);
  return w;
}

/** Balasan: penjual produk atau pembeli pemilik ulasan, saling menjawab di bawah ulasan yang sama, berapa kali pun. */
export async function addReply(review: ProductReview, text: string): Promise<Result<ReviewReply>> {
  const s = readSession();
  if (!s?.uid) return { ok: false, error: "Masuk dulu untuk membalas." };
  const role = s.uid === review.sellerId ? "penjual" : s.uid === review.buyerId ? "pembeli" : null;
  if (!role) return { ok: false, error: "Hanya penjual dan pembeli ulasan ini yang bisa membalas." };
  const err = replyErrors(text);
  if (err) return { ok: false, error: err };
  const t = text.trim();
  const p: ReviewReply = { id: `rp-${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 6)}`, reviewId: review.id, productId: review.productId, authorId: s.uid, role, name: s.name ?? (role === "penjual" ? "Penjual" : "Pembeli"), text: t, createdAt: new Date().toISOString() };
  const w = await createDoc(REP, p);
  if (!w.ok) return w;
  notify(role === "penjual" ? review.buyerId : review.sellerId, role === "penjual" ? "Penjual membalas ulasanmu" : "Pembeli membalas ulasan", `${p.name}: ${clip(t)}`, role === "penjual" ? `/produk/detail?id=${review.productId}` : "/produk-saya?tab=ulasan");
  return { ok: true, value: p };
}

export async function editReply(x: ReviewReply, text: string): Promise<Result<true>> {
  const err = replyErrors(text);
  return err ? { ok: false, error: err } : editDoc(REP, x, x.authorId, { text });
}

export const deleteReply = (x: ReviewReply) => deleteDocs(x.authorId, [{ col: REP, id: x.id }]);

/** Aksi utas ulasan produk untuk komponen ReviewThread. */
export const productThread = { addReply, editReview, deleteReview, editReply, deleteReply };
