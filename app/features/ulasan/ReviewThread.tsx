"use client";

import { type FormEvent, type ReactNode, useCallback, useEffect, useId, useRef, useState } from "react";
import { Icon } from "../../components/ui/icons";
import { inputBox } from "../../components/ui/styles";
import { type Editable, REPLY_MAX, REVIEW_MAX, type Version } from "../../lib/domain/reviews";
import { useSession } from "../auth/session";
import { Stars } from "../umkm/katalog/detail/shared";
import { fmtStamp } from "../workshop/ui";
import type { Result } from "../workshop/store";

/**
 * Satu ulasan beserta utas balasannya, dipakai untuk produk (pengguna dan UMKM) dan lot (UMKM dan pabrik).
 * Pembeli dan penjual saling membalas berapa kali pun. Penulis bisa mengubah tulisannya (versi lama tetap tampil di
 * bawahnya) atau menghapusnya; menghapus ulasan ikut menghapus balasannya.
 */
export const RATING_LABELS = ["Sangat kurang", "Kurang", "Cukup", "Bagus", "Sangat bagus"];

type Review = Editable & { id: string; name: string; rating: number; buyerId: string; sellerId: string };
type Reply = Editable & { id: string; name: string; authorId: string };
export type ThreadApi<R extends Review, P extends Reply> = {
  addReply: (r: R, text: string) => Promise<Result<unknown>>;
  editReview: (r: R, rating: number, text: string) => Promise<Result<true>>;
  deleteReview: (r: R, replies: P[]) => Promise<Result<true>>;
  editReply: (x: P, text: string) => Promise<Result<true>>;
  deleteReply: (x: P) => Promise<Result<true>>;
};

const act = "inline-flex min-h-9 items-center text-[13px] font-medium underline underline-offset-4 transition-colors";
const primary = `${act} text-brand hover:text-brand-hover`;
const quiet = `${act} text-text-muted hover:text-text`;

/** Pilihan bintang 1 sampai 5, dipakai saat menulis dan mengubah ulasan. */
export function StarPicker({ value, onChange, legend, disabled }: { value: number; onChange: (n: number) => void; legend: string; disabled?: boolean }) {
  return (
    <fieldset className="flex flex-wrap items-center gap-1.5" disabled={disabled}>
      <legend className="mb-2 text-[14px] font-medium">{legend}</legend>
      {[1, 2, 3, 4, 5].map((i) => (
        <button key={i} type="button" aria-label={`${i} bintang, ${RATING_LABELS[i - 1]}`} aria-pressed={value === i} onClick={() => onChange(i)} className="grid size-10 place-items-center rounded-[2px] text-brand transition-colors hover:bg-brand-soft">
          <Icon name={i <= value ? "star-filled" : "star"} size={22} />
        </button>
      ))}
      {value > 0 && <span className="ml-1.5 text-[13px] text-text-muted">{RATING_LABELS[value - 1]}</span>}
    </fieldset>
  );
}

/** Formulir teks untuk membalas dan mengubah. Esc membatalkan. */
function Composer({ label, initial = "", rating, max, submit, busyLabel, note, onSubmit, onDone }: { label: string; initial?: string; rating?: number; max: number; submit: string; busyLabel: string; note?: string; onSubmit: (text: string, rating: number) => Promise<Result<unknown>>; onDone: () => void }) {
  const id = useId();
  const box = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState(initial);
  const [stars, setStars] = useState(rating ?? 0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => {
    const el = box.current;
    el?.focus();
    el?.setSelectionRange(el.value.length, el.value.length);
  }, []);
  const go = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErr("");
    const r = await onSubmit(text, stars);
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    onDone();
  };
  return (
    <form onSubmit={go} onKeyDown={(e) => e.key === "Escape" && !busy && onDone()} aria-busy={busy} className="mt-3 flex max-w-[72ch] flex-col gap-3">
      {rating !== undefined && <StarPicker value={stars} onChange={setStars} legend="Nilai" disabled={busy} />}
      <div className="flex flex-col gap-1.5">
        <label htmlFor={id} className="text-[13px] font-medium">
          {label}
        </label>
        <textarea ref={box} id={id} rows={rating !== undefined ? 3 : 2} maxLength={max} value={text} disabled={busy} aria-describedby={`${id}-n`} onChange={(e) => setText(e.target.value)} className={`${inputBox} h-auto resize-y py-2.5 text-[14px] leading-5`} />
        <p id={`${id}-n`} className="flex justify-between gap-4 text-[12px] text-text-muted">
          <span>{note}</span>
          <span className="shrink-0 tabular-nums">
            {text.length}/{max}
          </span>
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={busy} className="h-10 rounded-[2px] bg-brand px-5 text-[13px] font-medium text-on-dark transition-colors hover:bg-brand-hover disabled:opacity-60">
          {busy ? busyLabel : submit}
        </button>
        <button type="button" onClick={onDone} disabled={busy} className="h-10 px-3 text-[13px] font-medium text-text-muted transition-colors hover:text-text">
          Batal
        </button>
        <p role="alert" className="text-[13px] text-text-soft">
          {err}
        </p>
      </div>
    </form>
  );
}

