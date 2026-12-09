"use client";

import { useId, useState } from "react";
import { Icon } from "../../../../components/ui/icons";
import { LoadMore } from "../../../../components/ui/paging";
import { inputBox } from "../../../../components/ui/styles";
import { chipClass } from "../../../../components/ui/tabs";
import { REVIEW_MAX, ratingSummary } from "../../../../lib/domain/reviews";
import type { Lot } from "../../../../lib/domain/types";
import { useSession } from "../../../auth/session";
import { RATING_LABELS, ReviewThread, StarPicker } from "../../../ulasan/ReviewThread";
import { addLotReview, type LotReply, type LotReview, lotThread, useLotReviews, useMyLotOrders } from "../lot-reviews";
import { h2, rule, Stars } from "./shared";

/* ───────── Rating dan ulasan ───────── */
const num1 = (n: number) => n.toFixed(1).replace(".", ",");

/** Satu ulasan lot beserta utas balasannya (halaman katalog dan tab Ulasan di Lot saya). */
export function LotReviewCard({ r, replies, caption }: { r: LotReview; replies: LotReply[]; caption?: string }) {
  return (
    <ReviewThread
      r={r}
      replies={replies}
      api={lotThread}
      sellerLabel="Pabrik"
      caption={caption}
      meta={r.qty ? `, ${r.qty}` : ""}
      sub={
        r.place && (
          <p className="mt-1 flex items-center gap-1.5 text-[12px] text-text-muted">
            <Icon name="map-pin" size={13} />
            {r.place}
          </p>
        )
      }
    />
  );
}

