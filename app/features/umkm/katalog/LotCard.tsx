"use client";

import Image from "next/image";
import Link from "next/link";
import { Icon } from "../../../components/ui/icons";
import MosaicCover from "../../../components/mosaic/MosaicCover";
import { useAvailable } from "../pesanan/orders";
import { lotHref } from "./lots-cloud";
import { num, rupiah } from "../../../lib/format";
import { isUnoptimizedImg, safeImg } from "../../../lib/media";
import { GRADE_HELP, isMaterialConnect, type Lot } from "../../../lib/domain/types";

/** Label jalur penyaluran singkat untuk baris meta kartu. */
export const channelShort = (lot: Lot) => (isMaterialConnect(lot) ? "Perca gratis" : "Bahan pilihan");

/** Bar stok: sisa stok dari stok awal. */
export function StockBar({ lot, className = "" }: { lot: Lot; className?: string }) {
  const stock = useAvailable(lot);
  const pct = Math.max(0, Math.min(100, (stock / lot.capacity) * 100));
  return (
    <div className={className}>
      <p className="text-[12px] font-medium">
        Stok {num(stock)} {lot.unit} dari {num(lot.capacity)} {lot.unit}
      </p>
      <span aria-hidden="true" className="mt-1.5 block h-[5px] overflow-hidden rounded-full bg-brand-soft">
        <span className="block h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
      </span>
    </div>
  );
}

/**
 * Ubin grade: kembaran ubin "+" di pojok foto. Teal muda untuk grade A/B (katalog),
 * oker untuk lot Perca gratis (Grade C, D, dan E atau potongan campuran).
 */
