"use client";

import { Star } from "lucide-react";
import { useId, useState } from "react";
import { inputBox, panel } from "../../components/ui/styles";
import type { Product } from "../../lib/domain/commerce";
import { REPLY_MAX, REVIEW_MAX, type ProductReview, ratingSummary, type ReviewReply } from "../../lib/domain/reviews";
import { useSession } from "../auth/session";
import { fmtStamp } from "../workshop/ui";
import { useProductOrders } from "./store";
import { addReply, addReview, useProductReviews } from "./reviews";

const PAGE = 5;
const num1 = (n: number) => n.toFixed(1).replace(".", ",");

/** Deretan bintang. `value` boleh pecahan untuk rata-rata (dibulatkan ke bintang terdekat). */
function Stars({ value, size = 16 }: { value: number; size?: number }) {
  const full = Math.round(value);
  return (
    <span role="img" aria-label={`${num1(value)} dari 5 bintang`} className="inline-flex items-center gap-0.5 text-brand">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} aria-hidden="true" width={size} height={size} strokeWidth={1.6} className={i <= full ? "fill-current" : "text-border-strong"} />
      ))}
    </span>
  );
}

function Initials({ name }: { name: string }) {
  const t = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("");
  return (
    <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-[12px] font-semibold text-brand">
      {t || "?"}
    </span>
  );
}

/** Formulir balasan satu baris: dipakai penjual dan pembeli di bawah ulasan yang sama. */
function ReplyBox({ review, onDone }: { review: ProductReview; onDone: () => void }) {
  const id = useId();
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const send = () => {
    const r = addReply(review, text);
    if (!r.ok) return setErr(r.error);
    setText("");
    setErr("");
    onDone();
  };
  return (
    <div className="mt-3 flex flex-col gap-2">
      <label htmlFor={id} className="text-[13px] font-medium">
        Balasanmu
      </label>
      <textarea id={id} rows={2} maxLength={REPLY_MAX} value={text} onChange={(e) => setText(e.target.value)} className={`${inputBox} h-auto resize-y py-2.5 text-[14px] leading-5`} />
      <div className="flex items-center gap-3">
        <button type="button" onClick={send} className="h-10 rounded-[2px] bg-brand px-5 text-[13px] font-medium text-on-dark transition-colors hover:bg-brand-hover">
          Kirim balasan
        </button>
        <button type="button" onClick={onDone} className="h-10 px-3 text-[13px] font-medium text-text-muted hover:text-text">
          Batal
        </button>
        <p role="alert" className="text-[13px] text-text-soft">
          {err}
        </p>
      </div>
    </div>
  );
}

