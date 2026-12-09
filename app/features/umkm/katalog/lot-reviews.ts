"use client";

import { useCallback, useMemo, useRef, useSyncExternalStore } from "react";
import { makeDataStore } from "../../../lib/cloud/store";
import { replyErrors, reviewErrors, type Version } from "../../../lib/domain/reviews";
import { createDoc, deleteDocs, editDoc } from "../../ulasan/ops";
import type { Order } from "../../../lib/domain/types";
import { readSession } from "../../auth/session";
import { notify } from "../../notif/store";
import type { Result } from "../../workshop/store";

/**
 * Ulasan lot (UMKM ke pabrik). Satu ulasan per pesanan lot (id ulasan = id pesanan), hanya dari UMKM pembeli yang pesanannya
 * sudah diterima. Pabrik pemilik lot dan UMKM pemilik ulasan bisa saling membalas berapa kali pun; penulis bisa mengubah
 * (versi lama tetap tampil) atau menghapus tulisannya. Dibaca per lot dengan paging kursor
 * (20 per halaman); balasan hanya dibaca untuk ulasan yang tampil.
 */
export type LotReview = {
  id: string;
  lotSlug: string;
  orderId: string;
  buyerId: string;
  sellerId: string;
  name: string;
  place?: string;
  qty?: string;
  rating: number;
  text: string;
  createdAt: string;
  editedAt?: string;
  history?: Version[];
};

export type LotReply = {
  id: string;
  reviewId: string;
  lotSlug: string;
  authorId: string;
  role: "pabrik" | "umkm";
  name: string;
  text: string;
  createdAt: string;
  editedAt?: string;
  history?: Version[];
};

type Store<T> = ReturnType<typeof makeDataStore<T>>;
const EMPTY_R: LotReview[] = [];
const EMPTY_P: LotReply[] = [];
const EMPTY_O: Order[] = [];

const reviewStores = new Map<string, Store<LotReview>>();
const reviewsOf = (slug: string) => {
  let st = reviewStores.get(slug);
  if (!st) {
    st = makeDataStore<LotReview>({
      cloud: { collection: "lot_reviews", idField: "id", scope: () => [["lotSlug", "==", slug]], page: () => ({ limit: 20, orderBy: ["createdAt", "desc"] }) },
    });
    reviewStores.set(slug, st);
  }
  return st;
};

// Ulasan semua lot milik pabrik yang sedang masuk (tab Ulasan di Lot saya): 20 terbaru dulu, tambah lewat "Muat lagi".
const sellerReviews = makeDataStore<LotReview>({
  cloud: {
    collection: "lot_reviews",
    idField: "id",
    scope: (s) => (s?.role === "pabrik" && s.uid ? [["sellerId", "==", s.uid]] : null),
    page: () => ({ limit: 20, orderBy: ["createdAt", "desc"] }),
  },
});

const replyChunks = new Map<string, Store<LotReply>>();
const repliesIn = (ids: string[]) => {
  const key = ids.join("|");
  let st = replyChunks.get(key);
  if (!st) {
    st = makeDataStore<LotReply>({ cloud: { collection: "lot_review_replies", idField: "id", scope: () => [["reviewId", "in", ids]] } });
    replyChunks.set(key, st);
  }
  return st;
};

// Pesanan lot milik UMKM yang sedang masuk untuk satu lot (menentukan boleh menulis ulasan).
const ownOrderStores = new Map<string, Store<Order>>();
function ownOrdersOf(slug: string) {
  let st = ownOrderStores.get(slug);
  if (!st) {
    st = makeDataStore<Order>({
      cloud: { collection: "orders", idField: "id", scope: (s) => (s?.uid && s.role === "umkm" ? [["buyerId", "==", s.uid], ["slug", "==", slug]] : null) },
    });
    ownOrderStores.set(slug, st);
  }
  return st;
}
export function useMyLotOrders(slug: string): Order[] {
  const st = ownOrdersOf(slug);
  return useSyncExternalStore(st.subscribe, st.read, () => EMPTY_O);
}

const byNewest = (a: { createdAt: string }, b: { createdAt: string }) => b.createdAt.localeCompare(a.createdAt);
const byOldest = (a: { createdAt: string }, b: { createdAt: string }) => a.createdAt.localeCompare(b.createdAt);

/** Ulasan dari satu penyimpanan, terbaru dulu, beserta balasannya (terlama dulu); balasan dibaca per 20 ulasan yang tampil. */
function useThreads(rs: Store<LotReview>) {
  const all = useSyncExternalStore(rs.subscribe, rs.read, () => EMPTY_R);
  const hasMore = useSyncExternalStore(rs.subscribe, rs.hasMore, () => false);
  const sorted = useMemo(() => [...all].sort(byNewest), [all]);
  const key = sorted.map((r) => r.id).join("|");
  const stores = useMemo(() => {
    const ids = key.split("|").filter(Boolean);
    const out: Store<LotReply>[] = [];
    for (let i = 0; i < ids.length; i += 20) out.push(repliesIn(ids.slice(i, i + 20)));
    return out;
  }, [key]);
  const cache = useRef<{ lists: LotReply[][]; out: LotReply[] }>({ lists: [], out: EMPTY_P });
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
  const rep = useSyncExternalStore(subscribe, snapshot, () => EMPTY_P);
  const items = useMemo(() => sorted.map((r) => ({ review: r, replies: rep.filter((x) => x.reviewId === r.id).sort(byOldest) })), [sorted, rep]);
  return { items, hasMore, more: rs.more };
}

