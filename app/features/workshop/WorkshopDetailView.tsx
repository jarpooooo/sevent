"use client";

import { PAY_NOTE } from "../../lib/pay-note";
import { m as motion } from "motion/react";
import { dokUrl } from "../dokumen/links";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useId, useState } from "react";
import MosaicCover from "../../components/mosaic/MosaicCover";
import { Icon } from "../../components/ui/icons";
import { inputBox, panel } from "../../components/ui/styles";
import { BLOCK_LABEL, bookingBlock, ticketOf } from "../../lib/domain/workshop";
import { isUnoptimizedImg, safeImg } from "../../lib/media";
import { usePengguna } from "../auth/pengguna";
import { useSession } from "../auth/session";
import { bookTicket, todayISO, useHydrated, useTickets, useWorkshops } from "./store";
import { DateTile, fmtDate, fmtTime, Missing, priceLabel, SeatsBar, VerifyBanner } from "./ui";
import { PageSkeleton } from "../../components/ui/Skeleton";

/** Detail workshop dan panel beli tiket. Syarat beli dicek di sini untuk tombol, dan dicek ulang di store. */
export default function WorkshopDetailView() {
  const id = useSearchParams().get("id");
  const router = useRouter();
  const fid = useId();
  const session = useSession();
  const me = usePengguna();
  const tickets = useTickets();
  const w = useWorkshops().find((x) => x.id === id);
  const hydrated = useHydrated();
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  if (!hydrated) return <PageSkeleton />;
  if (!w) return <Missing title="Workshop tidak ditemukan" text="Workshop ini mungkin sudah dihapus penyelenggara." href="/workshop" cta="Lihat workshop lain" />;

  const today = todayISO();
  const user = session ? { id: session.uid ?? "", role: session.role, verified: !!me?.verifiedAt } : null;
  const block = bookingBlock(w, tickets, user, today);
  const mine = user ? ticketOf(tickets, w.id, user.id) : undefined;

  const buy = async () => {
    setBusy(true);
    const r = await bookTicket(w.id, note);
    if (!r.ok) {
      setErr(r.error);
      setBusy(false);
      return;
    }
    // berbayar: lanjut ke virtual account; gratis: tiket langsung terbit
    router.push(r.value.status === "menunggu" ? `/pembayaran?jenis=tiket&id=${r.value.code}` : dokUrl("tiket-workshop", r.value.code));
  };

  const rows: [string, string][] = [
    ["Tanggal", fmtDate(w.date)],
    ["Jam", fmtTime(w)],
    ["Tempat", w.venue],
    ["Alamat", w.address],
    ["Penyelenggara", w.organizer],
    ["Kuota", `${w.quota} peserta`],
  ];

  return (
    <div className="pt-[72px]">
      <div className="mx-auto max-w-page px-5 pb-16 pt-6 sm:px-10 lg:px-16">
        <div className="flex items-center justify-between gap-4 text-[13px]">
          <nav aria-label="Jalur halaman" className="min-w-0 truncate text-text-muted">
            <Link href="/workshop" className="hover:text-text">
              Workshop
            </Link>
            {"  /  "}
            <span aria-current="page">{w.title}</span>
          </nav>
          <Link href="/workshop" className="flex shrink-0 items-center gap-1.5 font-medium text-brand hover:text-brand-hover">
            <Icon name="arrow-left" size={14} />
            Kembali ke workshop
          </Link>
        </div>

        <div className="mt-7 grid grid-cols-[minmax(0,1fr)] items-start gap-x-[60px] gap-y-10 lg:grid-cols-[minmax(0,1fr)_480px]">
          <div className="flex min-w-0 flex-col gap-10">
            <div className="relative aspect-[16/10] overflow-hidden rounded-[2px] bg-inverse">
              <Image src={safeImg(w.image)} alt={`Banner workshop ${w.title}`} fill preload sizes="(min-width: 1024px) 60vw, 100vw" unoptimized={isUnoptimizedImg(safeImg(w.image))} className="object-cover" />
              <span aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 ring-1 ring-inset ring-black/10" />
              <MosaicCover cols={8} rows={5} hidden seed={13} trigger="mount" startDelay={0.1} origin={{ x: 0.2, y: 0.3 }} className="absolute inset-0" />
            </div>

            <div>
              <h2 className="font-display text-[clamp(24px,2.4vw,30px)] tracking-[-0.02em]">Tentang workshop</h2>
              <p className="mt-4 max-w-[680px] whitespace-pre-line text-[16px] leading-7 text-text-soft">{w.description}</p>
            </div>

            <div>
              <h2 className="font-display text-[clamp(24px,2.4vw,30px)] tracking-[-0.02em]">Jadwal dan lokasi</h2>
              <dl className="mt-5 border-t border-line">
                {rows.map(([k, v]) => (
                  <div key={k} className="grid gap-x-6 border-b border-line py-3.5 sm:grid-cols-[180px_1fr]">
                    <dt className="text-[13px] text-text-muted">{k}</dt>
                    <dd className="text-[14px] font-medium">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          <aside aria-label="Beli tiket workshop" className={`${panel} p-6 sm:p-7 lg:sticky lg:top-[96px]`}>
            <div className="flex items-start gap-4">
              <DateTile date={w.date} muted={w.status !== "buka" || w.date < today} />
              <div className="min-w-0">
                <p className="text-[12px] font-medium text-brand">Workshop offline, oleh {w.organizer}</p>
                <h1 className="font-display mt-1.5 text-[clamp(26px,2.6vw,34px)] leading-[1.1] tracking-[-0.02em]">{w.title}</h1>
              </div>
            </div>
            <p className="mt-4 flex items-center gap-2 text-[14px] text-text-muted">
              <Icon name="map-pin" size={16} />
              {w.venue}
            </p>

            <div className="my-5 h-px bg-line" />

            <p className="flex items-end gap-2">
              <span className="font-display text-[40px] leading-none tracking-[-0.02em] tabular-nums text-brand">{priceLabel(w.price)}</span>
              {w.price > 0 && <span className="pb-1 text-[14px] text-text-muted">/ tiket</span>}
            </p>
            <p className="mt-2 text-[13px] text-text-muted">Satu tiket untuk satu peserta. {w.price > 0 ? PAY_NOTE : ""}</p>

            <SeatsBar w={w} tickets={tickets} className="mt-5" />

            {block === "verifikasi" && <VerifyBanner className="mt-5" />}

            {mine?.status === "menunggu" ? (
              <div className="mt-6 flex flex-col gap-3">
                <p className="rounded-[2px] bg-warn-soft px-4 py-3 text-[14px]">
                  <strong className="font-semibold">Menunggu pembayaran.</strong> Kursimu ditahan sampai kamu membayar atau membatalkan.
                </p>
                <Link
                  href={`/pembayaran?jenis=tiket&id=${mine.code}`}
                  className="flex h-12 items-center justify-center rounded-[2px] bg-brand text-[15px] font-medium text-on-dark transition-colors hover:bg-brand-hover"
                >
                  Selesaikan pembayaran
                </Link>
              </div>
            ) : mine ? (
              <div className="mt-6 flex flex-col gap-3">
                <p className="rounded-[2px] bg-brand-soft px-4 py-3 text-[14px] text-brand">
                  <strong className="font-semibold">Sudah terdaftar.</strong> Kode tiket {mine.code}.
                </p>
                <Link
                  href={dokUrl("tiket-workshop", mine.code)}
                  className="flex h-12 items-center justify-center rounded-[2px] bg-brand text-[15px] font-medium text-on-dark transition-colors hover:bg-brand-hover"
                >
                  Lihat tiket
                </Link>
              </div>
            ) : (
              <div className="mt-6 flex flex-col gap-3">
                {!block && (
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor={`${fid}-note`} className="text-[14px] font-medium">
                      Catatan untuk penyelenggara, opsional
                    </label>
                    <textarea
                      id={`${fid}-note`}
                      rows={3}
                      maxLength={300}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Contoh: saya baru pertama kali memakai mesin jahit"
                      className={`${inputBox} h-auto resize-y py-3 leading-6`}
                    />
                  </div>
                )}
                {block === "masuk" ? (
                  <Link
                    href="/masuk"
                    className="flex h-12 items-center justify-center rounded-[2px] bg-brand text-[15px] font-medium text-on-dark transition-colors hover:bg-brand-hover"
                  >
                    Masuk untuk beli tiket
                  </Link>
                ) : block === "verifikasi" ? (
                  <Link
                    href="/verifikasi"
                    className="flex h-12 items-center justify-center rounded-[2px] bg-brand text-[15px] font-medium text-on-dark transition-colors hover:bg-brand-hover"
                  >
                    Verifikasi akun untuk beli tiket
                  </Link>
                ) : (
                  <motion.button
                    type="button"
                    whileTap={block || busy ? undefined : { scale: 0.98 }}
                    disabled={!!block || busy}
                    onClick={buy}
                    className="h-12 rounded-[2px] bg-brand text-[15px] font-medium text-on-dark transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:bg-thumb-empty disabled:text-text-soft"
                  >
                    {block ? BLOCK_LABEL[block] : busy ? "Memproses..." : w.price > 0 ? "Beli tiket, lanjut bayar" : "Daftar workshop"}
                  </motion.button>
                )}
                {block === "peran" && (
                  <p className="text-[13px] leading-5 text-text-muted">Tiket workshop dibeli dengan akun Pengguna. Keluar lalu masuk sebagai Pengguna.</p>
                )}
                <p role="alert" className="min-h-4 text-[13px] leading-4 text-text-soft">
                  {err}
                </p>
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