/** Konfirmasi hapus di tempat, sama seperti hapus produk dan workshop. */
function Confirm({ text, onYes, onDone }: { text: string; onYes: () => Promise<Result<true>>; onDone: () => void }) {
  const id = useId();
  const yes = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => yes.current?.focus(), []);
  const go = async () => {
    setBusy(true);
    const r = await onYes();
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    onDone();
  };
  return (
    <div role="group" aria-labelledby={id} onKeyDown={(e) => e.key === "Escape" && !busy && onDone()} className="mt-3 flex flex-wrap items-center gap-2">
      <p id={id} className="mr-1 text-[13px] text-text-soft">
        {text}
      </p>
      <button ref={yes} type="button" onClick={go} disabled={busy} className="rounded-[2px] bg-inverse px-3 py-2 text-[13px] font-medium text-on-dark transition-opacity hover:opacity-85 disabled:opacity-60">
        {busy ? "Menghapus..." : "Ya, hapus"}
      </button>
      <button type="button" onClick={onDone} disabled={busy} className="rounded-[2px] px-3 py-2 text-[13px] font-medium text-text-muted transition-colors hover:text-text">
        Batal
      </button>
      <p role="alert" className="text-[13px] text-text-soft">
        {err}
      </p>
    </div>
  );
}

function Old({ v }: { v: Version }) {
  return (
    <div className="flex flex-col gap-1">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-text-muted">
        <span>
          <span className="font-medium text-text-soft">Versi sebelumnya</span>, ditulis {fmtStamp(v.at)}
        </span>
        {v.rating !== undefined && <Stars value={v.rating} size={13} />}
      </p>
      <p className="whitespace-pre-line text-[14px] leading-5 text-text-muted">{v.text}</p>
    </div>
  );
}