/** Satu ulasan beserta utas balasannya. Penjual dan pembeli ulasan melihat tombol balas. */
export function ReviewCard({ r, replies, caption }: { r: ProductReview; replies: ReviewReply[]; caption?: string }) {
  const session = useSession();
  const uid = session?.uid;
  const [replying, setReplying] = useState(false);
  const canReply = !!uid && (uid === r.sellerId || uid === r.buyerId);
  return (
          <li className="flex gap-3.5 border-t border-line py-5 first:border-t-0 first:pt-0">
            <Initials name={r.name} />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
        {caption && <p className="text-[12px] font-medium text-brand">{caption}</p>}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <p className="text-[14px] font-semibold">{r.name}</p>
                <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[12px] font-medium text-brand">Pembeli</span>
                <Stars value={r.rating} size={14} />
                <span className="text-[12px] text-text-muted">{fmtStamp(r.createdAt)}</span>
              </div>
              <p className="whitespace-pre-line text-[15px] leading-6 text-text-soft">{r.text}</p>

              {replies.length > 0 && (
                <ul aria-label={`Balasan untuk ulasan ${r.name}`} className="mt-1 flex flex-col gap-3 border-l-2 border-line pl-4">
                  {replies.map((x) => (
                    <li key={x.id} className="flex flex-col gap-1">
                      <p className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[13px]">
                        <span className="font-semibold">{x.name}</span>
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${x.role === "penjual" ? "bg-inverse text-on-dark" : "bg-brand-soft text-brand"}`}>{x.role === "penjual" ? "Penjual" : "Pembeli"}</span>
                        <span className="text-text-muted">{fmtStamp(x.createdAt)}</span>
                      </p>
                      <p className="whitespace-pre-line text-[14px] leading-5 text-text-soft">{x.text}</p>
                    </li>
                  ))}
                </ul>
              )}

              {canReply &&
                (replying ? (
                  <ReplyBox review={r} onDone={() => setReplying(false)} />
                ) : (
                  <button type="button" onClick={() => setReplying(true)} className="w-fit text-[13px] font-medium text-brand underline underline-offset-4 hover:text-brand-hover">
                    {uid === r.sellerId ? "Balas sebagai penjual" : "Balas"}
                  </button>
                ))}
            </div>
          </li>
  );
}

/**
 * Ulasan dan balasan di halaman produk. Pembeli yang pesanannya sudah dikirim atau diterima boleh menulis satu ulasan per
 * pesanan; penjual produk dan pembeli pemilik ulasan bisa saling membalas di bawahnya.
 */
export default function ProdukUlasan({ p }: { p: Product }) {
  const session = useSession();
  const orders = useProductOrders();
  const list = useProductReviews(p.id);
  const [shown, setShown] = useState(PAGE);
  const [rating, setRating] = useState(0);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const fid = useId();

  const sum = ratingSummary(list.map((x) => x.review));
  const uid = session?.uid;
  // pesanan milik pembeli untuk produk ini yang sudah dikirim atau diterima dan belum diulas
  const eligible = uid ? orders.find((o) => o.productId === p.id && o.buyerId === uid && (o.status === "dikirim" || o.status === "diterima") && !list.some((x) => x.review.id === o.id)) : undefined;
  const reviewed = !!uid && list.some((x) => x.review.buyerId === uid);
  const hasOrder = uid ? orders.some((o) => o.productId === p.id && o.buyerId === uid && o.status !== "dibatalkan") : false;

  const submit = () => {
    if (!eligible) return;
    const r = addReview({ id: eligible.id, productId: p.id, sellerId: p.ownerId, title: p.name, status: eligible.status, buyerId: eligible.buyerId }, rating, text);
    if (!r.ok) return setErr(r.error);
    setRating(0);
    setText("");
    setErr("");
  };

  return (
    <section aria-labelledby={`${fid}-h`} className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 id={`${fid}-h`} className="font-display text-[clamp(24px,2.4vw,30px)] tracking-[-0.02em]">
          Ulasan dan balasan
        </h2>
        {sum.total > 0 && (
          <p className="flex items-center gap-3">
            <span className="font-display text-[32px] leading-none tabular-nums tracking-[-0.02em]">{num1(sum.average)}</span>
            <span className="flex flex-col gap-1">
              <Stars value={sum.average} />
              <span className="text-[12px] text-text-muted">dari {sum.total} ulasan</span>
            </span>
          </p>
        )}
      </div>

      {eligible ? (
        <div className={`${panel} flex flex-col gap-4 p-5 sm:p-6`}>
          <div>
            <p className="text-[15px] font-medium">Tulis ulasan untuk pesanan {eligible.id}</p>
            <p className="mt-0.5 text-[13px] text-text-muted">Ulasanmu tampil di halaman produk. Penjual bisa membalasnya.</p>
          </div>
          <fieldset className="flex items-center gap-1.5">
            <legend className="mb-2 text-[14px] font-medium">Nilai produk</legend>
            {[1, 2, 3, 4, 5].map((i) => (
              <button
                key={i}
                type="button"
                aria-label={`${i} bintang`}
                aria-pressed={rating === i}
                onClick={() => setRating(i)}
                className="grid size-10 place-items-center rounded-[2px] text-brand transition-colors hover:bg-brand-soft"
              >
                <Star aria-hidden="true" width={22} height={22} strokeWidth={1.6} className={i <= rating ? "fill-current" : "text-border-strong"} />
              </button>
            ))}
          </fieldset>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${fid}-t`} className="text-[14px] font-medium">
              Ulasan
            </label>
            <textarea id={`${fid}-t`} rows={3} maxLength={REVIEW_MAX} value={text} onChange={(e) => setText(e.target.value)} placeholder="Bagaimana kualitas dan pengirimannya?" className={`${inputBox} h-auto resize-y py-3 leading-6`} />
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <button type="button" onClick={submit} className="h-11 rounded-[2px] bg-brand px-6 text-[14px] font-medium text-on-dark transition-colors hover:bg-brand-hover">
              Kirim ulasan
            </button>
            <p role="alert" className="text-[13px] text-text-soft">
              {err}
            </p>
          </div>
        </div>
      ) : (
        <p className="text-[13px] leading-5 text-text-muted">
          {reviewed ? "Terima kasih, ulasanmu sudah tampil di bawah. Penjual bisa membalasnya." : hasOrder ? "Ulasan dibuka setelah pesananmu dikirim, satu ulasan untuk tiap pesanan." : "Ulasan ditulis oleh pembeli setelah pesanannya dikirim."}
        </p>
      )}

      {list.length === 0 ? (
        <p className={`${panel} p-6 text-[15px] text-text-muted`}>Belum ada ulasan untuk produk ini.</p>
      ) : (
        <ul className="flex flex-col">
          {list.slice(0, shown).map(({ review: r, replies }) => (
            <ReviewCard key={r.id} r={r} replies={replies} />
          ))}
        </ul>
      )}
      {list.length > shown && (
        <button type="button" onClick={() => setShown((n) => n + PAGE)} className="w-fit rounded-[2px] border border-border-strong px-5 py-2.5 text-[14px] font-medium transition-colors hover:bg-brand-soft">
          Tampilkan ulasan lainnya ({list.length - shown})
        </button>
      )}
    </section>
  );
}
