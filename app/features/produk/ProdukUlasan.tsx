"use client";

import { useId, useState } from "react";
import { Icon } from "../../components/ui/icons";
import { inputBox } from "../../components/ui/styles";
import { chipClass } from "../../components/ui/tabs";
import { rule, Stars } from "../umkm/katalog/detail/shared";
import type { Product } from "../../lib/domain/commerce";
import { REVIEW_MAX, type ProductReview, ratingSummary, type ReviewReply } from "../../lib/domain/reviews";
import { LoadMore } from "../../components/ui/paging";
import { useSession } from "../auth/session";
import { useMyOrdersOf } from "./store";
import { RATING_LABELS, ReviewThread, StarPicker } from "../ulasan/ReviewThread";
import { addReview, productThread, useProductReviews, useRatingOf } from "./reviews";

const PAGE = 5;
const num1 = (n: number) => n.toFixed(1).replace(".", ",");

/** Satu ulasan produk beserta utas balasannya (halaman produk dan tab Ulasan penjual). */
export function ReviewCard({ r, replies, caption }: { r: ProductReview; replies: ReviewReply[]; caption?: string }) {
  return <ReviewThread r={r} replies={replies} api={productThread} sellerLabel="Penjual" caption={caption} meta=", Pembeli" />;
}

/**
 * Ulasan dan balasan di halaman produk. Pembeli yang pesanannya sudah dikirim atau diterima boleh menulis satu ulasan per
 * pesanan; penjual produk dan pembeli pemilik ulasan bisa saling membalas di bawahnya.
 */
