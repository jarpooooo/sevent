/**
 * Ulasan produk. Satu ulasan per pesanan (id ulasan = id pesanan), hanya dari pembeli yang pesanannya sudah dikirim
 * atau diterima. Penjual dan pembeli bisa saling membalas di bawah ulasan itu.
 */
export type ProductReview = {
  /** sama dengan id pesanan, jadi satu pesanan hanya bisa memberi satu ulasan */
  id: string;
  productId: string;
  orderId: string;
  buyerId: string;
  sellerId: string;
  name: string;
  rating: number;
  text: string;
  createdAt: string;
};

export type ReviewReply = {
  id: string;
  reviewId: string;
  productId: string;
  authorId: string;
  role: "penjual" | "pembeli";
  name: string;
  text: string;
  createdAt: string;
};

export const REVIEW_MIN = 10;
export const REVIEW_MAX = 800;
export const REPLY_MAX = 600;

export const reviewErrors = (rating: number, text: string): string | null =>
  !Number.isInteger(rating) || rating < 1 || rating > 5
    ? "Pilih jumlah bintang."
    : text.trim().length < REVIEW_MIN
      ? `Tulis ulasanmu, minimal ${REVIEW_MIN} huruf.`
      : text.trim().length > REVIEW_MAX
        ? `Ulasan paling panjang ${REVIEW_MAX} huruf.`
        : null;

/** Rata-rata bintang dan sebaran 1 sampai 5. */
export function ratingSummary(list: Pick<ProductReview, "rating">[]) {
  const counts = [0, 0, 0, 0, 0];
  for (const r of list) if (r.rating >= 1 && r.rating <= 5) counts[r.rating - 1]!++;
  const total = counts.reduce((a, b) => a + b, 0);
  const average = total ? counts.reduce((n, c, i) => n + c * (i + 1), 0) / total : 0;
  return { total, average, counts };
}