/** Ulasan satu lot (halaman katalog). */
export const useLotReviews = (slug: string) => useThreads(reviewsOf(slug));

/** Ulasan semua lot milik pabrik yang sedang masuk (tab Ulasan di Lot saya). */
export const useSellerLotReviews = () => useThreads(sellerReviews);

const REV = "lot_reviews";
const REP = "lot_review_replies";
const INBOX = "/lot-saya?tab=ulasan";
const clip = (t: string) => `${t.slice(0, 80)}${t.length > 80 ? "..." : ""}`;

/** Tulis ulasan untuk pesanan lot yang sudah diterima. */
export async function addLotReview(o: Order, rating: number, text: string, place?: string): Promise<Result<LotReview>> {
  const s = readSession();
  if (!s?.uid || s.uid !== o.buyerId) return { ok: false, error: "Hanya UMKM pembeli yang bisa memberi ulasan." };
  if (o.status < 4) return { ok: false, error: "Ulasan dibuka setelah pesananmu diterima." };
  if (reviewsOf(o.slug).read().some((r) => r.id === o.id)) return { ok: false, error: "Pesanan ini sudah kamu ulas." };
  const err = reviewErrors(rating, text);
  if (err) return { ok: false, error: err };
  if (!o.sellerId) return { ok: false, error: "Pesanan ini belum punya pabrik penjual." };
  const r: LotReview = {
    id: o.id,
    lotSlug: o.slug,
    orderId: o.id,
    buyerId: s.uid,
    sellerId: o.sellerId,
    name: o.buyer?.business || s.name || "UMKM",
    ...(place ? { place } : {}),
    qty: `${o.qty} ${o.unit}`,
    rating,
    text: text.trim(),
    createdAt: new Date().toISOString(),
  };
  const w = await createDoc(REV, r);
  if (!w.ok) return w;
  notify(o.sellerId, "Ulasan lot baru", `${r.name} memberi ${rating} bintang untuk lot ${o.title}.`, INBOX);
  return { ok: true, value: r };
}

/** UMKM mengubah ulasannya; versi lama tetap tampil di bawahnya. */
export async function editLotReview(r: LotReview, rating: number, text: string): Promise<Result<true>> {
  const err = reviewErrors(rating, text);
  if (err) return { ok: false, error: err };
  const w = await editDoc(REV, r, r.buyerId, { rating, text });
  if (w.ok) notify(r.sellerId, "Ulasan lot diubah", `${r.name} mengubah ulasannya menjadi ${rating} bintang.`, INBOX);
  return w;
}

/** UMKM menghapus ulasannya; semua balasan di bawahnya ikut terhapus dalam satu batch. */
export const deleteLotReview = (r: LotReview, replies: LotReply[]) => deleteDocs(r.buyerId, [{ col: REV, id: r.id }, ...replies.map((x) => ({ col: REP, id: x.id }))]);

/** Balasan: pabrik pemilik lot atau UMKM pemilik ulasan, saling menjawab di bawah ulasan yang sama, berapa kali pun. */
export async function addLotReply(review: LotReview, text: string): Promise<Result<LotReply>> {
  const s = readSession();
  if (!s?.uid) return { ok: false, error: "Masuk dulu untuk membalas." };
  const role = s.uid === review.sellerId ? "pabrik" : s.uid === review.buyerId ? "umkm" : null;
  if (!role) return { ok: false, error: "Hanya pabrik pemilik lot dan UMKM pemberi ulasan yang bisa membalas." };
  const err = replyErrors(text);
  if (err) return { ok: false, error: err };
  const t = text.trim();
  const p: LotReply = {
    id: `lr-${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 6)}`,
    reviewId: review.id,
    lotSlug: review.lotSlug,
    authorId: s.uid,
    role,
    name: s.name ?? (role === "pabrik" ? "Pabrik" : "UMKM"),
    text: t,
    createdAt: new Date().toISOString(),
  };
  const w = await createDoc(REP, p);
  if (!w.ok) return w;
  notify(role === "pabrik" ? review.buyerId : review.sellerId, role === "pabrik" ? "Pabrik membalas ulasanmu" : "UMKM membalas ulasan lot", `${p.name}: ${clip(t)}`, role === "pabrik" ? `/katalog/lihat?s=${encodeURIComponent(review.lotSlug)}` : INBOX);
  return { ok: true, value: p };
}

export async function editLotReply(x: LotReply, text: string): Promise<Result<true>> {
  const err = replyErrors(text);
  return err ? { ok: false, error: err } : editDoc(REP, x, x.authorId, { text });
}

export const deleteLotReply = (x: LotReply) => deleteDocs(x.authorId, [{ col: REP, id: x.id }]);

/** Aksi utas ulasan lot untuk komponen ReviewThread. */
export const lotThread = { addReply: addLotReply, editReview: editLotReview, deleteReview: deleteLotReview, editReply: editLotReply, deleteReply: deleteLotReply };