/** Versi lama tulisan yang sudah diubah: yang terakhir selalu tampil, yang lebih lama bisa dibuka. */
function Earlier({ history }: { history?: Version[] }) {
  if (!history?.length) return null;
  const [last, ...older] = [...history].reverse();
  return (
    <div className="mt-3 flex max-w-[72ch] flex-col gap-2 border-t border-dashed border-line pt-3">
      <Old v={last!} />
      {older.length > 0 && (
        <details>
          <summary className="w-fit cursor-pointer text-[12px] font-medium text-brand underline underline-offset-4 hover:text-brand-hover">Lihat {older.length} versi yang lebih lama</summary>
          <div className="mt-3 flex flex-col gap-3">
            {older.map((v) => (
              <Old key={v.at} v={v} />
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

/** Kembalikan fokus ke tombol yang membuka formulir setelah formulir ditutup. */
function useReturnFocus() {
  const last = useRef<string | null>(null);
  // baris tombol hanya ada saat formulir tertutup: callback ref jalan sekali saat baris itu muncul kembali
  const row = useCallback((el: HTMLDivElement | null) => {
    if (!el || !last.current) return;
    el.querySelector<HTMLButtonElement>(`[data-act="${last.current}"]`)?.focus();
    last.current = null;
  }, []);
  const open = useCallback((k: string) => {
    last.current = k;
  }, []);
  return { row, open };
}

function ReplyItem<P extends Reply>({ x, sellerId, sellerLabel, onEdit, onDelete }: { x: P; sellerId: string; sellerLabel: string; onEdit: (x: P, text: string) => Promise<Result<true>>; onDelete: (x: P) => Promise<Result<true>> }) {
  const mine = useSession()?.uid === x.authorId;
  const [mode, setMode] = useState<"lihat" | "ubah" | "hapus">("lihat");
  const { row, open: remember } = useReturnFocus();
  const close = () => setMode("lihat");
  return (
    <li className="flex flex-col gap-1">
      <p className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[13px]">
        <span className="font-semibold">{x.name}</span>
        <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${x.authorId === sellerId ? "bg-inverse text-on-dark" : "bg-brand-soft text-brand"}`}>{x.authorId === sellerId ? sellerLabel : "Pembeli"}</span>
        <span className="text-text-muted">{fmtStamp(x.createdAt)}</span>
        {x.editedAt && <span className="text-text-muted">diubah {fmtStamp(x.editedAt)}</span>}
      </p>
      {mode === "ubah" ? (
        <Composer label="Ubah balasan" initial={x.text} max={REPLY_MAX} submit="Simpan perubahan" busyLabel="Menyimpan..." note="Versi sekarang tetap tampil sebagai versi sebelumnya." onSubmit={(t) => onEdit(x, t)} onDone={close} />
      ) : (
        <>
          <p className="max-w-[72ch] whitespace-pre-line text-[14px] leading-5 text-text-soft">{x.text}</p>
          <Earlier history={x.history} />
        </>
      )}
      {mode === "hapus" && <Confirm text="Hapus balasan ini?" onYes={() => onDelete(x)} onDone={close} />}
      {mode === "lihat" && mine && (
        <div ref={row} className="flex gap-x-5">
          {(["ubah", "hapus"] as const).map((k) => (
            <button
              key={k}
              type="button"
              data-act={k}
              onClick={() => {
                remember(k);
                setMode(k);
              }}
              className={quiet}
            >
              {k === "ubah" ? "Ubah" : "Hapus"}
            </button>
          ))}
        </div>
      )}
    </li>
  );
}

export function ReviewThread<R extends Review, P extends Reply>({
  r,
  replies,
  api,
  sellerLabel,
  caption,
  sub,
  meta,
}: {
  r: R;
  replies: P[];
  api: ThreadApi<R, P>;
  /** sebutan penjual di lencana dan tombol: "Penjual" atau "Pabrik" */
  sellerLabel: string;
  /** nama produk atau lot di atas nama pengulas (halaman milik penjual) */
  caption?: string;
  /** baris tambahan di bawah nama pengulas, mis. asal lot */
  sub?: ReactNode;
  /** keterangan setelah tanggal, mis. jumlah pesanan */
  meta?: string;
}) {
  const uid = useSession()?.uid;
  const isBuyer = !!uid && uid === r.buyerId;
  const isSeller = !!uid && uid === r.sellerId;
  // aksi pemilik ulasan (di bawah ulasan) dan balasan (di akhir utas) terpisah, jadi balasan yang sedang diketik tidak hilang
  const [own, setOwn] = useState<"lihat" | "ubah" | "hapus">("lihat");
  const [replying, setReplying] = useState(false);
  const { row: ownRow, open: rememberOwn } = useReturnFocus();
  const { row: replyRow, open: rememberReply } = useReturnFocus();
  const openOwn = (k: "ubah" | "hapus") => {
    rememberOwn(k);
    setOwn(k);
  };
  const initials = r.name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "?";

  return (
    <li className="grid grid-cols-[42px_minmax(0,1fr)] gap-x-4 border-b border-line py-6">
      <span aria-hidden="true" className="flex size-[42px] items-center justify-center rounded-full bg-brand-soft text-[13px] font-semibold text-brand">
        {initials}
      </span>
      <div className="min-w-0">
        {caption && <p className="mb-1 text-[12px] font-medium text-brand">{caption}</p>}
        <p className="text-[15px] font-semibold">{r.name}</p>
        {sub}
        {own === "ubah" ? (
          <Composer label="Ubah ulasan" initial={r.text} rating={r.rating} max={REVIEW_MAX} submit="Simpan perubahan" busyLabel="Menyimpan..." note="Versi sekarang tetap tampil sebagai versi sebelumnya." onSubmit={(t, s) => api.editReview(r, s, t)} onDone={() => setOwn("lihat")} />
        ) : (
          <>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-text-muted">
              <Stars value={r.rating} />
              <span>
                {fmtStamp(r.createdAt)}
                {meta}
              </span>
              {r.editedAt && <span>Diubah {fmtStamp(r.editedAt)}</span>}
            </div>
            <p className="mt-3 max-w-[72ch] whitespace-pre-line text-[15px] leading-[22px]">{r.text}</p>
            <Earlier history={r.history} />
          </>
        )}
        {own === "hapus" && <Confirm text={replies.length ? `Hapus ulasan ini? ${replies.length} balasan di bawahnya ikut terhapus.` : "Hapus ulasan ini?"} onYes={() => api.deleteReview(r, replies)} onDone={() => setOwn("lihat")} />}
        {own === "lihat" && isBuyer && (
          <div ref={ownRow} className="mt-1 flex flex-wrap gap-x-5">
            <button type="button" data-act="ubah" onClick={() => openOwn("ubah")} className={quiet}>
              Ubah ulasan
            </button>
            <button type="button" data-act="hapus" onClick={() => openOwn("hapus")} className={quiet}>
              Hapus ulasan
            </button>
          </div>
        )}

        {replies.length > 0 && (
          <ul aria-label={`Balasan untuk ulasan ${r.name}`} className="mt-4 flex flex-col gap-4 border-l-2 border-line pl-4">
            {replies.map((x) => (
              <ReplyItem key={x.id} x={x} sellerId={r.sellerId} sellerLabel={sellerLabel} onEdit={api.editReply} onDelete={api.deleteReply} />
            ))}
          </ul>
        )}

        {replying ? (
          <Composer label={isSeller ? `Balasan ${sellerLabel.toLowerCase()}` : "Balasanmu"} max={REPLY_MAX} submit="Kirim balasan" busyLabel="Mengirim..." onSubmit={(t) => api.addReply(r, t)} onDone={() => setReplying(false)} />
        ) : (
          (isBuyer || isSeller) && (
            <div ref={replyRow} className="mt-2">
              <button
                type="button"
                data-act="balas"
                onClick={() => {
                  rememberReply("balas");
                  setReplying(true);
                }}
                className={primary}
              >
                {isSeller ? `Balas sebagai ${sellerLabel.toLowerCase()}` : replies.length ? "Balas lagi" : "Balas"}
              </button>
            </div>
          )
        )}
      </div>
    </li>
  );
}
