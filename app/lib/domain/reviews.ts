/** Satu versi lama ulasan atau balasan. `rating` hanya ada pada ulasan. */
export type Version = { text: string; rating?: number; at: string };

/** Ulasan dan balasan bisa diubah penulisnya; setiap versi lama tetap tersimpan dan tampil. */
export type Editable = { text: string; rating?: number; createdAt: string; editedAt?: string; history?: Version[] };

/** Batas berapa kali satu ulasan atau balasan boleh diubah (juga dijaga aturan Firestore). */
export const EDIT_MAX = 20;

/**
 * Field yang ditulis saat mengubah: versi sekarang masuk ke akhir riwayat. Aturan Firestore menolak bila riwayat ini
 * tidak persis sama dengan riwayat lama ditambah versi sekarang, jadi teks lama tidak bisa disembunyikan.
 */
export function editPatch(old: Editable, next: { text: string; rating?: number }, now: string) {
  const prev: Version = { ...(old.rating !== undefined ? { rating: old.rating } : {}), text: old.text, at: old.editedAt ?? old.createdAt };
  return { ...(next.rating !== undefined ? { rating: next.rating } : {}), text: next.text.trim(), history: [...(old.history ?? []), prev], editedAt: now };
}

/**
 * Ulasan produk. Satu ulasan per pesanan (id ulasan = id pesanan), hanya dari pembeli yang pesanannya sudah dikirim
 * atau diterima. Penjual dan pembeli bisa saling membalas di bawah ulasan itu. Penulis bisa mengubah (riwayat terlihat)
 * atau menghapus tulisannya sendiri.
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
  editedAt?: string;
  history?: Version[];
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
  editedAt?: string;
  history?: Version[];
};

export const REVIEW_MIN = 10;
export const REVIEW_MAX = 800;
export const REPLY_MAX = 600;

export const replyErrors = (text: string): string | null =>
  !text.trim() ? "Tulis balasanmu." : text.trim().length > REPLY_MAX ? `Balasan paling panjang ${REPLY_MAX} huruf.` : null;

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