export function GradeTile({ lot, size = "md" }: { lot: Lot; size?: "sm" | "md" }) {
  const connect = isMaterialConnect(lot);
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 flex-col items-center justify-center leading-none ${
        size === "md" ? "size-14 gap-1" : "size-10 gap-0.5"
      } ${connect ? "bg-accent text-text" : "bg-brand-soft text-brand"}`}
    >
      <span className={size === "md" ? "text-[10px] font-medium" : "text-[9px] font-medium"}>Grade</span>
      <span className={`font-display tracking-[-0.02em] ${size === "md" ? "text-[22px]" : "text-[17px]"}`}>{lot.grade}</span>
    </span>
  );
}

/** Arti grade dalam satu baris, untuk pembaca layar dan yang belum hafal skalanya. */
export function GradeNote({ lot, className = "" }: { lot: Lot; className?: string }) {
  return (
    <p className={`text-[12px] leading-snug text-text-soft ${className}`}>
      <span className="font-medium text-text">Grade {lot.grade}</span>
      {": "}
      {GRADE_HELP[lot.grade].toLowerCase()}
      {isMaterialConnect(lot) && ". Perca gratis"}
    </p>
  );
}

function Price({ lot }: { lot: Lot }) {
  if (isMaterialConnect(lot)) {
    return (
      <p className="flex items-baseline gap-1.5 whitespace-nowrap">
        <span className="font-display text-[18px] tracking-[-0.01em] text-brand">Gratis</span>
        <span className="text-[12px] text-text-muted">Rp0, diantar pabrik</span>
      </p>
    );
  }
  const price = lot.price ?? 0;
  return (
    <p className="flex items-end gap-1 whitespace-nowrap">
      <span className="font-display text-[18px] tracking-[-0.01em] tabular-nums text-brand">
        {rupiah(price)}
      </span>
      <span className="text-[12px] text-text-muted">/ {lot.unit}</span>
    </p>
  );
}

function Origin({ lot }: { lot: Lot }) {
  return (
    <p className="flex items-center gap-1.5 text-[12px]">
      <Icon name="map-pin" size={12} className="shrink-0 text-brand" />
      Pabrik di {lot.origin}
    </p>
  );
}

/** Kartu lot (tampilan Kotak). Ubin "+" di pojok foto mengikuti motif mosaik dan menyala saat disorot. */
export function LotCard({ lot, index = 0, aboveFold = false }: { lot: Lot; index?: number; aboveFold?: boolean }) {
  const src = safeImg(lot.photo);
  return (
    <Link
      href={lotHref(lot.slug)}
      className="group relative flex h-full flex-col overflow-hidden rounded-[2px] border border-border bg-panel"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 rounded-[2px] border-2 border-transparent transition-colors duration-300 group-hover:border-brand group-focus-visible:border-brand"
      />
      <div className="relative h-[190px] overflow-hidden rounded-[2px] bg-inverse">
        <Image
          src={src}
          alt={lot.alt}
          fill
          sizes="(min-width: 1280px) 22vw, (min-width: 1024px) 30vw, (min-width: 640px) 46vw, 92vw"
          // kartu di layar pertama: gambar pertama biasanya elemen LCP katalog
          loading={aboveFold ? "eager" : "lazy"}
          fetchPriority={aboveFold && index === 0 ? "high" : "auto"}
          unoptimized={isUnoptimizedImg(src)}
          className="object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03] motion-reduce:transform-none"
          style={{ objectPosition: lot.focus }}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[2px] ring-1 ring-inset ring-black/10"
        />
        <MosaicCover
          cols={4}
          rows={3}
          hidden
          seed={index + 3}
          trigger="inView"
          startDelay={0.05 + (index % 4) * 0.08}
          origin={{ x: 0.5, y: 0.5 }}
          className="absolute inset-0"
        />
        {lot.video && (
          <span className="absolute bottom-2.5 left-2.5 z-10 inline-flex items-center gap-1.5 rounded-[2px] bg-inverse/85 px-2 py-1 text-[11px] font-medium text-on-dark">
            <Icon name="play-circle" size={13} />
            Video
          </span>
        )}
        {/* Penanda grade di pojok kanan atas (menggantikan tanda plus) */}
        <span className="absolute right-0 top-0 z-10">
          <GradeTile lot={lot} />
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-1.5 px-4 pb-[18px] pt-3.5">
        <Price lot={lot} />
        <h3 className="text-[15px] font-semibold leading-snug">{lot.title}</h3>
        <p className="text-[12px] text-text-muted">
          {channelShort(lot)}, {lot.category}, {lot.material}, {isMaterialConnect(lot) ? "Min. ambil" : "MOQ"} {num(lot.moq)} {lot.unit}
        </p>
        <GradeNote lot={lot} />
        <Origin lot={lot} />
        <StockBar lot={lot} className="mt-auto pt-1" />
      </div>
    </Link>
  );
}

/** Baris lot (tampilan Daftar). */
export function LotRow({ lot, index = 0, aboveFold = false }: { lot: Lot; index?: number; aboveFold?: boolean }) {
  const src = safeImg(lot.photo);
  return (
    <Link
      href={lotHref(lot.slug)}
      className="group relative flex flex-col gap-4 overflow-hidden rounded-[2px] border border-border bg-panel p-3 sm:flex-row sm:items-center sm:gap-6"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 rounded-[2px] border-2 border-transparent transition-colors duration-300 group-hover:border-brand group-focus-visible:border-brand"
      />
      <div className="relative h-[150px] w-full shrink-0 overflow-hidden rounded-[2px] bg-inverse sm:h-[96px] sm:w-[148px]">
        <Image
          src={src}
          alt={lot.alt}
          fill
          loading={aboveFold ? "eager" : "lazy"}
          sizes="(min-width: 640px) 148px, 92vw"
          unoptimized={isUnoptimizedImg(src)}
          className="object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03] motion-reduce:transform-none"
          style={{ objectPosition: lot.focus }}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[2px] ring-1 ring-inset ring-black/10"
        />
        <MosaicCover
          cols={4}
          rows={3}
          hidden
          seed={index + 5}
          trigger="inView"
          origin={{ x: 0.5, y: 0.5 }}
          className="absolute inset-0"
        />
        <span className="absolute left-0 top-0 z-10">
          <GradeTile lot={lot} size="sm" />
        </span>
      </div>
      <div className="grid min-w-0 flex-1 gap-x-8 gap-y-1.5 sm:grid-cols-[1fr_220px] sm:items-center">
        <div className="flex min-w-0 flex-col gap-1.5">
          <h3 className="text-[15px] font-semibold leading-snug">{lot.title}</h3>
          <p className="text-[12px] text-text-muted">
            {channelShort(lot)}, {lot.category}, {lot.material}, {isMaterialConnect(lot) ? "Min. ambil" : "MOQ"} {num(lot.moq)} {lot.unit}
          </p>
          <GradeNote lot={lot} />
          <Origin lot={lot} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Price lot={lot} />
          <StockBar lot={lot} className="pt-1" />
        </div>
      </div>
    </Link>
  );
}