export default function ProdukUlasan({ p }: { p: Product }) {
  const session = useSession();
  const orders = useMyOrdersOf(p.id);
  const { items: list, hasMore, more } = useProductReviews(p.id);
  const agg = useRatingOf(p.id);
  const [shown, setShown] = useState(PAGE);
  const [filter, setFilter] = useState<number | "semua">("semua");
  const [rating, setRating] = useState(0);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const [sending, setSending] = useState(false);
  const fid = useId();

  const loaded = ratingSummary(list.map((x) => x.review));
  // bila ulasannya lebih banyak daripada yang termuat, jumlah dan rata-rata diambil dari hitungan server
  const sum = hasMore && agg.total ? { ...loaded, total: agg.total, average: agg.average } : loaded;
  const uid = session?.uid;
  // pesanan milik pembeli untuk produk ini yang sudah dikirim atau diterima dan belum diulas
  const eligible = uid ? orders.find((o) => o.productId === p.id && o.buyerId === uid && (o.status === "dikirim" || o.status === "diterima") && !list.some((x) => x.review.id === o.id)) : undefined;
  const reviewed = !!uid && list.some((x) => x.review.buyerId === uid);
  const hasOrder = uid ? orders.some((o) => o.productId === p.id && o.buyerId === uid && o.status !== "dibatalkan") : false;

  const submit = async () => {
    if (!eligible || sending) return;
    setSending(true);
    const r = await addReview({ id: eligible.id, productId: p.id, sellerId: p.ownerId, title: p.name, status: eligible.status, buyerId: eligible.buyerId }, rating, text);
    setSending(false);
    if (!r.ok) return setErr(r.error);
    setRating(0);
    setText("");
    setErr("");
  };

  const filtered = list.filter((x) => filter === "semua" || x.review.rating === filter);

  return (
    <section aria-labelledby={`${fid}-h`}>
      <h2 id={`${fid}-h`} className="font-display text-[clamp(24px,2.2vw,30px)] leading-tight tracking-[-0.02em]">
        Rating &amp; ulasan pembeli
      </h2>
      <div className={`${rule} mt-6`} />

      <div className="grid gap-10 py-8 md:grid-cols-[200px_1fr] lg:gap-14">
        <div>
          <p className="font-display text-[clamp(56px,6vw,76px)] leading-none">{sum.total ? num1(sum.average) : "–"}</p>
          <div className="mt-3">
            <Stars value={Math.round(sum.average)} size={18} />
          </div>
          <p className="mt-3 text-[14px] text-text-muted">{sum.total ? `dari 5, ${sum.total} penilaian` : "Belum ada penilaian"}</p>
        </div>

        <ul className="flex flex-col gap-3 self-center">
          {[5, 4, 3, 2, 1].map((n) => {
            const c = loaded.counts[n - 1] ?? 0;
            return (
              <li key={n} className="grid grid-cols-[18px_130px_1fr_28px] items-center gap-3 text-[13px]">
                <span className="font-medium">{n}</span>
                <span className="flex items-center gap-2 text-text-muted">
                  <Icon name="star-filled" size={14} className="text-brand" />
                  {RATING_LABELS[n - 1]}
                </span>
                <span aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-brand-soft">
                  <span className="block h-full rounded-full bg-brand" style={{ width: `${loaded.total ? (c / loaded.total) * 100 : 0}%` }} />
                </span>
                <span className="text-right font-medium tabular-nums text-text-muted">{c}</span>
              </li>
            );
          })}
        </ul>

        <div className="md:col-span-2">
          <p className="text-[16px] font-medium">Bagaimana kualitas produknya?</p>
          {eligible ? (
            <div className="mt-4 flex max-w-[560px] flex-col gap-4">
              <p className="text-[13px] text-text-muted">Menulis ulasan untuk pesanan {eligible.id}. Penjual bisa membalasnya.</p>
              <StarPicker value={rating} onChange={setRating} legend="Nilai produk" disabled={sending} />
              <div className="flex flex-col gap-1.5">
                <label htmlFor={`${fid}-t`} className="text-[14px] font-medium">
                  Ulasan
                </label>
                <textarea id={`${fid}-t`} rows={3} maxLength={REVIEW_MAX} value={text} onChange={(e) => setText(e.target.value)} placeholder="Bagaimana kualitas dan pengirimannya?" className={`${inputBox} h-auto resize-y py-3 leading-6`} />
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <button type="button" onClick={() => void submit()} disabled={sending} aria-busy={sending} className="h-11 rounded-[2px] bg-brand px-6 text-[14px] font-medium text-on-dark transition-colors hover:bg-brand-hover disabled:opacity-60">
                  {sending ? "Mengirim..." : "Kirim ulasan"}
                </button>
                <p role="alert" className="text-[13px] text-text-soft">
                  {err}
                </p>
              </div>
            </div>
          ) : (
            <p className="mt-2 max-w-[560px] text-[13px] leading-5 text-text-muted">
              {reviewed ? "Terima kasih, ulasanmu sudah tampil di bawah. Kamu bisa mengubah atau menghapusnya kapan saja; versi lama tetap terlihat." : hasOrder ? "Ulasan dibuka setelah pesananmu dikirim, satu ulasan untuk tiap pesanan." : "Ulasan hanya dapat ditulis setelah transaksi selesai."}
            </p>
          )}
        </div>
      </div>

      <div className={rule} />

      <div className="flex flex-col gap-4 pb-2 pt-7 md:flex-row md:items-center md:justify-between">
        <div>
          <h3 className="text-[22px] font-semibold">Ulasan pembeli</h3>
          <p className="mt-1 text-[13px] text-text-muted">{sum.total} ulasan</p>
        </div>
        {sum.total > 0 && (
          <div role="group" aria-label="Saring ulasan" className="flex flex-wrap gap-2">
            {(["semua", 5, 4, 3, 2, 1] as const).map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={filter === f}
                onClick={() => {
                  setFilter(f);
                  setShown(PAGE);
                }}
                className={chipClass(filter === f)}
              >
                {f === "semua" ? "Semua" : `${f} bintang`}
              </button>
            ))}
          </div>
        )}
      </div>

      {list.length === 0 ? (
        <p className="border-b border-line py-8 text-[14px] text-text-muted">Belum ada ulasan untuk produk ini. Ulasan muncul setelah pembeli menerima pesanannya.</p>
      ) : filtered.length === 0 ? (
        <p className="border-b border-line py-8 text-[14px] text-text-muted">Belum ada ulasan dengan bintang ini.</p>
      ) : (
        <ul>
          {filtered.slice(0, shown).map(({ review: r, replies }) => (
            <ReviewCard key={r.id} r={r} replies={replies} />
          ))}
        </ul>
      )}
      {filtered.length > shown && (
        <button type="button" onClick={() => setShown((n) => n + PAGE)} className="mt-6 h-10 w-fit rounded-[2px] border border-line bg-panel px-5 text-[13px] font-medium text-brand transition-colors hover:bg-brand-soft">
          Tampilkan ulasan lainnya ({filtered.length - shown})
        </button>
      )}
      {filtered.length <= shown && <LoadMore hasMore={hasMore} onMore={more} noun="ulasan" />}
    </section>
  );
}
