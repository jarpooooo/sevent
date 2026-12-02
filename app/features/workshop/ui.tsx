"use client";

import { ShieldAlert } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import MosaicCover from "../../components/mosaic/MosaicCover";
import { Icon } from "../../components/ui/icons";
import { rupiah } from "../../lib/format";
import { seatsLeft, type Workshop, type WorkshopTicket } from "../../lib/domain/workshop";

export const EASE = [0.16, 1, 0.3, 1] as const;

const asDate = (ymd: string) => {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y!, (m ?? 1) - 1, d ?? 1);
};

/** "Sabtu, 12 Desember 2026" */
export const fmtDate = (ymd: string) =>
  asDate(ymd).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

/** "09.00 sampai 13.00 WIB" */
export const fmtTime = (w: Pick<Workshop, "start" | "end">) =>
  `${w.start.replace(":", ".")} sampai ${w.end.replace(":", ".")} WIB`;

export const fmtStamp = (iso: string) =>
  new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

export const priceLabel = (price: number) => (price > 0 ? rupiah(price) : "Gratis");

/**
 * Ubin tanggal: kembaran ubin grade di kartu lot. Teal muda untuk workshop yang buka,
 * garis tipis untuk yang ditutup atau sudah lewat.
 */
export function DateTile({ date, muted = false, size = "md" }: { date: string; muted?: boolean; size?: "sm" | "md" }) {
  const d = asDate(date);
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 flex-col items-center justify-center leading-none ${size === "md" ? "size-14 gap-1" : "size-11 gap-0.5"} ${
        muted ? "border border-line bg-surface text-text-muted" : "bg-brand-soft text-brand"
      }`}
    >
      <span className="font-display text-[22px] tracking-[-0.02em] tabular-nums">{d.getDate()}</span>
      <span className="text-[10px] font-medium">{d.toLocaleDateString("id-ID", { month: "short" })}</span>
    </span>
  );
}

/** Bar kursi: terisi dari kuota, sama seperti bar stok lot. */
export function SeatsBar({ w, tickets, className = "" }: { w: Workshop; tickets: WorkshopTicket[]; className?: string }) {
  const left = seatsLeft(w, tickets);
  const taken = w.quota - left;
  const pct = w.quota ? Math.min(100, (taken / w.quota) * 100) : 0;
  return (
    <div className={className}>
      <p className="text-[12px] font-medium">
        {left > 0 ? `Sisa ${left} dari ${w.quota} kursi` : `Kuota penuh, ${w.quota} kursi`}
      </p>
      <span aria-hidden="true" className="mt-1.5 block h-[5px] overflow-hidden rounded-full bg-brand-soft">
        <span className={`block h-full rounded-full ${left > 0 ? "bg-brand" : "bg-accent"}`} style={{ width: `${pct}%` }} />
      </span>
    </div>
  );
}

/** Kartu workshop, sepola dengan kartu lot: foto dibuka mozaik, ubin tanggal di kiri, ubin "+" di kanan. */
export function WorkshopCard({
  w,
  tickets,
  index = 0,
  today,
  aboveFold = false,
}: {
  w: Workshop;
  tickets: WorkshopTicket[];
  index?: number;
  today: string;
  /** kartu di layar pertama: gambarnya dimuat segera (kandidat LCP) */
  aboveFold?: boolean;
}) {
  const closed = w.status !== "buka" || w.date < today;
  return (
    <Link
      href={`/workshop/detail?id=${w.id}`}
      className="group relative flex h-full flex-col overflow-hidden rounded-[2px] border border-border bg-panel"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 rounded-[2px] border-2 border-transparent transition-colors duration-300 group-hover:border-brand group-focus-visible:border-brand"
      />
      <div className="relative h-[200px] overflow-hidden rounded-[2px] bg-inverse">
        <Image
          src={w.image}
          alt={w.title}
          fill
          loading={aboveFold ? "eager" : "lazy"}
          fetchPriority={aboveFold && index === 0 ? "high" : "auto"}
          sizes="(min-width: 1280px) 30vw, (min-width: 640px) 46vw, 92vw"
          unoptimized={w.image.startsWith("data:")}
          className="object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03] motion-reduce:transform-none"
        />
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 ring-1 ring-inset ring-black/10" />
        <MosaicCover cols={4} rows={3} hidden seed={index + 11} trigger="inView" startDelay={0.05 + (index % 3) * 0.08} origin={{ x: 0.5, y: 0.5 }} className="absolute inset-0" />
        <span className="absolute left-0 top-0 z-10">
          <DateTile date={w.date} muted={closed} />
        </span>
        <span
          aria-hidden="true"
          className="absolute right-0 top-0 z-10 flex size-14 items-center justify-center bg-surface text-brand transition-colors duration-300 group-hover:bg-brand group-hover:text-surface group-focus-visible:bg-brand group-focus-visible:text-surface"
        >
          <Icon name="plus" size={20} />
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-1.5 px-4 pb-[18px] pt-3.5">
        <div className="flex items-end justify-between gap-3">
          <p className="font-display text-[18px] tracking-[-0.01em] tabular-nums text-brand">{priceLabel(w.price)}</p>
          {closed && (
            <span className="rounded-full border border-line px-2.5 py-[3px] text-[12px] font-medium text-text-muted">
              {w.status !== "buka" ? "Pendaftaran ditutup" : "Sudah lewat"}
            </span>
          )}
        </div>
        <h3 className="text-[15px] font-semibold leading-snug">{w.title}</h3>
        <p className="text-[12px] text-text-muted">Oleh {w.organizer}</p>
        <p className="flex items-center gap-1.5 text-[12px]">
          <Icon name="clock" size={12} className="shrink-0 text-brand" />
          {fmtDate(w.date)}, {fmtTime(w)}
        </p>
        <p className="flex items-center gap-1.5 text-[12px]">
          <Icon name="map-pin" size={12} className="shrink-0 text-brand" />
          {w.venue}
        </p>
        <SeatsBar w={w} tickets={tickets} className="mt-auto pt-1" />
      </div>
    </Link>
  );
}

/** Peringatan akun belum terverifikasi, dengan tombol langsung ke halaman verifikasi. */
/** Pita status akses: email belum terverifikasi, atau profil usaha (UMKM dan Pabrik) belum disetujui admin. */
export function AksesBanner({ tahan, className = "" }: { tahan: "email" | "admin" | null | undefined; className?: string }) {
  if (!tahan) return null;
  if (tahan === "email") return <VerifyBanner untuk="umkm" className={className} />;
  return (
    <div role="status" className={`flex flex-col gap-3 rounded-[2px] bg-warn-soft px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between ${className}`}>
      <p className="flex items-start gap-2.5 text-[14px] leading-5">
        <ShieldAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.9} />
        <span>
          <strong className="font-semibold">Menunggu verifikasi admin.</strong> Email sudah terverifikasi. Lengkapi profil usaha dan kirim; fitur transaksi terbuka setelah admin menyetujuinya.
        </span>
      </p>
      <Link href="/profil" className="shrink-0 rounded-[2px] bg-inverse px-4 py-2.5 text-center text-[13px] font-medium text-on-dark transition-colors hover:bg-brand">
        Buka profil usaha
      </Link>
    </div>
  );
}

export function VerifyBanner({ className = "", untuk = "pengguna" }: { className?: string; untuk?: "pengguna" | "umkm" }) {
  return (
    <div role="status" className={`flex flex-col gap-3 rounded-[2px] bg-warn-soft px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between ${className}`}>
      <p className="flex items-start gap-2.5 text-[14px] leading-5">
        <ShieldAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.9} />
        <span>
          <strong className="font-semibold">Akunmu belum terverifikasi.</strong> {untuk === "umkm" ? "Verifikasi email dulu untuk membuat workshop, menjual produk, dan memesan lot dari pabrik." : "Verifikasi akun dulu untuk mendaftar workshop atau membeli produk UMKM."}
        </span>
      </p>
      <Link
        href="/verifikasi"
        className="shrink-0 rounded-[2px] bg-inverse px-4 py-2.5 text-center text-[13px] font-medium text-on-dark transition-colors hover:bg-brand"
      >
        Verifikasi sekarang
      </Link>
    </div>
  );
}

/** Kerangka halaman kosong atau tidak ditemukan, sepola dengan halaman pesanan. */
export function Missing({ title, text, href, cta }: { title: string; text?: string; href: string; cta: string }) {
  return (
    <section className="pt-[72px]">
      <div className="mx-auto flex max-w-[1440px] flex-col items-start gap-4 px-5 pb-24 pt-12 sm:px-10 lg:px-16">
        <h1 className="font-display text-[clamp(32px,4vw,44px)] leading-[1.1] tracking-[-0.03em]">{title}</h1>
        {text && <p className="max-w-[520px] text-[15px] leading-[22px] text-text-muted">{text}</p>}
        <Link href={href} className="rounded-[2px] bg-brand px-6 py-3.5 text-[14px] font-medium text-surface hover:bg-brand-hover">
          {cta}
        </Link>
      </div>
    </section>
  );
}