/** Rating dan ulasan lot. UMKM yang pesanannya sudah diterima boleh menulis satu ulasan per pesanan; pabrik dan UMKM saling membalas. */
export default function Reviews({ lot }: { lot: Lot }) {
  const { items, hasMore, more } = useLotReviews(lot.slug);
  const orders = useMyLotOrders(lot.slug);
  const session = useSession();
  const fid = useId();
  const [filter, setFilter] = useState<number | "semua">("semua");
  const [rating, setRating] = useState(0);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const [shown, setShown] = useState(5);
  const [sending, setSending] = useState(false);

  const sum = ratingSummary(items.map((x) => ({ rating: x.review.rating })));
  const uid = session?.uid;
  const eligible = uid ? orders.find((o) => o.buyerId === uid && o.status >= 4 && !items.some((x) => x.review.id === o.id)) : undefined;
  const reviewed = !!uid && items.some((x) => x.review.buyerId === uid);
  const hasOrder = !!uid && orders.length > 0;
  const filtered = items.filter((x) => filter === "semua" || x.review.rating === filter);

  const submit = async () => {
    if (!eligible || sending) return;
    setSending(true);
    const r = await addLotReview(eligible, rating, text, [lot.origin, lot.province].filter(Boolean).join(", "));
    setSending(false);
    if (!r.ok) return setErr(r.error);
    setRating(0);
    setText("");
    setErr("");
  };

  return (
    <section aria-label="Rating dan ulasan pembeli">
      <h2 className={h2}>Rating &amp; ulasan pembeli</h2>
      <p className="mt-2 text-[13px] text-text-muted">Ulasan dari UMKM yang sudah menerima pesanan lot ini.</p>
      <div className={`${rule} mt-6`} />

      <div className="grid gap-10 py-8 md:grid-cols-[200px_1fr] lg:grid-cols-[260px_minmax(0,1fr)_346px] lg:gap-16">
        <div>
          <p className="font-display text-[clamp(56px,6vw,76px)] leading-none">{sum.total ? num1(sum.average) : "–"}</p>
          <div className="mt-3">
            <Stars value={Math.round(sum.average)} size={18} />
          </div>
          <p className="mt-3 text-[14px] text-text-muted">{sum.total ? `dari 5, ${sum.total} penilaian` : "Belum ada penilaian"}</p>
        </div>

        <ul className="flex flex-col gap-3 self-center">
          {[5, 4, 3, 2, 1].map((n) => {
            const c = sum.counts[n - 1] ?? 0;
            return (
              <li key={n} className="grid grid-cols-[18px_150px_1fr_24px] items-center gap-3 text-[13px] sm:grid-cols-[18px_130px_1fr_24px]">
                <span className="flex items-center gap-1 font-medium">{n}</span>
                <span className="flex items-center gap-2 text-text-muted">
                  <Icon name="star-filled" size={14} className="text-brand" />
                  {RATING_LABELS[n - 1]}
                </span>
                <span aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-brand-soft">
                  <span className="block h-full rounded-full bg-brand" style={{ width: `${sum.total ? (c / sum.total) * 100 : 0}%` }} />
                </span>
                <span className="text-right font-medium tabular-nums text-text-muted">{c}</span>
              </li>
            );
          })}
        </ul>

        <div className="md:col-span-2 lg:col-span-1">
          <p className="text-[16px] font-medium">Bagaimana kualitas materialnya?</p>
          {eligible ? (
            <div className="mt-3 flex flex-col gap-3">
              <p className="text-[13px] text-text-muted">Menulis ulasan untuk pesanan {eligible.id}. Pabrik bisa membalasnya.</p>
              <StarPicker value={rating} onChange={setRating} legend="Nilai lot" disabled={sending} />
              <label htmlFor={`${fid}-t`} className="text-[14px] font-medium">
                Ulasan
              </label>
              <textarea id={`${fid}-t`} rows={3} maxLength={REVIEW_MAX} value={text} onChange={(e) => setText(e.target.value)} placeholder="Bagaimana kondisi dan kesesuaian bahannya?" className={`${inputBox} h-auto resize-y py-3 leading-6`} />
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" onClick={() => void submit()} disabled={sending} aria-busy={sending} className="h-11 rounded-[2px] bg-brand px-6 text-[14px] font-medium text-on-dark transition-colors hover:bg-brand-hover disabled:opacity-60">
                  {sending ? "Mengirim..." : "Kirim ulasan"}
                </button>
                <p role="alert" className="text-[13px] text-text-soft">
                  {err}
                </p>
              </div>
            </div>
          ) : (
            <p className="mt-2 text-[13px] leading-5 text-text-muted">
              {reviewed ? "Terima kasih, ulasanmu sudah tampil di bawah. Kamu bisa mengubah atau menghapusnya kapan saja; versi lama tetap terlihat." : hasOrder ? "Ulasan dibuka setelah pesananmu diterima, satu ulasan untuk tiap pesanan." : "Ulasan hanya dapat ditulis UMKM yang sudah menerima pesanan lot ini."}
            </p>
          )}
        </div>
      </div>

      <div className={rule} />

      <div className="flex flex-col gap-4 pb-2 pt-7 md:flex-row md:items-center md:justify-between">
        <div>
          <h3 className="text-[22px] font-semibold">Ulasan pembeli</h3>
          <p className="mt-1 text-[13px] text-text-muted">
            {sum.total} ulasan{hasMore ? " dimuat" : ""}
          </p>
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
                  setShown(5);
                }}
                className={chipClass(filter === f)}
              >
                {f === "semua" ? "Semua" : `${f} bintang`}
              </button>
            ))}
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <p className="border-b border-line py-8 text-[14px] text-text-muted">Belum ada ulasan untuk lot ini. Ulasan muncul setelah UMKM menerima pesanannya.</p>
      ) : filtered.length === 0 ? (
        <p className="border-b border-line py-8 text-[14px] text-text-muted">Belum ada ulasan dengan bintang ini.</p>
      ) : (
        <ul>
          {filtered.slice(0, shown).map(({ review, replies }) => (
            <LotReviewCard key={review.id} r={review} replies={replies} />
          ))}
        </ul>
      )}
      {filtered.length > shown && (
        <button type="button" onClick={() => setShown((n) => n + 5)} className="mt-6 h-10 w-fit rounded-[2px] border border-line bg-panel px-5 text-[13px] font-medium text-brand transition-colors hover:bg-brand-soft">
          Tampilkan ulasan lainnya ({filtered.length - shown})
        </button>
      )}
      {filtered.length <= shown && <LoadMore hasMore={hasMore} onMore={more} noun="ulasan" />}
    </section>
  );
}
