"use client";

import { useMemo, useSyncExternalStore } from "react";
import { makeDataStore } from "../../lib/cloud/store";
import { REPLY_MAX, type ProductReview, type ReviewReply, reviewErrors } from "../../lib/domain/reviews";
import { readSession } from "../auth/session";
import { notify } from "../notif/store";
import type { Result } from "../workshop/store";

// Ulasan dan balasan dibaca siapa saja (halaman produk publik); ditulis lewat fungsi di bawah.
const reviews = makeDataStore<ProductReview>({
  local: { key: "kn-product-reviews-v1", seed: [] },
  cloud: { collection: "product_reviews", idField: "id", scope: () => [] },
});
const replies = makeDataStore<ReviewReply>({
  local: { key: "kn-review-replies-v1", seed: [] },
  cloud: { collection: "review_replies", idField: "id", scope: () => [] },
});
const EMPTY_R: ProductReview[] = [];
const EMPTY_P: ReviewReply[] = [];

export const useAllReviews = () => useSyncExternalStore(reviews.subscribe, reviews.read, () => EMPTY_R);
export const useAllReplies = () => useSyncExternalStore(replies.subscribe, replies.read, () => EMPTY_P);

/** Ulasan satu produk, terbaru dulu, beserta balasannya (terlama dulu). */
export function useProductReviews(productId: string) {
  const all = useAllReviews();
  const rep = useAllReplies();
  return useMemo(
    () =>
      all
        .filter((r) => r.productId === productId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((r) => ({ review: r, replies: rep.filter((x) => x.reviewId === r.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt)) })),
    [all, rep, productId],
  );
}

/** Rata-rata bintang untuk daftar produk. */
export function useRatingOf(productId: string) {
  const all = useAllReviews();
  return useMemo(() => {
    const mine = all.filter((r) => r.productId === productId);
    return { total: mine.length, average: mine.length ? mine.reduce((n, r) => n + r.rating, 0) / mine.length : 0 };
  }, [all, productId]);
}

export function addReview(o: { id: string; productId: string; sellerId: string; title: string; status: string; buyerId: string }, rating: number, text: string): Result<ProductReview> {
  const s = readSession();
  if (!s?.uid || s.uid !== o.buyerId) return { ok: false, error: "Hanya pembeli yang bisa memberi ulasan." };
  if (o.status !== "dikirim" && o.status !== "diterima") return { ok: false, error: "Ulasan dibuka setelah pesananmu dikirim." };
  if (reviews.read().some((r) => r.id === o.id)) return { ok: false, error: "Pesanan ini sudah kamu ulas." };
  const err = reviewErrors(rating, text);
  if (err) return { ok: false, error: err };
  const r: ProductReview = { id: o.id, productId: o.productId, orderId: o.id, buyerId: s.uid, sellerId: o.sellerId, name: s.name ?? "Pembeli", rating, text: text.trim(), createdAt: new Date().toISOString() };
  reviews.write([r, ...reviews.read()]);
  notify(o.sellerId, "Ulasan baru", `${r.name} memberi ${rating} bintang untuk ${o.title}.`, "/produk-saya?tab=ulasan");
  return { ok: true, value: r };
}

/** Balasan: penjual produk atau pembeli pemilik ulasan, saling menjawab di bawah ulasan yang sama. */
export function addReply(review: ProductReview, text: string): Result<ReviewReply> {
  const s = readSession();
  if (!s?.uid) return { ok: false, error: "Masuk dulu untuk membalas." };
  const role = s.uid === review.sellerId ? "penjual" : s.uid === review.buyerId ? "pembeli" : null;
  if (!role) return { ok: false, error: "Hanya penjual dan pembeli ulasan ini yang bisa membalas." };
  const t = text.trim();
  if (!t) return { ok: false, error: "Tulis balasanmu." };
  if (t.length > REPLY_MAX) return { ok: false, error: `Balasan paling panjang ${REPLY_MAX} huruf.` };
  const p: ReviewReply = { id: `rp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, reviewId: review.id, productId: review.productId, authorId: s.uid, role, name: s.name ?? (role === "penjual" ? "Penjual" : "Pembeli"), text: t, createdAt: new Date().toISOString() };
  replies.write([...replies.read(), p]);
  notify(role === "penjual" ? review.buyerId : review.sellerId, role === "penjual" ? "Penjual membalas ulasanmu" : "Pembeli membalas ulasan", `${p.name}: ${t.slice(0, 80)}${t.length > 80 ? "..." : ""}`, role === "penjual" ? `/produk/detail?id=${review.productId}` : "/produk-saya?tab=ulasan");
  return { ok: true, value: p };
}
